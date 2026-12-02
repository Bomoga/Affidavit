import { join, resolve } from 'node:path';
import type { PruneReport } from '@affidavit/sandbox';
import { describe, expect, it } from 'vitest';
import { pruneImagesMain, type PruneImagesDeps } from './prune-images.js';

function deps(
  leases: string[] | Error,
  report: PruneReport = { ok: true, removed: ['a', 'b'], inUse: [], failed: [] },
) {
  const lines: string[] = [];
  const calls: { dryRun: boolean }[] = [];
  const d: PruneImagesDeps = {
    listLeaseDir: (dir) => {
      lines.push(`[dir ${dir}]`);
      return leases instanceof Error ? Promise.reject(leases) : Promise.resolve(leases);
    },
    prune: (opts) => {
      calls.push(opts);
      return Promise.resolve(report);
    },
    out: (l) => lines.push(l),
  };
  return { d, lines, calls };
}

describe('images:prune', () => {
  it('prunes when the lease directory holds no lease', async () => {
    const { d, lines, calls } = deps(['.tmp-file']);
    expect(await pruneImagesMain(['--lease-dir', '/srv/leases'], d)).toBe(0);
    expect(calls).toEqual([{ dryRun: false }]);
    expect(lines).toContain('removed: 2 image(s)');
  });

  it('uses <work root>/leases with --work-root, and passes --dry-run through', async () => {
    const { d, lines, calls } = deps([]);
    expect(await pruneImagesMain(['--work-root', '/srv/judge', '--dry-run'], d)).toBe(0);
    // Resolved like the CLI does, so the expectation holds on Windows (C:\srv\judge\leases) too.
    expect(lines[0]).toBe(`[dir ${join(resolve('/srv/judge'), 'leases')}]`);
    expect(calls).toEqual([{ dryRun: true }]);
    expect(lines).toContain('would remove: 2 image(s)');
  });

  it('refuses while any worker lease exists, without touching Docker', async () => {
    const { d, lines, calls } = deps(['owner-1.json']);
    expect(await pruneImagesMain(['--lease-dir', '/srv/leases'], d)).toBe(1);
    expect(calls).toEqual([]);
    expect(lines.join('\n')).toMatch(/refused: 1 worker lease/);
  });

  it('refuses a lease directory it cannot read, so a typo never skips the check', async () => {
    const { d, calls } = deps(new Error('ENOENT'));
    expect(await pruneImagesMain(['--lease-dir', '/srv/typo'], d)).toBe(1);
    expect(calls).toEqual([]);
  });

  it('reports the sandbox refusal and failed removals as failures', async () => {
    const refused = deps([], { ok: false, refused: 'a sandbox run is active' });
    expect(await pruneImagesMain(['--lease-dir', '/l'], refused.d)).toBe(1);
    expect(refused.lines).toContain('refused: a sandbox run is active');
    const failed = deps([], {
      ok: true,
      removed: [],
      inUse: ['x'],
      failed: [{ id: 'y', reason: 'daemon error' }],
    });
    expect(await pruneImagesMain(['--lease-dir', '/l'], failed.d)).toBe(1);
    expect(failed.lines).toEqual(
      expect.arrayContaining(['kept, in use by a container: 1', 'failed: y: daemon error']),
    );
  });

  it('needs exactly one of --lease-dir and --work-root', async () => {
    expect(await pruneImagesMain([], deps([]).d)).toBe(2);
    expect(await pruneImagesMain(['--lease-dir', '/a', '--work-root', '/b'], deps([]).d)).toBe(2);
  });
});
