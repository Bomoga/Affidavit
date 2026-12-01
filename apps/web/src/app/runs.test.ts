import { describe, expect, it } from 'vitest';
import { RUNS_KEY, addRun, readRuns, type RunRecord } from './runs.js';

function memoryStore(initial?: string): Pick<Storage, 'getItem' | 'setItem'> {
  const map = new Map<string, string>();
  if (initial !== undefined) map.set(RUNS_KEY, initial);
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

const RUN: RunRecord = {
  caseId: 'case-api-abc123',
  repoUrl: 'https://github.com/OWASP/NodeGoat',
  startedAt: '2026-11-28T15:00:00.000Z',
};

describe('run history', () => {
  it('reads an empty list from an empty or broken store', () => {
    expect(readRuns(memoryStore())).toEqual([]);
    expect(readRuns(memoryStore('not json'))).toEqual([]);
    expect(readRuns(memoryStore('{"not":"a list"}'))).toEqual([]);
    expect(readRuns(undefined)).toEqual([]);
  });

  it('records runs newest first and replaces an earlier entry for the same case', () => {
    const store = memoryStore();
    addRun(RUN, store);
    const second = { ...RUN, caseId: 'case-api-def456', startedAt: '2026-11-28T16:00:00.000Z' };
    const runs = addRun(second, store);
    expect(runs.map((r) => r.caseId)).toEqual(['case-api-def456', 'case-api-abc123']);
    const replaced = addRun({ ...RUN, startedAt: '2026-11-28T17:00:00.000Z' }, store);
    expect(replaced.map((r) => r.caseId)).toEqual(['case-api-abc123', 'case-api-def456']);
    expect(replaced[0]?.startedAt).toBe('2026-11-28T17:00:00.000Z');
  });

  it('drops entries that are malformed or not safe case ids', () => {
    const stored = JSON.stringify([
      RUN,
      { ...RUN, caseId: '../../etc/passwd' },
      { ...RUN, startedAt: 'yesterday' },
      { nope: true },
    ]);
    expect(readRuns(memoryStore(stored)).map((r) => r.caseId)).toEqual([RUN.caseId]);
  });

  it('caps the history at 20 runs', () => {
    const store = memoryStore();
    for (let i = 0; i < 25; i++) addRun({ ...RUN, caseId: `case-api-${i}` }, store);
    expect(readRuns(store)).toHaveLength(20);
  });

  it('still returns the run when the store refuses the write', () => {
    const store = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota exceeded');
      },
    };
    expect(addRun(RUN, store).map((r) => r.caseId)).toEqual([RUN.caseId]);
  });
});
