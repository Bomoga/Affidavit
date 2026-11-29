// Removes the target images of finished cases from this sandbox host (L2-11, Docker disk).
//
//   pnpm --filter @affidavit/judge images:prune --lease-dir <dir> [--dry-run]
//   pnpm --filter @affidavit/judge images:prune --work-root <dir> [--dry-run]
//
// Operator tool. It refuses while any worker lease exists in the lease directory (a running
// worker, or one that did not close cleanly: see `sweepOrphanedRuns`), then hands over to
// `pruneTargetImages` in @affidavit/sandbox, which also refuses while any sandbox container or
// network exists and never forces a removal.
import { readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { pruneTargetImages, type PruneReport } from '@affidavit/sandbox';

const USAGE = `usage: images:prune (--lease-dir <dir> | --work-root <dir>) [--dry-run]

Removes the target images the split build assembled (label affidavit.sandbox.image) when no
worker holds a lease and no sandbox container or network exists on this host. --work-root uses
<work root>/leases, the Judge's default lease directory. Images a container still uses are kept.
Exit codes: 0 done (or nothing to do), 1 refused or a removal failed, 2 usage.`;

export interface PruneImagesDeps {
  /** Names in the lease directory; throws when it cannot be read. */
  listLeaseDir: (dir: string) => Promise<string[]>;
  prune: (opts: { dryRun: boolean }) => Promise<PruneReport>;
  out: (line: string) => void;
}

const defaultDeps: PruneImagesDeps = {
  listLeaseDir: (dir) => readdir(dir),
  prune: (opts) => pruneTargetImages(opts),
  out: (line) => process.stdout.write(`${line}\n`),
};

export async function pruneImagesMain(
  argv: readonly string[],
  deps: PruneImagesDeps = defaultDeps,
): Promise<number> {
  let values;
  try {
    ({ values } = parseArgs({
      args: [...argv],
      options: {
        'lease-dir': { type: 'string' },
        'work-root': { type: 'string' },
        'dry-run': { type: 'boolean' },
        help: { type: 'boolean', short: 'h' },
      },
    }));
  } catch (err) {
    deps.out((err as Error).message);
    deps.out(USAGE);
    return 2;
  }
  if (values.help === true) {
    deps.out(USAGE);
    return 0;
  }
  const given = [values['lease-dir'], values['work-root']].filter((v) => v !== undefined);
  if (given.length !== 1) {
    deps.out(USAGE);
    return 2;
  }
  const leaseDir =
    values['lease-dir'] !== undefined
      ? resolve(values['lease-dir'])
      : join(resolve(values['work-root'] as string), 'leases');

  // A missing or unreadable directory is refused too: a typo must not skip the check.
  let leases: string[];
  try {
    leases = (await deps.listLeaseDir(leaseDir)).filter((n) => n.endsWith('.json'));
  } catch {
    deps.out(`refused: the lease directory ${leaseDir} cannot be read`);
    return 1;
  }
  if (leases.length > 0) {
    deps.out(
      `refused: ${leases.length} worker lease(s) in ${leaseDir}; stop the workers first (a lease left by a dead worker is cleared by its startup sweep, AFFIDAVIT_SWEEP_ORPHANS=1)`,
    );
    return 1;
  }

  const dryRun = values['dry-run'] === true;
  const report = await deps.prune({ dryRun });
  if (!report.ok) {
    deps.out(`refused: ${report.refused}`);
    return 1;
  }
  deps.out(`${dryRun ? 'would remove' : 'removed'}: ${report.removed.length} image(s)`);
  if (report.inUse.length > 0) deps.out(`kept, in use by a container: ${report.inUse.length}`);
  for (const f of report.failed) deps.out(`failed: ${f.id}: ${f.reason}`);
  return report.failed.length === 0 ? 0 : 1;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await pruneImagesMain(process.argv.slice(2));
}
