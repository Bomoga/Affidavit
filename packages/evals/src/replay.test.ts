import { readFixtureJson } from '@affidavit/testing';
import { describe, expect, it } from 'vitest';
import { ReplayError, replayEvents, type ReplayErrorCode } from './replay.js';

function load(name: string): Record<string, unknown>[] {
  return readFixtureJson(`trials/${name}.events.json`) as Record<string, unknown>[];
}

function codeOf(fn: () => unknown): ReplayErrorCode | 'no-throw' {
  try {
    fn();
  } catch (e) {
    if (e instanceof ReplayError) return e.code;
    throw e;
  }
  return 'no-throw';
}

function failOf(fn: () => unknown): { code: ReplayErrorCode; index: number } | 'no-throw' {
  try {
    fn();
  } catch (e) {
    if (e instanceof ReplayError) return { code: e.code, index: e.index };
    throw e;
  }
  return 'no-throw';
}

describe('replayEvents over fixtures', () => {
  it('extracts the verdict stream', () => {
    const events = load('nodegoat-sqli-001');
    const r = replayEvents(events);
    expect(r.caseId).toBe('case-nodegoat-sqli-001');
    expect(r.outcome).toBe('proven-fixed');
    expect(r.verdict?.outcome).toBe('proven-fixed');
    expect(r.exhibits).toEqual(['exhibit-witness-001', 'exhibit-patch-001']);
    expect(r.ballots).toHaveLength(1);
    expect(r.costRows).toHaveLength(1);
    expect(r.cost.usd).toBe(0);
    expect(r.escalation).toBeUndefined();
    expect(r.eventCount).toBe(events.length);
  });

  it('extracts the escalated stream', () => {
    const r = replayEvents(load('escalated-001'));
    expect(r.outcome).toBe('escalated');
    expect(r.verdict).toBeUndefined();
    expect(r.escalation?.reason).toBe('no-admissible-witness-above-floor');
    expect(r.exhibits).toEqual(['exhibit-witness-001', 'exhibit-witness-002']);
  });

  it('sums StageCost rows', () => {
    const events = load('nodegoat-sqli-001').map((e) => structuredClone(e));
    const costEvent = events.find((e) => e['type'] === 'cost-charged') as {
      payload: { cost: { inputTokens: number; outputTokens: number; usd: number; wallMs: number } };
    };
    costEvent.payload.cost = {
      ...costEvent.payload.cost,
      inputTokens: 10,
      outputTokens: 5,
      usd: 0.25,
      wallMs: 40,
    };
    const r = replayEvents(events);
    expect(r.cost).toEqual({ inputTokens: 10, outputTokens: 5, usd: 0.25, wallMs: 40 });
  });
});

