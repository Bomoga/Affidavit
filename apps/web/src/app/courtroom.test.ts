import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CaseStage } from '@affidavit/contracts';
import { describe, expect, it } from 'vitest';

const publicDir = join(import.meta.dirname, '..', '..', 'public');
const page = readFileSync(join(publicDir, 'courtroom.html'), 'utf8');
const clawdPath = join(publicDir, 'courtroom', 'clawd.js');
const outfitsPath = join(publicDir, 'courtroom', 'outfits.js');
const EM_DASH = String.fromCharCode(0x2014);

describe('courtroom', () => {
  it('has one scene per CaseStage', () => {
    const scenes = [...page.matchAll(/\bid:\s*'([\w-]+)',\s*t:\s*'/g)].map((m) => m[1]);
    expect(scenes.sort()).toEqual([...CaseStage.options].sort());
  });

  it('starts static for reduced-motion users', () => {
    expect(page).toContain('(prefers-reduced-motion: reduce)');
  });

  it('does not present a sample case', () => {
    expect(page).not.toMatch(/Sample case/);
  });

  it('listens for real run data from the parent app', () => {
    expect(page).toMatch(/affidavit-courtroom/);
  });

  it('uses no em dash', () => {
    expect(page).not.toContain('\u2014');
  });

  it('loads the Clawd factory and wardrobe scripts', () => {
    expect(page).toContain('<script src="courtroom/clawd.js"></script>');
    expect(page).toContain('<script src="courtroom/outfits.js"></script>');
  });

  it('no longer builds humanoid androids', () => {
    expect(page).not.toContain('android(');
    expect(page).not.toContain('makeHead');
  });

  it('ships the Clawd rig factory', () => {
    expect(existsSync(clawdPath)).toBe(true);
    expect(readFileSync(clawdPath, 'utf8')).toContain('createFactory');
  });

  it('defines an outfit for all eight characters', () => {
    expect(existsSync(outfitsPath)).toBe(true);
    const outfits = readFileSync(outfitsPath, 'utf8');
    for (const id of [
      'judge',
      'prosecution',
      'defense',
      'remedy',
      'steno',
      'juror1',
      'juror2',
      'juror3',
    ])
      expect(outfits, id).toContain(`${id}:`);
  });

  it('keeps the new scripts free of em dashes', () => {
    expect(readFileSync(clawdPath, 'utf8')).not.toContain(EM_DASH);
    expect(readFileSync(outfitsPath, 'utf8')).not.toContain(EM_DASH);
  });
});
