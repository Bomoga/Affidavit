import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CaseStage } from '@affidavit/contracts';
import { describe, expect, it } from 'vitest';

const page = readFileSync(
  join(import.meta.dirname, '..', '..', 'public', 'courtroom.html'),
  'utf8',
);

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
});