describe('replayEvents rejects bad streams', () => {
  it('rejects an empty stream', () => {
    expect(codeOf(() => replayEvents([]))).toBe('empty-stream');
  });

  it('rejects a gap in seq', () => {
    const events = load('nodegoat-sqli-001').filter((e) => e['seq'] !== 5);
    expect(codeOf(() => replayEvents(events))).toBe('seq-gap');
  });

  it('rejects a seq that goes backwards', () => {
    const events = load('nodegoat-sqli-001').map((e) => structuredClone(e));
    const e4 = events[4];
    if (e4 === undefined) throw new Error('fixture too short');
    e4['seq'] = 2;
    expect(codeOf(() => replayEvents(events))).toBe('seq-not-monotonic');
  });

  it('rejects an illegal stage transition', () => {
    const events = load('nodegoat-sqli-001').map((e) => structuredClone(e));
    const exit = events.find((e) => e['seq'] === 3) as { payload: { to: string } };
    exit.payload.to = 'verdict';
    expect(codeOf(() => replayEvents(events))).toBe('illegal-transition');
  });

  it('rejects a stage that disagrees with the previous exit', () => {
    const events = load('nodegoat-sqli-001').map((e) => structuredClone(e));
    const e4 = events[4];
    if (e4 === undefined) throw new Error('fixture too short');
    e4['stage'] = 'defense';
    expect(codeOf(() => replayEvents(events))).toBe('stage-mismatch');
  });

  it('rejects an unparsable event', () => {
    const events = load('nodegoat-sqli-001').map((e) => structuredClone(e));
    const e2 = events[2];
    if (e2 === undefined) throw new Error('fixture too short');
    e2['type'] = 'not-a-real-event';
    expect(codeOf(() => replayEvents(events))).toBe('unparsable-event');
  });

  it('rejects a stream with no terminal event', () => {
    const events = load('nodegoat-sqli-001').slice(0, -1);
    expect(codeOf(() => replayEvents(events))).toBe('no-terminal-event');
  });

  it('rejects events after a terminal event', () => {
    const events = load('escalated-001').map((e) => structuredClone(e));
    const extra = structuredClone(events[events.length - 1]);
    if (extra === undefined) throw new Error('fixture too short');
    extra['seq'] = events.length;
    events.push(extra);
    expect(codeOf(() => replayEvents(events))).toBe('event-after-terminal');
  });

  it('rejects mixed cases', () => {
    const events = load('nodegoat-sqli-001').map((e) => structuredClone(e));
    const e3 = events[3];
    if (e3 === undefined) throw new Error('fixture too short');
    e3['caseId'] = 'case-other';
    expect(codeOf(() => replayEvents(events))).toBe('case-mismatch');
  });

  it('requires the stream to open with stage-entered at intake or from a legal predecessor', () => {
    const noOpen = load('nodegoat-sqli-001').slice(1);
    expect(failOf(() => replayEvents(noOpen))).toEqual({ code: 'bad-first-event', index: 0 });
    const events = load('nodegoat-sqli-001').map((e) => structuredClone(e));
    const e0 = events[0] as { stage: string };
    e0.stage = 'map';
    expect(codeOf(() => replayEvents(events))).toBe('bad-first-event');
  });

  it('marks truncated streams as partial', () => {
    expect(replayEvents(load('nodegoat-sqli-001')).complete).toBe(true);
    expect(replayEvents(load('nodegoat-sqli-001')).opensAt).toBe('intake');
    const tail = reseq(load('nodegoat-sqli-001').filter((e) => (e['seq'] as number) >= 16));
    const r = replayEvents(tail);
    expect(r.opensAt).toBe('verify');
    expect(r.complete).toBe(false);
    expect(replayEvents(load('escalated-001')).complete).toBe(false);
  });

  it('reports the failing index', () => {
    const gap = load('nodegoat-sqli-001').filter((e) => e['seq'] !== 5);
    expect(failOf(() => replayEvents(gap))).toEqual({ code: 'seq-gap', index: 5 });
    const open = load('nodegoat-sqli-001').slice(0, -1);
    expect(failOf(() => replayEvents(open))).toEqual({
      code: 'no-terminal-event',
      index: open.length - 1,
    });
  });
});

const CASE = 'case-nodegoat-sqli-001';
const escalationPayload = (caseId = CASE) => ({
  escalation: {
    schemaVersion: 1,
    caseId,
    reason: 'budget-exhausted',
    detail: 'test',
  },
});

function reseq(events: Record<string, unknown>[]): Record<string, unknown>[] {
  return events.map((e, i) => ({ ...e, seq: i }));
}

function closingVerdict(outcome: string, caseId: string, stage: string, seq: number) {
  return {
    schemaVersion: 1,
    caseId,
    seq,
    stage,
    at: '2026-11-05T12:00:30.000Z',
    actor: 'stenographer',
    type: 'verdict-written',
    payload: {
      verdict: {
        schemaVersion: 1,
        caseId,
        outcome,
        exhibits: [],
        ballots: [],
        summary: 'Generated from the structured verdict.',
        promptVersions: {},
        modelIds: {},
        cost: [],
      },
    },
  };
}

