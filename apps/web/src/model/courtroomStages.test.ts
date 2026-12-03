import { TrialEvent } from '@affidavit/contracts';
import { readFixtureJson } from '@affidavit/testing';
import { describe, expect, it } from 'vitest';
import { courtroomStages } from './courtroomStages.js';

function loadTrial(name: string): TrialEvent[] {
  return TrialEvent.array().parse(readFixtureJson(`trials/${name}.events.json`));
}

const GATE = loadTrial('nodegoat-sqli-001');
const ESCALATED = loadTrial('escalated-001');

describe('courtroomStages', () => {
  it('is empty before any event arrives', () => {
    expect(courtroomStages([])).toEqual([]);
  });

  it('ends on the verdict even though no stage-entered names it', () => {
    expect(GATE.some((e) => e.type === 'stage-entered' && e.stage === 'verdict')).toBe(false);
    expect(courtroomStages(GATE)).toEqual([
      'intake',
      'map',
      'arraign',
      'defense',
      'prosecution',
      'remedy',
      'verify',
      'verdict',
    ]);
  });

  it('grows one stage at a time as the record streams in', () => {
    const seen = GATE.map((_, i) => courtroomStages(GATE.slice(0, i + 1)));
    for (let i = 1; i < seen.length; i++) {
      const before = seen[i - 1] ?? [];
      const after = seen[i] ?? [];
      expect(after.slice(0, before.length)).toEqual(before);
      expect(after.length - before.length).toBeLessThanOrEqual(1);
    }
  });

  it('ends an escalated case on the escalated scene and stays there', () => {
    const stages = courtroomStages(ESCALATED);
    expect(stages.at(-1)).toBe('escalated');
    expect(stages.filter((s) => s === 'escalated')).toHaveLength(1);
  });
});
