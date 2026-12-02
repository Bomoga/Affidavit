import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CaseStage } from '@affidavit/contracts';
import { describe, expect, it } from 'vitest';

const page = readFileSync(
  join(import.meta.dirname, '..', '..', 'public', 'courtroom.html'),
  'utf8',
);

describe('courtroom prototype (L3-13)', () => {
  it('has one scene per CaseStage', () => {
    const scenes = [...page.matchAll(/\bid:\s*'([\w-]+)',\s*t:\s*'/g)].map((m) => m[1]);
    expect(scenes.sort()).toEqual([...CaseStage.options].sort());
  });

  it('starts static for reduced-motion users', () => {
    expect(page).toContain('(prefers-reduced-motion: reduce)');
  });

  it('says it is a sample case that is not wired to the API', () => {
    expect(page).toMatch(/Sample case, not wired to the API/);
  });

  it('uses no em dash', () => {
    expect(page).not.toContain('\u2014');
  });
});