function dismissedStream(): Record<string, unknown>[] {
  const common = { schemaVersion: 1, caseId: 'case-dismissed', actor: 'stenographer' };
  return [
    {
      ...common,
      seq: 0,
      stage: 'arraign',
      at: '2026-11-05T12:00:00.000Z',
      type: 'stage-entered',
      payload: { from: 'map' },
    },
    {
      ...common,
      seq: 1,
      stage: 'arraign',
      at: '2026-11-05T12:00:01.000Z',
      type: 'stage-exited',
      payload: { to: 'dismissed' },
    },
    {
      ...common,
      seq: 2,
      stage: 'dismissed',
      at: '2026-11-05T12:00:02.000Z',
      type: 'dismissed',
      payload: {
        dismissal: {
          schemaVersion: 1,
          candidateId: 'cand-1',
          reason: 'unreachable',
          detail: 'test',
        },
      },
    },
  ];
}

describe('replayEvents terminal handling', () => {
  it('replays a dismissed stream', () => {
    const r = replayEvents(dismissedStream());
    expect(r.outcome).toBe('dismissed');
    expect(r.dismissal?.reason).toBe('unreachable');
    expect(r.verdict).toBeUndefined();
  });

  it('accepts a closing verdict that matches the dismissed or escalated event', () => {
    const d = dismissedStream();
    const withVerdict = replayEvents([
      ...d,
      closingVerdict('dismissed', 'case-dismissed', 'dismissed', 3),
    ]);
    expect(withVerdict.outcome).toBe('dismissed');
    expect(withVerdict.verdict?.outcome).toBe('dismissed');
    expect(withVerdict.dismissal).toBeDefined();
    const esc = [...load('escalated-001'), closingVerdict('escalated', CASE, 'escalated', 7)];
    const r = replayEvents(esc);
    expect(r.outcome).toBe('escalated');
    expect(r.escalation?.reason).toBe('no-admissible-witness-above-floor');
  });

  it('rejects a closing verdict that disagrees with the terminal event', () => {
    const d = [
      ...dismissedStream(),
      closingVerdict('proven-fixed', 'case-dismissed', 'verdict', 3),
    ];
    expect(failOf(() => replayEvents(d))).toEqual({ code: 'verdict-outcome-mismatch', index: 3 });
    const e = [...load('escalated-001'), closingVerdict('dismissed', CASE, 'escalated', 7)];
    expect(codeOf(() => replayEvents(e))).toBe('verdict-outcome-mismatch');
  });

  it('rejects an escalated verdict with no preceding escalated event', () => {
    const events = load('nodegoat-sqli-001').map((e) => structuredClone(e));
    const last = events[events.length - 1] as { payload: { verdict: { outcome: string } } };
    last.payload.verdict.outcome = 'escalated';
    expect(codeOf(() => replayEvents(events))).toBe('verdict-outcome-mismatch');
  });

  it('rejects a verdict or escalation for another case', () => {
    const v = load('nodegoat-sqli-001').map((e) => structuredClone(e));
    const last = v[v.length - 1] as { payload: { verdict: { caseId: string } } };
    last.payload.verdict.caseId = 'case-other';
    expect(failOf(() => replayEvents(v))).toEqual({ code: 'case-mismatch', index: v.length - 1 });
    const e = load('escalated-001').map((x) => structuredClone(x));
    const esc = e[e.length - 1] as { payload: { escalation: { caseId: string } } };
    esc.payload.escalation.caseId = 'case-other';
    expect(codeOf(() => replayEvents(e))).toBe('case-mismatch');
  });

  it('keeps a mid-stream budget-exhausted event out of the escalation field', () => {
    const events = load('nodegoat-sqli-001').map((e) => structuredClone(e));
    events.splice(9, 0, {
      schemaVersion: 1,
      caseId: CASE,
      seq: 0,
      stage: 'defense',
      at: '2026-11-05T12:00:08.500Z',
      actor: 'judge',
      type: 'budget-exhausted',
      payload: escalationPayload(),
    });
    const r = replayEvents(reseq(events));
    expect(r.outcome).toBe('proven-fixed');
    expect(r.escalation).toBeUndefined();
    expect(r.budgetExhausted?.reason).toBe('budget-exhausted');
  });

  it('rejects events after a mid-stream escalated event', () => {
    const events = load('nodegoat-sqli-001').map((e) => structuredClone(e));
    events.splice(9, 0, {
      schemaVersion: 1,
      caseId: CASE,
      seq: 0,
      stage: 'defense',
      at: '2026-11-05T12:00:08.500Z',
      actor: 'stenographer',
      type: 'escalated',
      payload: escalationPayload(),
    });
    expect(failOf(() => replayEvents(reseq(events)))).toEqual({
      code: 'event-after-terminal',
      index: 10,
    });
  });
});

