import {
  TrialEvent,
  isLegalTransition,
  type Ballot,
  type CaseId,
  type CaseStage,
  type Dismissal,
  type Escalation,
  type ExhibitId,
  type StageCost,
  type Verdict,
} from '@affidavit/contracts';

export type ReplayErrorCode =
  | 'empty-stream'
  | 'unparsable-event'
  | 'case-mismatch'
  | 'seq-gap'
  | 'seq-not-monotonic'
  | 'illegal-transition'
  | 'stage-mismatch'
  | 'event-after-terminal'
  | 'verdict-outcome-mismatch'
  | 'bad-first-event'
  | 'no-terminal-event'
  | 'bad-release';

export class ReplayError extends Error {
  constructor(
    readonly code: ReplayErrorCode,
    /** Index into the input array, or -1 when the problem is the stream as a whole. */
    readonly index: number,
    message: string,
  ) {
    super(message);
    this.name = 'ReplayError';
  }
}

export type TrialOutcome = Verdict['outcome'];

export interface CostTotals {
  inputTokens: number;
  outputTokens: number;
  usd: number;
  wallMs: number;
}

export interface ReplayResult {
  caseId: CaseId;
  outcome: TrialOutcome;
  verdict?: Verdict;
  /** Exhibits cited by the verdict when there is one, else every exhibit submitted in the stream. */
  exhibits: ExhibitId[];
  ballots: Ballot[];
  /**
   * One row per `cost-charged` event, in order, net of any `cost-released` event that names it by
   * `reservationSeq` (contracts v1.2, CR-T1), so the rows report what was actually spent.
   */
  costRows: StageCost[];
  /** Sum of `costRows`. */
  cost: CostTotals;
  /** From an `escalated` event only. */
  escalation?: Escalation;
  /** From a mid-stream `budget-exhausted` event; not by itself an escalation. */
  budgetExhausted?: Escalation;
  dismissal?: Dismissal;
  eventCount: number;
  /** Stage of the first recorded event. */
  opensAt: CaseStage;
  /** True only when the stream opens at intake with no `from`; truncated streams are partial. */
  complete: boolean;
}

type Parsed = ReturnType<typeof TrialEvent.parse>;

/**
 * Terminal status comes from the event type, not from the event's stage field: escalated and
 * dismissed events may carry the stage the case was in when it ended. A verdict-written event
 * may follow an escalated or dismissed event as the final event, and must then agree with it.
 */
function isTerminal(e: Parsed): boolean {
  return e.type === 'verdict-written' || e.type === 'escalated' || e.type === 'dismissed';
}

/** Payload case ids must match the stream's case. Dismissal carries no case id to check. */
function checkEventCase(e: Parsed, caseId: CaseId, index: number): void {
  const payloadCase =
    e.type === 'verdict-written'
      ? e.payload.verdict.caseId
      : e.type === 'escalated' || e.type === 'budget-exhausted'
        ? e.payload.escalation.caseId
        : undefined;
  if (payloadCase !== undefined && payloadCase !== caseId) {
    throw new ReplayError('case-mismatch', index, `event ${index} payload belongs to another case`);
  }
}

/** A verdict that says escalated or dismissed needs the matching terminal event before it. */
function checkClosingVerdict(
  prev: Parsed | undefined,
  cur: Extract<Parsed, { type: 'verdict-written' }>,
  index: number,
): void {
  const outcome = cur.payload.verdict.outcome;
  const expectedPrev =
    prev?.type === 'escalated' ? 'escalated' : prev?.type === 'dismissed' ? 'dismissed' : undefined;
  const ok =
    expectedPrev !== undefined
      ? outcome === expectedPrev
      : outcome !== 'escalated' && outcome !== 'dismissed';
  if (!ok) {
    throw new ReplayError(
      'verdict-outcome-mismatch',
      index,
      `event ${index} writes outcome ${outcome} but the preceding event is ${prev?.type ?? 'absent'}`,
    );
  }
}

/** The stage a case moves into once `terminal` has ended it. */
function terminalStageOf(terminal: Parsed): CaseStage | undefined {
  if (terminal.type === 'dismissed' || terminal.type === 'escalated') return terminal.type;
  if (terminal.type !== 'verdict-written') return undefined;
  const outcome = terminal.payload.verdict.outcome;
  return outcome === 'dismissed' || outcome === 'escalated' ? outcome : 'verdict';
}

