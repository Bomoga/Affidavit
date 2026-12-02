import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { isEntryPoint } from './main.js';

describe('isEntryPoint', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'signer-entry-'));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('is false when argv[1] is missing', () => {
    const file = join(dir, 'main.js');
    writeFileSync(file, '');
    expect(isEntryPoint(pathToFileURL(file).href, undefined)).toBe(false);
  });

  it('matches a normal path and rejects a different file', () => {
    const file = join(dir, 'main.js');
    const other = join(dir, 'other.js');
    writeFileSync(file, '');
    writeFileSync(other, '');
    expect(isEntryPoint(pathToFileURL(file).href, file)).toBe(true);
    expect(isEntryPoint(pathToFileURL(file).href, other)).toBe(false);
  });

  it('matches a path containing a space, which the URL percent-encodes', () => {
    const spaced = join(dir, 'with space');
    mkdirSync(spaced);
    const file = join(spaced, 'main.js');
    writeFileSync(file, '');
    const url = pathToFileURL(file).href;
    expect(url).toContain('%20');
    expect(isEntryPoint(url, file)).toBe(true);
  });

  it('matches a relative argv[1]', () => {
    const file = join(dir, 'main.js');
    writeFileSync(file, '');
    const cwd = process.cwd();
    process.chdir(dir);
    try {
      expect(isEntryPoint(pathToFileURL(file).href, 'main.js')).toBe(true);
    } finally {
      process.chdir(cwd);
    }
  });

  it('matches when launched through a symlink', (ctx) => {
    const file = join(dir, 'main.js');
    const link = join(dir, 'link.js');
    writeFileSync(file, '');
    try {
      symlinkSync(file, link, 'file');
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === 'EPERM' || code === 'EACCES') {
        ctx.skip();
        return;
      }
      throw err;
    }
    expect(isEntryPoint(pathToFileURL(file).href, link)).toBe(true);
  });
});