/**
 * A full trial stream in exactly the order the Orchestrator (packages/trial) emits it: the stage
 * that ends the case writes the terminal event and the verdict, then `stage-exited` to the
 * terminal stage, then `stage-entered` at it. Each model call is charged its full reservation and
 * the unspent part is released against the charge's seq (contracts v1.2, CR-T1).
 */
type Ending = 'proven' | 'dismissed' | 'escalated';
const TRIAL_CASE = 'case-orchestrator-001';
const reservation = {
  stage: 'defense',
  attempt: 1,
  inputTokens: 1000,
  outputTokens: 500,
  usd: 0.1,
  wallMs: 0,
};
const refund = { ...reservation, inputTokens: 990, outputTokens: 495, usd: 0.09 };
const netRow = { ...reservation, inputTokens: 10, outputTokens: 5, usd: 0.01 };
const budgetState = {
  remainingInputTokens: 900000,
  remainingOutputTokens: 90000,
  remainingUsd: 4.5,
  exhausted: false,
};

function orchestratorStream(ending: Ending): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  const push = (stage: string, type: string, payload: object, actor = 'stenographer') => {
    out.push({
      schemaVersion: 1,
      caseId: TRIAL_CASE,
      seq: out.length,
      stage,
      at: `2026-11-05T12:00:${String(out.length).padStart(2, '0')}.000Z`,
      actor,
      type,
      payload,
    });
    return out.length - 1;
  };
  const move = (from: string, to: string) => {
    push(from, 'stage-exited', { to });
    push(to, 'stage-entered', { from });
  };
  const verdict = (outcome: string) => ({
    verdict: {
      schemaVersion: 1,
      caseId: TRIAL_CASE,
      outcome,
      exhibits: [],
      ballots: [],
      summary: 'Generated from the structured verdict.',
      promptVersions: {},
      modelIds: {},
      cost: [netRow],
    },
  });

  push('intake', 'stage-entered', {});
  move('intake', 'map');
  move('map', 'arraign');
  move('arraign', 'defense');
  const seq = push(
    'defense',
    'cost-charged',
    { cost: reservation, remaining: budgetState },
    'defense',
  );
  push(
    'defense',
    'cost-released',
    { cost: refund, remaining: budgetState, reservationSeq: seq, reason: 'reservation-unspent' },
    'defense',
  );
  if (ending === 'dismissed') {
    push('defense', 'dismissed', {
      dismissal: { schemaVersion: 1, candidateId: 'cand-1', reason: 'unreachable', detail: 'test' },
    });
    push('defense', 'verdict-written', verdict('dismissed'));
    move('defense', 'dismissed');
  } else if (ending === 'escalated') {
    push('defense', 'escalated', {
      escalation: {
        schemaVersion: 1,
        caseId: TRIAL_CASE,
        reason: 'no-admissible-witness-above-floor',
        detail: 'test',
      },
    });
    push('defense', 'verdict-written', verdict('escalated'));
    move('defense', 'escalated');
  } else {
    move('defense', 'prosecution');
    move('prosecution', 'remedy');
    move('remedy', 'verify');
    push('verify', 'verdict-written', verdict('proven-fixed'));
    move('verify', 'verdict');
  }
  return out;
}

