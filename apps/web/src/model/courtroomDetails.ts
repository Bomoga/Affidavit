import type { Ballot, CaseStage, Dismissal, TrialEvent, Verdict } from '@affidavit/contracts';
import { buildCaseView, isAccepted, isJudgeVerify, recordedEvents } from './caseView.js';
import type { ExhibitView } from './caseView.js';

/** One live field for the courtroom's Details popup: a value, or the rows of a table. */
export type DetailValue = string | string[][];

/**
 * Live fields per stage. Each key replaces the item with the same key in
 * `public/courtroom/details.js`; a test keeps the two in step. A stage or key is absent when the
 * record holds nothing for it, and the popup then shows its sample value, tagged as sample data.
 */
export type CourtroomDetails = Partial<Record<CaseStage, Record<string, DetailValue>>>;

function ruling(x: ExhibitView): string {
  if (!x.judged) return 'no ruling recorded yet';
  if (x.admitted) return 'admitted';
  return `not admitted (rule ${x.rejectedBy ?? 'not recorded'})`;
}

function onVulnerable(x: ExhibitView): string {
  if (!x.proof) return 'no result recorded';
  return x.proof.vulnPass ? 'passes' : 'does not pass';
}

/** The differential half. A missing safe result is said plainly, never shown as a pass. */
function onSafe(x: ExhibitView): string {
  if (!x.proof) return 'no result recorded';
  if (x.proof.safeVariantFail === undefined) return 'no known-safe variant was compared';
  return x.proof.safeVariantFail ? 'fails' : 'does not fail';
}

function family(x: ExhibitView): string {
  const f = x.proof?.family;
  return f ? `${f.passed} of ${f.total} parameters` : 'not recorded';
}

function ballotRow(b: Ballot): string[] {
  return [b.jurorId, b.mandate, b.question, b.vote, b.citedExhibits.join(', ')];
}

const yesNo = (ok: boolean, yes: string, no: string): string => (ok ? yes : no);

/**
 * What the event stream can tell the courtroom's Details popup, per stage.
 *
 * The stream carries exhibit ids, Judge results, ballots and the closing record. It does not
 * carry the case file or any exhibit content, so intake, map and arraign have no live fields, and
 * neither do the witness code and the patch diff. Everything here is copied from the record as
 * recorded; nothing is derived beyond the Judge's own rules in `caseView`.
 */
export function courtroomDetails(input: readonly TrialEvent[]): CourtroomDetails {
  const events = recordedEvents(input);
  const out: CourtroomDetails = {};
  if (events.length === 0) return out;

  const view = buildCaseView(events);
  const witnesses = view.exhibits.filter((x) => x.kind === 'witness');
  const counters = view.exhibits.filter((x) => x.kind === 'counterexample');
  const patches = view.exhibits.filter((x) => x.kind === 'patch');

  if (witnesses.length > 0) {
    out.defense = {
      witnessId: witnesses.map((x) => x.id).join(', '),
      rulings: witnesses.map((x) => [x.id, onVulnerable(x), onSafe(x), family(x), ruling(x)]),
    };
  }

  if (counters.length > 0) {
    out.prosecution = {
      counterId: counters.map((x) => x.id).join(', '),
      counterexamples: counters.map((x) => [x.id, onVulnerable(x), onSafe(x), ruling(x)]),
    };
  }

  if (patches.length > 0) out.remedy = { patchId: patches.map((x) => x.id).join(', ') };

  // The Judge's last patch check recorded before any verdict; a later one never counts.
  let verdict: Verdict | undefined;
  let dismissal: Dismissal | undefined;
  let check: Extract<TrialEvent, { type: 'verify-result' }> | undefined;
  const cast: Ballot[] = [];
  for (const e of events) {
    if (e.type === 'verdict-written') verdict ??= e.payload.verdict;
    else if (e.type === 'dismissed') dismissal ??= e.payload.dismissal;
    else if (e.type === 'ballot-cast') cast.push(e.payload.ballot);
    else if (isJudgeVerify(e) && verdict === undefined) check = e;
  }

  if (check) {
    const r = check.payload.result;
    const admitted = counters.filter((x) => x.admitted).map((x) => x.id);
    out.verify = {
      patchChecked: r.patchExhibitId,
      familyFlipped: yesNo(
        r.familyFlipped,
        'flipped: the witness family fails on the patched build',
        'not flipped: the witness family still passes on the patched build',
      ),
      suitePassed: yesNo(
        r.suitePassed,
        'passes on the patched build',
        'fails on the patched build',
      ),
      rescanClean: yesNo(r.rescanClean, 'clean', 'not clean: the scan still reports a finding'),
      verifyRuling: isAccepted(r, admitted)
        ? 'patch accepted by the Judge'
        : `patch not accepted (rule ${r.rejectedBy ?? 'not recorded'})`,
      ...(r.counterexamples.length > 0
        ? {
            survivors: r.counterexamples.map((c) => [
              c.exhibitId,
              c.survived
                ? 'still passes on the patched build (survived)'
                : 'fails on the patched build (did not survive)',
            ]),
          }
        : {}),
    };
  }

  // Ballots are events of their own; a record that only lists them in the verdict still has them.
  const ballots = cast.length > 0 ? cast : (verdict?.ballots ?? []);
  if (ballots.length > 0) out.jury = { ballots: ballots.map(ballotRow) };

  if (verdict) {
    out.verdict = {
      outcome: verdict.outcome,
      ...(verdict.severity !== undefined ? { severity: verdict.severity } : {}),
      ...(verdict.exhibits.length > 0 ? { cited: verdict.exhibits.join(', ') } : {}),
      ...(verdict.bundleSha256 !== undefined ? { bundleSha256: verdict.bundleSha256 } : {}),
    };
  }

  if (dismissal) {
    out.dismissed = {
      reason: dismissal.reason,
      candidateId: dismissal.candidateId,
      ...(dismissal.detail ? { detail: dismissal.detail } : {}),
    };
  }

  if (view.humanReview) {
    out.escalated = {
      reason: view.humanReview.reason,
      ...(view.humanReview.detail ? { detail: view.humanReview.detail } : {}),
      ...(witnesses.length > 0 ? { attempts: witnesses.map((x) => [x.id, ruling(x)]) } : {}),
    };
  }

  return out;
}
