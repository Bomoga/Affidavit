import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CaseFile, CaseStage } from '@affidavit/contracts';
import { readFixtureJson } from '@affidavit/testing';
import { describe, expect, it } from 'vitest';
import {
  installedDetails,
  itemKey,
  readDetailsSource,
  stageItems,
  type DetailItem,
} from '../testing/courtroomDetailsData.js';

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

describe('courtroom details popup', () => {
  it('has a Details button wired to a labelled dialog, with its shortcut shown', () => {
    const button = /<button[^>]*id="detailsBtn"[^>]*>\s*Details<kbd>D<\/kbd>/.exec(page)?.[0] ?? '';
    expect(button).toContain('aria-expanded="false"');
    expect(button).toContain('aria-controls="detailsPanel"');
    expect(button).toContain('aria-haspopup="dialog"');
    const panel = /<section[^>]*id="detailsPanel"[^>]*>/.exec(page)?.[0] ?? '';
    expect(panel).toContain('role="dialog"');
    expect(panel).toContain('aria-labelledby="detTitle"');
    expect(panel).toMatch(/\shidden\b/);
    expect(page).toContain('role="tablist"');
    expect(page).toContain('role="tabpanel"');
  });

  it('lists the shortcut in the help panel and loads the sample record', () => {
    const help = page.slice(page.indexOf('id="helpPanel"'), page.indexOf('id="title"'));
    expect(help).toContain('<kbd>D</kbd> or Details');
    expect(page).toContain('<script src="courtroom/details.js"></script>');
  });

  it('turns the popup animation off for reduced-motion users', () => {
    expect(page).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{\s*\.panel\.details,\s*\.dbody \{\s*transition: none;/,
    );
  });

  // Sample and live values are untrusted data. The popup may only write them as text.
  it('never writes popup content as HTML', () => {
    const start = page.indexOf('/* ---------- Details popup ---------- */');
    const end = page.indexOf('/* ---------- 3D courtroom ---------- */');
    expect(start).toBeGreaterThan(0);
    expect(end).toBeGreaterThan(start);
    const popup = page.slice(start, end);
    expect(popup).toContain('textContent');
    expect(popup).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
  });
});

describe('courtroom details sample record', () => {
  const source = readDetailsSource();
  // The page's own static script, run the way the page runs it (see courtroomDetailsData.ts).
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  (new Function(source) as () => void)();
  const data = installedDetails();
  const all = (stage: string): DetailItem[] => stageItems(data, stage);
  const strings: string[] = [];
  for (const stage of Object.values(data.stages))
    for (const tab of stage.tabs) {
      strings.push(tab.name);
      for (const item of tab.items)
        strings.push(
          ...[item.label, item.value, item.note, item.caption, item.title, item.text].filter(
            (v): v is string => typeof v === 'string',
          ),
          ...(item.cols ?? []),
          ...(item.rows ?? []).flat(),
        );
    }

  it('uses no em dash', () => {
    expect(source).not.toContain(EM_DASH);
  });

  it('has a record for every CaseStage, each opening on a summary', () => {
    expect(Object.keys(data.stages).sort()).toEqual([...CaseStage.options].sort());
    for (const [stage, d] of Object.entries(data.stages)) {
      expect(d.tabs[0]?.tab, stage).toBe('summary');
      const tabs = d.tabs.map((t) => t.tab);
      expect(new Set(tabs).size, stage).toBe(tabs.length);
      const keys = all(stage).map(itemKey).filter(Boolean);
      expect(new Set(keys).size, stage).toBe(keys.length);
    }
  });

  // No invented metrics: anything a run would measure must be the [metric] placeholder.
  it('states no measured number', () => {
    const measured = [
      /\b\d+(?:\.\d+)?\s?(?:ms|msec|secs?|seconds?|mins?|minutes?|hours?)\b/i,
      /\b\d+(?:\.\d+)?\s?%/,
      /(?:\$|USD\s?)\d/,
      /\b\d[\d,]*\s+tokens?\b/i,
      /\b\d+\s+tests?\b/i,
      /confidence\D{0,16}\d/i,
      /\b(?:took|cost|costs|lasted|elapsed)\b/i,
    ];
    for (const text of strings) for (const re of measured) expect(text, String(re)).not.toMatch(re);
    expect(strings.some((t) => t.includes('[metric]'))).toBe(true);
  });

  it('never describes proof as a number of runs', () => {
    for (const text of strings) {
      expect(text).not.toMatch(/ran (?:it )?(?:three|3) times/i);
      expect(text).not.toMatch(/(?:three|3) (?:times|runs) (?:proves?|is proof)/i);
    }
    const rules = all('defense').find((i) => i.table === 'rules')?.rows ?? [];
    expect(rules.find((r) => r[0] === 'stable-3of3')?.[1]).toMatch(/proves nothing/);
    expect(rules.find((r) => r[0] === 'differential')?.[1]).toMatch(
      /passes on the vulnerable build and fails on the known-safe variant/,
    );
  });

  it('cites only exhibits that exist, in every ballot and in the verdict', () => {
    const ids = new Set(data.exhibits.map((x) => x.id));
    expect(data.ballots).toHaveLength(3);
    expect(data.ballots.map((b) => b.lens)).toEqual([
      'security',
      'maintainability',
      'blast-radius',
    ]);
    for (const b of data.ballots) {
      expect(b.cites.length, b.jurorId).toBeGreaterThan(0);
      for (const id of b.cites) expect(ids.has(id), `${b.jurorId} cites ${id}`).toBe(true);
    }
    for (const id of data.verdictCites) expect(ids.has(id), id).toBe(true);
    // What the popup shows is built from the same lists.
    const shown = all('jury').find((i) => i.table === 'ballots')?.rows ?? [];
    expect(shown.map((r) => r[4])).toEqual(data.ballots.map((b) => b.cites.join(', ')));
    expect(all('verdict').find((i) => i.fact === 'cited')?.value).toBe(
      data.verdictCites.join(', '),
    );
    // Every exhibit id written anywhere in the record is a known one.
    for (const text of strings)
      for (const id of text.match(/exhibit-[a-z]+-\d+/g) ?? []) expect(ids.has(id), id).toBe(true);
  });

  it('agrees with the case file fixture it is copied from', () => {
    const cf = CaseFile.parse(readFixtureJson('casefiles/nodegoat-nosqli-where-001.json'));
    expect(data.caseId).toBe(cf.id);
    expect(all('intake').find((i) => i.fact === 'commit')?.value).toBe(cf.target.commit);
    expect(all('intake').find((i) => i.table === 'redactions')?.rows).toEqual(
      cf.redactions.map((r) => [
        r.file,
        r.startLine === r.endLine ? String(r.startLine) : `${r.startLine} to ${r.endLine}`,
        r.kind,
        r.placeholder,
      ]),
    );
    const slices = all('map').filter((i) => i.code);
    expect(slices.map((i) => i.text).sort()).toEqual(cf.slices.map((s) => s.code).sort());
    expect(all('map').find((i) => i.fact === 'route')?.value).toBe(
      `${cf.route?.method} ${cf.route?.path}`,
    );
    const c = cf.candidate;
    expect(JSON.parse(all('arraign').find((i) => i.code === 'candidate')?.text ?? '')).toEqual(
      JSON.parse(JSON.stringify(c)),
    );
    // The one score shown is the fixture's, and it is what the fixed formula gives.
    const inputs = c.scoreInputs;
    expect(
      0.4 * (inputs?.['reachability'] ?? NaN) +
        0.3 * (inputs?.['sinkType'] ?? NaN) +
        0.1 * (inputs?.['noAuthOnPath'] ?? NaN) +
        0.2 * (inputs?.['toolAgreement'] ?? NaN),
    ).toBeCloseTo(c.score ?? NaN, 4);
    expect(all('arraign').find((i) => i.table === 'candidates')?.rows?.[0]).toEqual([
      c.id,
      expect.stringContaining(c.ruleId),
      String(inputs?.['reachability']),
      String(inputs?.['sinkType']),
      String(inputs?.['noAuthOnPath']),
      String(inputs?.['toolAgreement']),
      String(c.score),
      'to trial',
      expect.any(String),
    ]);
    expect(all('arraign').find((i) => i.fact === 'floor')?.value).toBe(String(cf.escalationFloor));
  });

  it('patches the lines the witness exploits', () => {
    const cf = CaseFile.parse(readFixtureJson('casefiles/nodegoat-nosqli-where-001.json'));
    const diff = all('remedy').find((i) => i.diff)?.text ?? '';
    const witness = all('defense').find((i) => i.code === 'witnessCode')?.text ?? '';
    expect(witness).toContain('/allocations/');
    expect(witness).toContain('threshold=');
    expect(diff).toContain(`--- a/${cf.candidate.file}`);
    const hunk = /^@@ -(\d+),(\d+) \+(\d+),(\d+) @@/m.exec(diff);
    expect(hunk).not.toBeNull();
    const [from, count] = [Number(hunk?.[1]), Number(hunk?.[2])];
    expect(from).toBeLessThanOrEqual(cf.candidate.range.startLine);
    expect(from + count - 1).toBeGreaterThanOrEqual(cf.candidate.range.endLine);
    // The line it removes is the vulnerable line of the mapped slice, character for character.
    const removed = diff.split('\n').filter((l) => /^-(?!--)/.test(l));
    expect(removed).toHaveLength(1);
    const sink = cf.slices.find((s) => s.file === cf.candidate.file)?.code ?? '';
    expect(sink.split('\n').map((l) => l.trim())).toContain(removed[0]?.slice(1).trim());
    expect(removed[0]).toContain('$where');
    expect(
      diff
        .split('\n')
        .filter((l) => /^\+(?!\+\+)/.test(l))
        .join('\n'),
    ).not.toMatch(/\$where:/);
    // Hunk headers count what the hunk really holds.
    const lines = diff.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const h = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(lines[i] ?? '');
      if (!h) continue;
      let oldN = 0;
      let newN = 0;
      for (let j = i + 1; j < lines.length; j++) {
        const l = lines[j] ?? '';
        if (l.startsWith('@@') || l.startsWith('diff --git')) break;
        if (l === '' && j === lines.length - 1) break;
        if (l[0] === '+') newN++;
        else if (l[0] === '-') oldN++;
        else {
          oldN++;
          newN++;
        }
      }
      expect(oldN, lines[i]).toBe(Number(h[2] ?? 1));
      expect(newN, lines[i]).toBe(Number(h[4] ?? 1));
    }
  });

  it('shows the same counterexample inputs in the table and in the code', () => {
    const rows = all('prosecution').find((i) => i.table === 'counterInputs')?.rows ?? [];
    const code = all('prosecution').find((i) => i.code === 'counterParams')?.text ?? '';
    const witnessParams = all('defense').find((i) => i.code === 'witnessParams')?.text ?? '';
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(code).toContain(JSON.stringify(r[1]));
      // Drawn from the same parameter, but not a repeat of a witness input.
      expect(witnessParams).not.toContain(JSON.stringify(r[1]));
    }
  });
});