describe('replayEvents over Orchestrator-ordered streams (TRL-3)', () => {
  it.each([
    ['proven', 'proven-fixed'],
    ['dismissed', 'dismissed'],
    ['escalated', 'escalated'],
  ] as const)('accepts the closing bookkeeping after a %s verdict', (ending, outcome) => {
    const events = orchestratorStream(ending);
    const r = replayEvents(events);
    expect(r.outcome).toBe(outcome);
    expect(r.verdict?.outcome).toBe(outcome);
    expect(r.complete).toBe(true);
    expect(r.eventCount).toBe(events.length);
  });

  it('rejects anything after the closing stage-entered', () => {
    const events = orchestratorStream('proven');
    const extra = { ...structuredClone(events[events.length - 1]), seq: events.length };
    expect(failOf(() => replayEvents([...events, extra]))).toEqual({
      code: 'event-after-terminal',
      index: events.length,
    });
  });

  it('rejects a closing stage-exited to a stage other than the verdict stage', () => {
    const events = orchestratorStream('escalated').map((e) => structuredClone(e));
    const exit = events[events.length - 2] as { payload: { to: string } };
    exit.payload.to = 'prosecution';
    expect(failOf(() => replayEvents(events.slice(0, -1)))).toEqual({
      code: 'event-after-terminal',
      index: events.length - 2,
    });
  });

  it('rejects a closing stage-exited that disagrees with the verdict outcome', () => {
    const events = orchestratorStream('dismissed').map((e) => structuredClone(e));
    const exit = events[events.length - 2] as { payload: { to: string } };
    const enter = events[events.length - 1] as { stage: string };
    exit.payload.to = 'escalated';
    enter.stage = 'escalated';
    expect(codeOf(() => replayEvents(events))).toBe('event-after-terminal');
  });

  it('rejects a second closing stage-exited or a non-entry after the exit', () => {
    const events = orchestratorStream('proven');
    const exit = events[events.length - 2];
    const doubled = reseq([
      ...events.slice(0, -1),
      structuredClone(exit) as Record<string, unknown>,
    ]);
    expect(codeOf(() => replayEvents(doubled))).toBe('event-after-terminal');
  });

  it('rejects a closing stage-entered at the wrong stage', () => {
    const events = orchestratorStream('proven').map((e) => structuredClone(e));
    const enter = events[events.length - 1] as { stage: string };
    enter.stage = 'escalated';
    expect(codeOf(() => replayEvents(events))).toBe('stage-mismatch');
  });

  it('rejects a stream that stops between the closing exit and its entry', () => {
    const events = orchestratorStream('escalated').slice(0, -1);
    expect(codeOf(() => replayEvents(events))).toBe('no-terminal-event');
  });
});

describe('replayEvents nets cost-released against its reservation (TRL-4)', () => {
  it('reports net spend, matching Verdict.cost', () => {
    const r = replayEvents(orchestratorStream('proven'));
    expect(r.costRows).toHaveLength(1);
    expect(r.costRows[0]).toEqual(netRow);
    expect(r.cost.inputTokens).toBe(10);
    expect(r.cost.outputTokens).toBe(5);
    expect(r.cost.usd).toBe(0.01);
    expect(r.costRows).toEqual(r.verdict?.cost);
  });

  it('rejects a release with no matching reservation', () => {
    const events = orchestratorStream('proven').map((e) => structuredClone(e));
    const rel = events.find((e) => e['type'] === 'cost-released') as {
      payload: { reservationSeq: number };
    };
    rel.payload.reservationSeq = 3;
    expect(codeOf(() => replayEvents(events))).toBe('bad-release');
  });

  it('rejects a release that names a later seq', () => {
    const events = orchestratorStream('proven').map((e) => structuredClone(e));
    const idx = events.findIndex((e) => e['type'] === 'cost-released');
    (events[idx] as { payload: { reservationSeq: number } }).payload.reservationSeq = idx + 5;
    expect(failOf(() => replayEvents(events))).toEqual({ code: 'bad-release', index: idx });
  });

  it('rejects releasing the same reservation twice', () => {
    const events = orchestratorStream('proven');
    const idx = events.findIndex((e) => e['type'] === 'cost-released');
    const again = structuredClone(events[idx]) as Record<string, unknown>;
    const doubled = reseq([...events.slice(0, idx + 1), again, ...events.slice(idx + 1)]);
    expect(failOf(() => replayEvents(doubled))).toEqual({ code: 'bad-release', index: idx + 1 });
  });

  it('rejects a release larger than the charge', () => {
    const events = orchestratorStream('proven').map((e) => structuredClone(e));
    const rel = events.find((e) => e['type'] === 'cost-released') as {
      payload: { cost: { usd: number } };
    };
    rel.payload.cost.usd = 0.5;
    expect(codeOf(() => replayEvents(events))).toBe('bad-release');
  });
});
