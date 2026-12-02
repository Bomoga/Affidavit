// Replays an evidence bundle on a sandbox host with the real Judge (L2-08, "reproduces on
// another machine"). Operator tool, run by hand on a host set up as in
// docs/lanes/lane2/real-judge-host.md; it is not part of the API, the worker or `affidavit replay`.
//
//   pnpm --filter @affidavit/evidence replay:host <bundle.tar> --work-root <dir>
//     --vulnerable <dir> [--safe <dir>] [--app nodegoat --dependency-bundle <tar> --bundle-store <dir>]
//     [--expect-sha256 <hex>]
//
// The targets are rebuilt here from the source trees and the pinned dependency bundle, and the
// Judge refuses to run an exhibit unless the rebuilt image has the digest the bundle's manifest
// names. Nothing is signed: replay only reruns and compares. The Lane 1 rescan of a patched tree
// is not rerun, so `rescanClean` is left out of the comparison and the report says so.
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:net';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { SignerPort } from '@affidavit/contracts';
import {
  buildPatchApplyImage,
  buildRunnerImage,
  createRealJudge,
  directorySources,
  type RealJudge,
  type SourceDirectory,
} from '@affidavit/judge';
import {
  checkIntegrity,
  FsEvidenceStore,
  REPLAY_EXIT,
  renderReport,
  replay,
} from '../src/index.js';

const USAGE = `usage: replay:host <bundle.tar> --work-root <dir> --vulnerable <dir> [--safe <dir>]
       [--app <name> --dependency-bundle <tar> --bundle-store <dir>] [--expect-sha256 <hex>]

Reruns every exhibit of an evidence bundle through the real Judge on this sandbox host and
compares the outcomes with the recorded ones. The targets are rebuilt from the source trees
(at the commit the bundle names) and must come out with the image digests the bundle names.
Exit codes: 0 same outcomes, 1 failed or different, 2 usage.`;

const out = (line: string) => process.stdout.write(`${line}\n`);

/** A signer for a replay: createRealJudge needs one, and a replay must never sign anything. */
const refusingSigner: SignerPort = {
  sign: () => Promise.reject(new Error('replay:host does not sign')),
};

async function listenRefusing(path: string): Promise<Server> {
  const server = createServer((socket) => socket.destroy());
  await new Promise<void>((ok, fail) => {
    server.once('error', fail);
    server.listen(path, ok);
  });
  return server;
}

async function main(argv: readonly string[]): Promise<number> {
  let parsed;
  try {
    parsed = parseArgs({
      args: [...argv],
      allowPositionals: true,
      options: {
        'work-root': { type: 'string' },
        vulnerable: { type: 'string' },
        safe: { type: 'string' },
        app: { type: 'string' },
        'dependency-bundle': { type: 'string' },
        'bundle-store': { type: 'string' },
        'expect-sha256': { type: 'string' },
        help: { type: 'boolean', short: 'h' },
      },
    });
  } catch (err) {
    out((err as Error).message);
    out(USAGE);
    return 2;
  }
  const v = parsed.values;
  if (v.help === true) {
    out(USAGE);
    return 0;
  }
  const bundleArgs = [v.app, v['dependency-bundle'], v['bundle-store']];
  if (
    parsed.positionals.length !== 1 ||
    v['work-root'] === undefined ||
    v.vulnerable === undefined ||
    (bundleArgs.some((a) => a !== undefined) && bundleArgs.some((a) => a === undefined))
  ) {
    out(USAGE);
    return 2;
  }

  const bytes = new Uint8Array(await readFile(parsed.positionals[0] as string));
  const checked = await checkIntegrity(bytes, v['expect-sha256']);
  if (!checked.ok) {
    for (const l of renderReport(checked.report)) out(l);
    return REPLAY_EXIT.FAILED;
  }
  const cf = checked.bundle.caseFile;
  if (cf.safeVariant !== undefined && v.safe === undefined) {
    out(`the bundle's case has a safe variant: pass --safe <dir> (${cf.safeVariant.commit})`);
    return 2;
  }
  out(`case ${cf.id}: ${cf.target.repo} at ${cf.target.commit}`);
  for (const [variant, digest] of Object.entries(checked.bundle.manifest.targetDigests)) {
    out(`  ${variant} image named by the bundle: ${digest}`);
  }

  const sources: SourceDirectory[] = [
    { ...cf.target, variant: 'vulnerable', dir: resolve(v.vulnerable) },
  ];
  if (cf.safeVariant !== undefined && v.safe !== undefined) {
    sources.push({ ...cf.safeVariant, variant: 'safe', dir: resolve(v.safe) });
  }

  // Scratch for this run: an evidence directory nothing is written to, and the refusing signer's
  // socket. Kept out of the work root, which createRealJudge requires.
  const scratch = mkdtempSync(join(resolve(v['work-root'], '..'), 'affidavit-replay-host-'));
  const evidenceRoot = join(scratch, 'evidence');
  mkdirSync(evidenceRoot);
  const socketPath = join(scratch, 'signer.sock');
  const server = await listenRefusing(socketPath);
  let real: RealJudge | undefined;
  try {
    real = await createRealJudge({
      workRoot: resolve(v['work-root']),
      runnerImage: await buildRunnerImage(),
      applyImage: await buildPatchApplyImage(),
      evidenceRoot,
      evidence: new FsEvidenceStore(evidenceRoot),
      signerSocket: socketPath,
      signer: refusingSigner,
      sources: directorySources(sources),
      ...(v.app === undefined
        ? {}
        : {
            dependencyBundles: [
              {
                app: v.app,
                repo: cf.target.repo,
                path: resolve(v['dependency-bundle'] as string),
                storeRoot: resolve(v['bundle-store'] as string),
              },
            ],
          }),
      // The Lane 1 rescan is not rerun (see notCompared below); verifyPatch needs a port.
      rescan: { rescan: () => Promise.resolve({ clean: true, candidates: [] }) },
    });
    const report = await replay(bytes, {
      judge: real.judge,
      ...(v['expect-sha256'] === undefined ? {} : { expectedSha256: v['expect-sha256'] }),
      notCompared: ['rescanClean'],
    });
    for (const l of renderReport(report)) out(l);
    return report.ok ? REPLAY_EXIT.MATCH : REPLAY_EXIT.FAILED;
  } finally {
    try {
      await real?.close();
    } finally {
      server.close();
      rmSync(scratch, { recursive: true, force: true });
    }
  }
}

process.exitCode = await main(process.argv.slice(2));
