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