function checkStages(prev: Parsed, cur: Parsed, index: number): void {
  if (prev.type === 'stage-exited') {
    if (cur.stage !== prev.payload.to) {
      throw new ReplayError(
        'stage-mismatch',
        index,
        `event ${index} is in stage ${cur.stage} but the previous event exited to ${prev.payload.to}`,
      );
    }
  } else if (cur.stage !== prev.stage && !isLegalTransition(prev.stage, cur.stage)) {
    throw new ReplayError(
      'illegal-transition',
      index,
      `event ${index} moves stage ${prev.stage} to ${cur.stage} without a legal transition`,
    );
  }
  if (cur.type === 'stage-entered' && cur.payload.from !== undefined) {
    if (cur.payload.from !== prev.stage) {
      throw new ReplayError(
        'stage-mismatch',
        index,
        `event ${index} enters from ${cur.payload.from} but the previous event was in ${prev.stage}`,
      );
    }
  }
}

/**
 * Validates a recorded trial stream and extracts a structured result. Pure: no I/O, no model
 * calls. Throws `ReplayError` on the first structural problem.
 */
export function replayEvents(raw: readonly unknown[]): ReplayResult {
  const events: Parsed[] = raw.map((item, index) => {
    const parsed = TrialEvent.safeParse(item);
    if (!parsed.success) {
      throw new ReplayError(
        'unparsable-event',
        index,
        `event ${index} does not satisfy TrialEvent: ${parsed.error.message}`,
      );
    }
    return parsed.data;
  });

  const first = events[0];
  if (first === undefined) throw new ReplayError('empty-stream', -1, 'event stream is empty');
  // A stream opens with stage-entered at intake (no `from`), or, for a recorded partial case,
  // with stage-entered declaring a `from` that legally leads to its stage.
  const openOk =
    first.type === 'stage-entered' &&
    (first.payload.from === undefined
      ? first.stage === 'intake'
      : isLegalTransition(first.payload.from, first.stage));
  if (!openOk) {
    throw new ReplayError(
      'bad-first-event',
      0,
      'stream must open with stage-entered at intake, or stage-entered from a legal predecessor stage',
    );
  }

  let prev: Parsed | undefined;
  let expectedSeq = 0;
  // After the terminal event the Orchestrator still records the case moving into its terminal
  // stage: one `stage-exited` to that stage, then the matching `stage-entered`. Nothing else.
  let phase: 'running' | 'ended' | 'exited' | 'closed' = 'running';
  let terminal: Parsed | undefined;
  let endStage: CaseStage | undefined;
  for (const [index, cur] of events.entries()) {
    if (cur.caseId !== first.caseId) {
      throw new ReplayError('case-mismatch', index, `event ${index} belongs to another case`);
    }
    if (prev !== undefined && cur.seq <= prev.seq) {
      throw new ReplayError(
        'seq-not-monotonic',
        index,
        `event ${index} has seq ${cur.seq} after seq ${prev.seq}`,
      );
    }
    if (cur.seq !== expectedSeq) {
      throw new ReplayError(
        'seq-gap',
        index,
        `event ${index} has seq ${cur.seq}, expected ${expectedSeq}`,
      );
    }
    expectedSeq += 1;

    if (cur.type === 'stage-exited' && !isLegalTransition(cur.stage, cur.payload.to)) {
      throw new ReplayError(
        'illegal-transition',
        index,
        `event ${index} exits ${cur.stage} to ${cur.payload.to}, which is not a legal transition`,
      );
    }
    checkEventCase(cur, first.caseId, index);
    if (cur.type === 'verdict-written') checkClosingVerdict(prev, cur, index);
    if (prev !== undefined) {
      const closingVerdict =
        cur.type === 'verdict-written' && (prev.type === 'escalated' || prev.type === 'dismissed');
      const closingExit =
        phase === 'ended' &&
        terminal !== undefined &&
        cur.type === 'stage-exited' &&
        cur.stage === endStage &&
        cur.payload.to === terminalStageOf(terminal);
      const closingEntry = phase === 'exited' && cur.type === 'stage-entered';
      const allowed =
        phase === 'running' ||
        (phase === 'ended' && (closingVerdict || closingExit)) ||
        (phase === 'exited' && closingEntry);
      if (!allowed) {
        throw new ReplayError(
          'event-after-terminal',
          index,
          `event ${index} follows a terminal event`,
        );
      }
      // A closing verdict is written after the case ended, so its stage is not a transition, and
      // the closing exit was checked against the stage the case ended in above.
      if (!closingVerdict && !closingExit) checkStages(prev, cur, index);
      if (closingExit) phase = 'exited';
      else if (closingEntry) phase = 'closed';
    }
    if (isTerminal(cur)) {
      if (phase === 'running') endStage = cur.stage;
      phase = 'ended';
      terminal = cur;
    }
    prev = cur;
  }

  const last = events[events.length - 1];
  if (terminal === undefined || last === undefined || phase === 'running' || phase === 'exited') {
    throw new ReplayError(
      'no-terminal-event',
      events.length - 1,
      phase === 'exited'
        ? 'stream stops after the closing stage-exited, before the matching stage-entered'
        : 'stream does not end in a terminal event',
    );
  }

  const costRows: StageCost[] = [];
  const ballotEvents: Ballot[] = [];
  const submitted: ExhibitId[] = [];
  let escalation: Escalation | undefined;
  let budgetExhausted: Escalation | undefined;
  let dismissal: Dismissal | undefined;
  // Charge seq to its row in `costRows`, and the seqs already released.
  const chargeRow = new Map<number, number>();
  const released = new Set<number>();
  for (const [index, e] of events.entries()) {
    if (e.type === 'cost-charged') {
      chargeRow.set(e.seq, costRows.length);
      costRows.push({ ...e.payload.cost });
    } else if (e.type === 'cost-released') {
      const { reservationSeq, cost: refund } = e.payload;
      const rowIndex = chargeRow.get(reservationSeq);
      const row = rowIndex === undefined ? undefined : costRows[rowIndex];
      const why =
        row === undefined
          ? `names reservation seq ${reservationSeq}, which is no earlier cost-charged event`
          : released.has(reservationSeq)
            ? `releases reservation seq ${reservationSeq} a second time`
            : row.stage !== refund.stage || row.attempt !== refund.attempt
              ? `releases ${refund.stage} attempt ${refund.attempt} against a ${row.stage} attempt ${row.attempt} charge`
              : refund.inputTokens > row.inputTokens ||
                  refund.outputTokens > row.outputTokens ||
                  refund.usd > row.usd ||
                  refund.wallMs > row.wallMs
                ? `gives back more than reservation seq ${reservationSeq} charged`
                : undefined;
      if (why !== undefined || row === undefined || rowIndex === undefined) {
        throw new ReplayError('bad-release', index, `event ${index} ${why ?? 'is invalid'}`);
      }
      released.add(reservationSeq);
      costRows[rowIndex] = {
        ...row,
        inputTokens: row.inputTokens - refund.inputTokens,
        outputTokens: row.outputTokens - refund.outputTokens,
        // Float subtraction leaves noise (0.1 - 0.09); snapping to 1e-12 removes it while still
        // showing a sub-micro-dollar spend, so the net agrees with Verdict.cost.
        usd: Math.round((row.usd - refund.usd) * 1e12) / 1e12,
        wallMs: row.wallMs - refund.wallMs,
      };
    } else if (e.type === 'ballot-cast') ballotEvents.push(e.payload.ballot);
    else if (e.type === 'exhibit-submitted') submitted.push(e.payload.exhibitId);
    else if (e.type === 'escalated') escalation = e.payload.escalation;
    else if (e.type === 'budget-exhausted') budgetExhausted = e.payload.escalation;
    else if (e.type === 'dismissed') dismissal = e.payload.dismissal;
  }
  const cost = costRows.reduce<CostTotals>(
    (t, c) => ({
      inputTokens: t.inputTokens + c.inputTokens,
      outputTokens: t.outputTokens + c.outputTokens,
      usd: t.usd + c.usd,
      wallMs: t.wallMs + c.wallMs,
    }),
    { inputTokens: 0, outputTokens: 0, usd: 0, wallMs: 0 },
  );

  const extras = {
    ...(escalation !== undefined ? { escalation } : {}),
    ...(budgetExhausted !== undefined ? { budgetExhausted } : {}),
    ...(dismissal !== undefined ? { dismissal } : {}),
  };
  const base = {
    caseId: last.caseId,
    costRows,
    cost,
    eventCount: events.length,
    opensAt: first.stage,
    // Spend before the first recorded event is invisible, so only intake-opening streams count.
    complete:
      first.stage === 'intake' &&
      first.type === 'stage-entered' &&
      first.payload.from === undefined,
    ...extras,
  };
  if (terminal.type === 'verdict-written') {
    const verdict = terminal.payload.verdict;
    return {
      ...base,
      outcome: verdict.outcome,
      verdict,
      exhibits: [...verdict.exhibits],
      ballots: [...verdict.ballots],
    };
  }
  return {
    ...base,
    outcome: terminal.type === 'dismissed' ? 'dismissed' : 'escalated',
    exhibits: submitted,
    ballots: ballotEvents,
  };
}
