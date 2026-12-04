import type { CaseStage } from '@affidavit/contracts';
import type { CaseView } from '../model/caseView.js';

/** The stage of the latest docket entry, or undefined before any event arrives. */
export function currentStage(view: CaseView): CaseStage | undefined {
  return view.docket.at(-1)?.stage;
}

/** The canonical pipeline order for the stage progress bar. */
const STAGE_ORDER: readonly CaseStage[] = [
  'intake',
  'map',
  'arraign',
  'defense',
  'prosecution',
  'remedy',
  'verify',
  'jury',
  'verdict',
  'dismissed',
  'escalated',
];

const STAGE_SHORT: Record<CaseStage, string> = {
  intake: 'Intake',
  map: 'Map',
  arraign: 'Arraign',
  defense: 'Defense',
  prosecution: 'Prosecution',
  remedy: 'Remedy',
  verify: 'Verify',
  jury: 'Jury',
  verdict: 'Verdict',
  dismissed: 'Closed',
  escalated: 'Escalated',
};

/** A horizontal progress bar showing where the case sits in the pipeline. Sidebar component. */
export function StageProgress({ view }: { view: CaseView }) {
  const stage = currentStage(view);
  const activeStage = view.humanReview ? 'escalated' : stage;
  const activeIndex = activeStage ? STAGE_ORDER.indexOf(activeStage) : -1;

  return (
    <div className="stage-progress">
      <p className="label">Progress</p>
      <div
        className="stage-bar"
        role="img"
        aria-label={
          activeStage
            ? `Stage ${activeIndex + 1} of ${STAGE_ORDER.length}: ${STAGE_SHORT[activeStage]}`
            : `Not started, ${STAGE_ORDER.length} stages`
        }
      >
        {STAGE_ORDER.map((s, i) => {
          const state = i < activeIndex ? 'done' : i === activeIndex ? 'active' : 'pending';
          return <span key={s} className={`stage-seg stage-seg--${state}`} />;
        })}
      </div>
      <p className="stage-progress-label">
        {activeStage ? (
          <span className="stage-current">{STAGE_SHORT[activeStage]}</span>
        ) : (
          'Not started'
        )}
        {` / ${STAGE_ORDER.length} stages`}
      </p>
    </div>
  );
}

/** The nine stages every trial walks through. The two endings are shown only when reached. */
const MAIN_STAGES = STAGE_ORDER.slice(0, 9);

/**
 * The case at a glance, for the top of the sidebar: which case, each stage it has
 * passed, and how much is in the record. Everything is counted from the view; the case id is the
 * only recorded text and is rendered as plain text.
 */
export function CaseSidebar({ view, slug }: { view: CaseView; slug: string }) {
  const stage = currentStage(view);
  const activeStage = view.humanReview ? 'escalated' : stage;
  const activeIndex = activeStage ? STAGE_ORDER.indexOf(activeStage) : -1;
  const ending = activeIndex >= MAIN_STAGES.length ? activeStage : undefined;
  const reached = new Set(view.docket.map((d) => d.stage));
  const count = (kind: CaseView['exhibits'][number]['kind']) =>
    view.exhibits.filter((x) => x.kind === kind).length;
  const facts: readonly (readonly [string, string])[] = [
    ['Exhibits filed', String(view.exhibits.length)],
    ['Admitted by the Judge', String(view.exhibits.filter((x) => x.admitted).length)],
    ['Witnesses', String(count('witness'))],
    ['Counterexamples', String(count('counterexample'))],
    ['Patches', String(count('patch'))],
    ['Docket entries', String(view.docket.length)],
  ];
  const rows = [...MAIN_STAGES, ...(ending ? [ending] : [])];
  return (
    <div className="case-side">
      <div>
        <p className="label">Case</p>
        <p className="case-side-id">{slug}</p>
      </div>
      <div>
        <p className="label">Stages</p>
        <ol className="case-side-stages">
          {rows.map((s) => {
            const state = s === activeStage ? 'active' : reached.has(s) ? 'done' : 'pending';
            return (
              <li key={s} data-state={state}>
                <span className="mark">
                  {state === 'active' ? 'now' : state === 'done' ? 'done' : ''}
                </span>
                {STAGE_SHORT[s]}
                {state === 'pending' ? <span className="sr-only"> (not reached)</span> : null}
              </li>
            );
          })}
        </ol>
      </div>
      <div>
        <p className="label">Record</p>
        <dl className="case-side-facts">
          {facts.map(([k, v]) => (
            <div key={k} className="case-side-fact">
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
