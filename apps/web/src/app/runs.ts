import { SAFE_CASE_ID } from '../model/liveStream.js';

/** One run this browser started, so the live API needs no case list to show them again. */
export interface RunRecord {
  caseId: string;
  repoUrl: string;
  /** ISO timestamp of the POST /cases that started it. */
  startedAt: string;
}

export const RUNS_KEY = 'affidavit.runs.v1';
const MAX_RUNS = 20;

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** localStorage, or undefined where it is unavailable (server rendering, a blocked store). */
function defaultStore(): Store | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

function isRunRecord(value: unknown): value is RunRecord {
  if (value === null || typeof value !== 'object') return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r['caseId'] === 'string' &&
    SAFE_CASE_ID.test(r['caseId']) &&
    typeof r['repoUrl'] === 'string' &&
    typeof r['startedAt'] === 'string' &&
    !Number.isNaN(Date.parse(r['startedAt']))
  );
}

/** Stored runs, newest first. Anything malformed is dropped rather than rendered. */
export function readRuns(store: Store | undefined = defaultStore()): RunRecord[] {
  if (!store) return [];
  let raw: unknown;
  try {
    raw = JSON.parse(store.getItem(RUNS_KEY) ?? '[]') as unknown;
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRunRecord).slice(0, MAX_RUNS);
}

/** Records a run (newest first, one entry per case id) and returns the new list. */
export function addRun(record: RunRecord, store: Store | undefined = defaultStore()): RunRecord[] {
  const next = [record, ...readRuns(store).filter((r) => r.caseId !== record.caseId)].slice(
    0,
    MAX_RUNS,
  );
  try {
    store?.setItem(RUNS_KEY, JSON.stringify(next));
  } catch {
    // A full or blocked store only costs the history, never the run.
  }
  return next;
}
