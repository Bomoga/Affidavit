import { TrialEvent } from '@affidavit/contracts';
import { readFixtureJson } from '@affidavit/testing';
import { describe, expect, it } from 'vitest';
import {
  installedDetails,
  itemKey,
  readDetailsSource,
  stageItems,
} from '../testing/courtroomDetailsData.js';
import { courtroomDetails } from './courtroomDetails.js';

function loadTrial(name: string): TrialEvent[] {
  return TrialEvent.array().parse(readFixtureJson(`trials/${name}.events.json`));
}

// The page's own static script, run the way the page runs it (see courtroomDetailsData.ts).
// eslint-disable-next-line @typescript-eslint/no-implied-eval
(new Function(readDetailsSource()) as () => void)();

const GATE = loadTrial('nodegoat-sqli-001');
const ESCALATED = loadTrial('escalated-001');

describe('courtroomDetails', () => {
  it('is empty before any event arrives', () => {
    expect(courtroomDetails([])).toEqual({});
  });

  it('has nothing for the stages the stream carries no content for', () => {
    const d = courtroomDetails(GATE);
    expect(d.intake).toBeUndefined();
    expect(d.map).toBeUndefined();
    expect(d.arraign).toBeUndefined();
  });

  it('reports the witness ruling on both builds as recorded', () => {
    expect(courtroomDetails(GATE).defense).toEqual({
      witnessId: 'exhibit-witness-001',
      rulings: [['exhibit-witness-001', 'passes', 'fails', '3 of 3 parameters', 'admitted']],
    });
  });

  it('reports the patch, the Judge check and the verdict', () => {
    const d = courtroomDetails(GATE);
    expect(d.remedy).toEqual({ patchId: 'exhibit-patch-001' });
    expect(d.verify).toMatchObject({
      patchChecked: 'exhibit-patch-001',
      verifyRuling: 'patch accepted by the Judge',
    });
    // The recorded check lists no counterexamples, so no survivors table is claimed.
    expect(d.verify?.['survivors']).toBeUndefined();
    expect(d.verdict).toMatchObject({
      outcome: 'proven-fixed',
      severity: 'high',
      cited: 'exhibit-witness-001, exhibit-patch-001',
    });
    // No bundle hash is in this record, so none is sent and the popup keeps its sample tag.
    expect(d.verdict?.['bundleSha256']).toBeUndefined();
  });

  it('takes ballots from the verdict when no ballot event was recorded', () => {
    expect(courtroomDetails(GATE).jury).toEqual({
      ballots: [['juror-security', 'security', 'severity', 'high', 'exhibit-witness-001']],
    });
  });

  it('reports an escalation with each Defense attempt and the rule that rejected it', () => {
    const d = courtroomDetails(ESCALATED);
    expect(d.escalated).toEqual({
      reason: 'no-admissible-witness-above-floor',
      detail: 'second Defense attempt produced no admissible witness',
      attempts: [
        ['exhibit-witness-001', 'not admitted (rule stable-3of3)'],
        ['exhibit-witness-002', 'not admitted (rule differential)'],
      ],
    });
    expect(d.verdict).toBeUndefined();
  });

  it('never shows a missing safe-variant result as a pass or a fail', () => {
    const noSafe = GATE.map((e) => {
      if (e.type !== 'exhibit-result') return e;
      const result = { ...e.payload.result };
      delete result.safeVariantFail;
      return { ...e, payload: { result } };
    });
    expect(courtroomDetails(noSafe).defense?.['rulings']).toEqual([
      [
        'exhibit-witness-001',
        'passes',
        'no known-safe variant was compared',
        '3 of 3 parameters',
        'admitted',
      ],
    ]);
  });

  // The page replaces a sample item only when a live key has the same name and shape, so a key
  // that drifts would silently leave sample data on screen during a real run.
  it('only sends keys the Details popup has an item for, in the same shape', () => {
    const data = installedDetails();
    for (const events of [GATE, ESCALATED]) {
      for (const [stage, fields] of Object.entries(courtroomDetails(events))) {
        const items = stageItems(data, stage);
        for (const [key, value] of Object.entries(fields)) {
          const item = items.find((i) => itemKey(i) === key);
          expect(item, `${stage}.${key}`).toBeDefined();
          if (typeof value === 'string') {
            expect(item?.table, `${stage}.${key}`).toBeUndefined();
          } else {
            expect(item?.table, `${stage}.${key}`).toBe(key);
            for (const row of value)
              expect(row, `${stage}.${key}`).toHaveLength(item!.cols!.length);
          }
        }
      }
    }
  });
});
