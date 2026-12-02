import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  CaseFile,
  Verdict,
  Witness,
  type BootHints,
  type ParamSpace,
  type PatchExhibit,
} from '@affidavit/contracts';
import {
  caseUsage,
  FsEvidenceStore,
  loadBundle,
  parseKeysFile,
  publicKeyId,
  replay,
  sealingCaseStore,
  VerdictSealer,
  verifyPublic,
  type ExhibitRecord,
  type SealedVerdict,
} from '@affidavit/evidence';
import {
  buildPatchApplyImage,
  buildRunnerImage,
  createRealJudge,
  directorySources,
  parseUnifiedDiff,
  sha256Hex,
  type ExhibitRunLog,
  type RealJudge,
} from '@affidavit/judge';
import { RUN_LABEL, readDependencyBundlePins } from '@affidavit/sandbox';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SignerClient } from './client.js';
import { CosignSigner } from './cosign.js';
import { e2ePrerequisites } from './e2e-prerequisites.js';
import { startSignerServer, type RunningSigner } from './server.js';

// Lane 2 end to end for a second vulnerability class (L2-10, integration day 4): NodeGoat's IDOR
// on GET /allocations/:userId, on the same path as the injection case in e2e.integration.test.ts.
// The real Judge boots NodeGoat and a safe variant in gVisor, admits the hand-written IDOR family
// on the differential rule, verifies NodeGoat's own documented fix as a patch, the verdict is
// sealed through `sealingCaseStore` with the signer service, the public verifier accepts the
// bundle, and replay reaches the same outcomes.
//
// The corpus has no IDOR safe variant yet (L1-13), so the safe tree is made here: a copy of the
// vulnerable checkout with NodeGoat's commented-out fix applied, the same one
// `packages/judge/src/jail/nodegoat.integration.test.ts` uses. Lane 1's re-scan is stubbed clean,
// as in the injection end to end test. Same prerequisites as that test (`e2e-prerequisites.ts`),
// except that the safe NodeGoat tree is not used.
const hasCosign = (() => {
  try {
    execFileSync('cosign', ['version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();
const prerequisites = e2ePrerequisites(process.env, hasCosign);
const SKIP_REASON = prerequisites.run ? null : prerequisites.skipReason;

const HINTS: BootHints = {
  kind: 'compose',
  path: 'docker-compose.yml',
  service: 'web',
  ports: [4000],
  healthRoute: '/login',
  healthTimeoutMs: 60_000,
  stubs: [],
  env: {},
};

const IDOR_FILE = 'app/routes/allocations.js';
/** NodeGoat's own documented fix for the IDOR: the user id comes from the session. */
const IDOR_VULNERABLE = `        /*
        // Fix for A4 Insecure DOR -  take user id from session instead of from URL param
        const { userId } = req.session;
        */
        const {
            userId
        } = req.params;`;
const IDOR_SAFE = `        const { userId } = req.session;`;

const ACCOUNTS = {
  admin: { userId: 1, userName: 'admin', password: 'Admin_123', name: 'Node Goat Admin' },
  user1: { userId: 2, userName: 'user1', password: 'User1_123', name: 'John Doe' },
  user2: { userId: 3, userName: 'user2', password: 'User2_123', name: 'Will Smith' },
};
const pair = (a: keyof typeof ACCOUNTS, v: keyof typeof ACCOUNTS) => ({
  attacker: {
    userName: ACCOUNTS[a].userName,
    password: ACCOUNTS[a].password,
    name: ACCOUNTS[a].name,
  },
  victim: { userId: ACCOUNTS[v].userId, name: ACCOUNTS[v].name },
});
const PARAMS: ParamSpace = [
  {
    name: 'pair',
    values: [pair('user1', 'user2'), pair('user2', 'user1'), pair('user1', 'admin')],
  },
];
const ROOT = join(import.meta.dirname, '..', '..', '..');

const leftovers = (kind: 'ps' | 'network') =>
  execFileSync(
    'docker',
    kind === 'ps'
      ? ['ps', '--all', '--quiet', '--filter', `label=${RUN_LABEL}`]
      : ['network', 'ls', '--quiet', '--filter', `label=${RUN_LABEL}`],
    { encoding: 'utf8' },
  ).trim();

/** A real `git diff` of the IDOR fix on the vulnerable file, made with the host's git. */
function idorDiff(vulnerableDir: string): string {
  const repo = mkdtempSync(join(tmpdir(), 'affidavit-idor-diff-'));
  try {
    const git = (...args: string[]) =>
      execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {
        cwd: repo,
        encoding: 'utf8',
      });
    git('init', '-q');
    const original = readFileSync(join(vulnerableDir, IDOR_FILE), 'utf8');
    expect(original).toContain(IDOR_VULNERABLE);
    mkdirSync(join(repo, IDOR_FILE, '..'), { recursive: true });
    writeFileSync(join(repo, IDOR_FILE), original);
    git('add', '.');
    git('commit', '-q', '-m', 'v');
    writeFileSync(join(repo, IDOR_FILE), original.replace(IDOR_VULNERABLE, IDOR_SAFE));
    return git('diff');
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
}

describe.skipIf(SKIP_REASON !== null)(
  `Lane 2 end to end on NodeGoat's IDOR${SKIP_REASON === null ? '' : ` (skipped: ${SKIP_REASON})`}`,
  { timeout: 3_600_000 },
  () => {
    let root = '';
    let real: RealJudge | undefined;
    let signer: RunningSigner | undefined;
    let publicKeyPem = '';
    let vulnerableDir = '';
    let cf: CaseFile;
    let witness: Witness;
    const logs = new Map<string, ExhibitRunLog>();
    const records: ExhibitRecord[] = [];
    let stored: { sha256: string; bytes: Uint8Array } | undefined;
    let attestationJson = '';

    beforeAll(async () => {
      if (!prerequisites.run) throw new Error('unreachable: the suite is skipped');
      const { bundlePath, bundleStore } = prerequisites.setup;
      vulnerableDir = prerequisites.setup.vulnerableDir;
      root = mkdtempSync(join(tmpdir(), 'affidavit-e2e-idor-'));
      const keys = join(root, 'keys');
      mkdirSync(keys, { mode: 0o700 });
      const password = 'e2e-only';
      execFileSync('cosign', ['generate-key-pair'], {
        cwd: keys,
        env: { PATH: process.env.PATH ?? '', HOME: keys, COSIGN_PASSWORD: password },
        stdio: 'ignore',
      });
      publicKeyPem = readFileSync(join(keys, 'cosign.pub'), 'utf8');
      const socketPath = join(root, 'signer.sock');
      signer = await startSignerServer({
        socketPath,
        signer: new CosignSigner({ keyRef: join(keys, 'cosign.key'), publicKeyPem, password }),
      });

      // The safe tree: the vulnerable checkout with NodeGoat's documented IDOR fix applied.
      const safeDir = join(root, 'nodegoat-safe-idor');
      cpSync(vulnerableDir, safeDir, { recursive: true });
      const code = readFileSync(join(safeDir, IDOR_FILE), 'utf8');
      expect(code).toContain(IDOR_VULNERABLE);
      writeFileSync(join(safeDir, IDOR_FILE), code.replace(IDOR_VULNERABLE, IDOR_SAFE));

      const pin = readDependencyBundlePins().find((p) => p.app === 'nodegoat');
      if (pin === undefined) throw new Error('pins.json has no nodegoat entry');
      const base = CaseFile.parse(
        JSON.parse(
          readFileSync(join(ROOT, 'fixtures', 'casefiles', 'nodegoat-sqli-001.json'), 'utf8'),
        ),
      );
      cf = CaseFile.parse({
        ...base,
        id: 'case-nodegoat-idor-001',
        candidate: {
          ...base.candidate,
          id: 'cand-idor-001',
          ruleId: 'affidavit.idor.route-param-to-data-access',
          cls: 'idor',
          file: IDOR_FILE,
        },
        target: { repo: base.target.repo, commit: pin.commit, variant: 'vulnerable' },
        safeVariant: { repo: base.target.repo, commit: pin.commit, variant: 'safe' },
        bootHints: HINTS,
      });
      witness = Witness.parse({
        schemaVersion: 1,
        id: `witness-${cf.id}`,
        caseId: cf.id,
        cls: 'idor',
        template: readFileSync(
          join(ROOT, 'packages', 'judge', 'witnesses', 'nodegoat-idor-allocations.witness.ts'),
          'utf8',
        ),
        params: PARAMS,
        author: 'defense',
        sha256: '0'.repeat(64),
      });
      const evidenceRoot = join(root, 'evidence');
      const workRoot = join(root, 'work');
      mkdirSync(evidenceRoot);
      mkdirSync(workRoot);
      real = await createRealJudge({
        workRoot,
        runnerImage: await buildRunnerImage(),
        applyImage: await buildPatchApplyImage(),
        evidenceRoot,
        evidence: new FsEvidenceStore(evidenceRoot),
        signerSocket: socketPath,
        signer: new SignerClient(socketPath),
        sources: directorySources([
          { repo: cf.target.repo, commit: pin.commit, variant: 'vulnerable', dir: vulnerableDir },
          { repo: cf.target.repo, commit: pin.commit, variant: 'safe', dir: safeDir },
        ]),
        dependencyBundles: [
          { app: 'nodegoat', repo: cf.target.repo, path: bundlePath, storeRoot: bundleStore },
        ],
        rescan: { rescan: () => Promise.resolve({ clean: true, candidates: [] }) },
        runLogRecorder: { record: (id, log) => logs.set(id, log) },
      });
    }, 1_800_000);

    afterAll(async () => {
      try {
        await real?.close();
        await signer?.close();
      } finally {
        rmSync(root, { recursive: true, force: true });
      }
      expect(leftovers('ps')).toBe('');
      expect(leftovers('network')).toBe('');
    }, 300_000);

    it('admits the IDOR family on the differential rule and verifies the documented fix', async () => {
      const w = await real!.judge.runWitness(cf, witness, ['vulnerable']);
      expect(w).toMatchObject({ admissible: true, vulnPass: true, safeVariantFail: true });
      expect(w.familyResults?.map((r) => r.passed)).toEqual([true, true, true]);

      const diff = idorDiff(vulnerableDir);
      const parsed = parseUnifiedDiff(diff);
      if (!parsed.ok) throw new Error('the IDOR fix does not parse');
      const patch: PatchExhibit = {
        schemaVersion: 1,
        id: 'exhibit-patch-e2e-idor' as PatchExhibit['id'],
        caseId: cf.id,
        author: 'remedy',
        kind: 'patch',
        code: diff,
        sha256: sha256Hex(diff),
        diff,
        filesTouched: parsed.diff.files.map((f) => f.path),
        linesChanged: parsed.diff.linesChanged,
      };
      const { result: p } = await real!.judge.verifyPatchReport(cf, patch, witness, []);
      expect(p).toMatchObject({ familyFlipped: true, rescanClean: true });
      expect(p.rejectedBy).toBeUndefined();

      const wLog = logs.get(w.exhibitId)!;
      const pLog = logs.get(p.patchExhibitId)!;
      expect(wLog.egress).toEqual([]);
      expect(wLog.runs.every((r) => r.egressObserved)).toBe(true);
      expect(pLog.runs.every((r) => r.egressObserved)).toBe(true);
      records.push(
        {
          schemaVersion: 1,
          kind: 'witness',
          witness,
          result: w,
          egress: wLog.egress,
          usage: wLog.runs,
        },
        {
          schemaVersion: 1,
          kind: 'patch',
          witnessExhibitId: w.exhibitId,
          counterexampleExhibitIds: [],
          patch,
          result: p,
          egress: pLog.egress,
          usage: pLog.runs,
        },
      );
    });

    it('seals the verdict with the signer service, and the public verifier accepts it', async () => {
      const verdict = Verdict.parse({
        schemaVersion: 1,
        caseId: cf.id,
        outcome: 'proven-fixed',
        severity: 'high',
        exhibits: records.map((r) =>
          r.kind === 'patch' ? r.result.patchExhibitId : r.result.exhibitId,
        ),
        ballots: [],
        summary: 'Lane 2 end to end check (IDOR): witness admitted, fix verified. No trial ran.',
        promptVersions: {},
        modelIds: {},
        cost: [],
      });
      let sealed: SealedVerdict | undefined;
      const sealer = new VerdictSealer({
        evidence: real!.evidence,
        signer: real!.signer,
        source: {
          pinnedCaseFile: () => real!.targets.bind(cf),
          records: () => Promise.resolve(records),
        },
        toolVersions: { judge: 'e2e' },
        onSealed: (s) => {
          sealed = s;
        },
      });
      const appended: Verdict[] = [];
      await sealingCaseStore(
        { appendVerdict: (v: Verdict) => Promise.resolve(void appended.push(v)) } as never,
        sealer,
      ).appendVerdict(verdict);
      const sha256 = appended[0]!.bundleSha256!;
      expect(sha256).toBe(sealed!.bundleSha256);
      const loaded = await loadBundle(real!.evidence, sha256);
      expect(loaded?.caseFile.candidate.cls).toBe('idor');
      stored = { sha256, bytes: (await real!.evidence.get(sha256))! };
      attestationJson = Buffer.from(
        (await real!.evidence.get(sealed!.attestationSha256))!,
      ).toString('utf8');

      const keys = parseKeysFile(
        JSON.stringify({
          schemaVersion: 1,
          keys: [{ keyId: publicKeyId(publicKeyPem), publicKey: publicKeyPem, status: 'active' }],
        }),
      );
      if (!keys.ok) throw new Error(`keys file: ${keys.reason}`);
      const verified = await verifyPublic(stored.bytes, attestationJson, keys.keys, {
        expectedSha256: sha256,
      });
      expect(verified).toMatchObject({ ok: true, caseId: cf.id, outcome: 'proven-fixed' });
      expect(caseUsage(records)).toMatchObject({ egressAttempts: 0, egressUnobservedRuns: 0 });
    });

    it('replays every exhibit through the real Judge to the same outcomes', async () => {
      const report = await replay(stored!.bytes, {
        judge: real!.judge,
        expectedSha256: stored!.sha256,
      });
      expect(report.ok).toBe(true);
    });
  },
);
