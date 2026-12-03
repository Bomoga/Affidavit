import { TERMINAL_STAGES, type CaseStage, type TrialEvent } from '@affidavit/contracts';

/**
 * The stages the 3D courtroom should show for a record, in order.
 *
 * A stage is shown as soon as any event is recorded in it, not only on `stage-entered`: the
 * pipeline writes the verdict in the verdict stage without a `stage-entered` for it, and an
 * `escalated` or `dismissed` event is recorded in the stage the case was in when it stopped. Those
 * two are mapped to their own closing scenes. Nothing follows a closing scene, so a late event
 * from an earlier stage cannot pull the courtroom back.
 */
export function courtroomStages(events: readonly TrialEvent[]): CaseStage[] {
  const stages: CaseStage[] = [];
  for (const event of events) {
    const stage: CaseStage =
      event.type === 'escalated' || event.type === 'dismissed' ? event.type : event.stage;
    if (stages.at(-1) === stage) continue;
    stages.push(stage);
    if (TERMINAL_STAGES.includes(stage)) break;
  }
  return stages;
}
