import type { Exhibit, TrialEvent } from '@affidavit/contracts';
import { useId, useState, type ReactNode } from 'react';
import type { CaseView, DocketEntry, ExhibitView } from '../model/caseView.js';
import { TerminalWithScrubber, type TerminalBriefProps } from '../terminal/Terminal.js';
import { Courtroom } from './Courtroom.js';
import { REVIEW_REASON, RULE_TEXT, STATUS_STAMP } from './status.js';

// Everything below renders case content (summaries, ids, details) as React text children only.
// Case content is untrusted: no raw HTML, no URLs or styles built from it.

export function Stamp({ view }: { view: CaseView }) {
  // The verified look comes only from the view model's own stamp field, never from status text.
  const { text, tone } =
    view.stamp === 'VERIFIED'
      ? ({ text: view.stamp, tone: 'verified' } as const)
      : view.status === 'verified'
        ? STATUS_STAMP.unverified
        : STATUS_STAMP[view.status];
  return (
    <p className={`stamp stamp--${tone}`}>
      <span className="sr-only">Status: </span>
      {text}
    </p>
  );
}

/**
 * Shown under an UNVERIFIED stamp when the only thing missing is the Judge's patch check, so the
 * state is not read as a failed fix. Static text; the stamp itself stays UNVERIFIED.
 */
export function StampNote({ view }: { view: CaseView }) {
  if (!view.awaitingVerification) return null;
  return (
    <p className="stamp-note">
      Judge verification event not yet recorded. Nothing in the record says the fix failed.
    </p>
  );
}

/** Plain-language state of one exhibit, from the Judge's record only. */
export function exhibitState(x: ExhibitView): string {
  if (x.admitted) return 'admitted';
  if (!x.judged) return x.kind === 'patch' ? 'Judge check not recorded' : 'no Judge result yet';
  return 'not admitted';
}

function yesNo(v: boolean): string {
  return v ? 'yes' : 'no';
}

function Collapsible({
  level,
  title,
  meta,
  children,
}: {
  level: 2 | 3;
  title: string;
  meta?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const uid = useId();
  const panelId = `${uid}-panel`;
  const Heading = level === 2 ? 'h2' : 'h3';
  return (
    <div className="disclosure">
      <Heading>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(!open)}
        >
          <span className="disclosure-mark" aria-hidden="true">
            {'\u25B8'}
          </span>
          <span className="disclosure-title">{title}</span>
          {meta ? <span className="disclosure-meta">{meta}</span> : null}
        </button>
      </Heading>
      <div id={panelId} className="panel-body" hidden={!open}>
        {children}
      </div>
    </div>
  );
}

function ExhibitDetail({ exhibit }: { exhibit: ExhibitView }) {
  return (
    <>
      <p className="meta">
        {exhibit.admitted
          ? 'Admitted by the Judge.'
          : !exhibit.judged
            ? exhibit.kind === 'patch'
              ? 'The Judge has not ruled on this patch in the record yet. It has not been rejected.'
              : 'The Judge has not ruled on this exhibit in the record yet. It has not been rejected.'
            : `Not admitted by the Judge. ${exhibit.rejectedBy ? RULE_TEXT[exhibit.rejectedBy] : 'The rule that applied is not recorded.'}`}
      </p>
      {exhibit.proof ? (
        <dl className="proof">
          <div>
            <dt>Passes on the vulnerable code</dt>
            <dd>{yesNo(exhibit.proof.vulnPass)}</dd>
          </div>
          <div>
            <dt>Fails on the known-safe variant</dt>
            <dd>
              {exhibit.proof.safeVariantFail === undefined
                ? 'no safe variant on record'
                : yesNo(exhibit.proof.safeVariantFail)}
            </dd>
          </div>
          {exhibit.proof.family ? (
            <div>
              <dt>Family parameters passing</dt>
              <dd>{`${exhibit.proof.family.passed} of ${exhibit.proof.family.total}`}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}
      {exhibit.runs.length === 0 ? (
        <p className="muted">No Judge runs are recorded for this exhibit.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <caption>{`Run log for ${exhibit.id}`}</caption>
            <thead>
              <tr>
                <th scope="col">Variant</th>
                <th scope="col">Attempt</th>
                <th scope="col">Result</th>
                <th scope="col">Exit code</th>
                <th scope="col">Duration ms</th>
                <th scope="col">Stdout sha256</th>
                <th scope="col">Stderr sha256</th>
              </tr>
            </thead>
            <tbody>
              {exhibit.runs.map((r) => (
                <tr key={`${r.variant}-${r.attempt}`}>
                  <td className="mono">{r.variant}</td>
                  <td>{r.attempt}</td>
                  <td>{r.passed ? 'pass' : 'fail'}</td>
                  <td>{r.exitCode}</td>
                  <td>{r.durationMs}</td>
                  <td className="mono hash">{r.stdoutSha256}</td>
                  <td className="mono hash">{r.stderrSha256}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

const CONNECTION_TEXT = {
  connecting: 'Connecting',
  live: 'Live',
  reconnecting: 'Reconnecting',
  disconnected: 'Disconnected',
  complete: 'Complete, no more updates expected',
} as const;

/**
 * Connection state of the live stream. The status element is always present, so a change is
 * announced politely by screen readers; the text carries the state, color only reinforces it.
 */
export function ConnectionStatus({
  status,
  dropped,
  tooLong,
  onRetry,
}: {
  status: keyof typeof CONNECTION_TEXT;
  dropped: number;
  tooLong: boolean;
  onRetry: () => void;
}) {
  return (
    <div className="connection-row">
      <p className={`connection connection--${status}`} role="status" aria-live="polite">
        <span className="sr-only">Connection: </span>
        {CONNECTION_TEXT[status]}
        {tooLong ? '. This record is too long to show here' : ''}
        {dropped > 0
          ? `. ${dropped} malformed ${dropped === 1 ? 'update was' : 'updates were'} dropped and not shown`
          : ''}
      </p>
      {status === 'disconnected' && !tooLong ? (
        <button type="button" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  );
}

/**
 * Seam for L3-09. Appeal events appear on the docket as their recorded line only; the appeal
 * round's own exhibits and outcome are rendered here once appeals exist. Renders nothing now.
 */
export function AppealDocketDetail(props: {
  entry: DocketEntry;
  exhibits: readonly ExhibitView[];
}) {
  void props;
  return null;
}

function ExhibitDeeper({
  entry,
  exhibits,
}: {
  entry: DocketEntry;
  exhibits: readonly ExhibitView[];
}) {
  const [open, setOpen] = useState(false);
  const uid = useId();
  const id = entry.exhibitId ?? '';
  const exhibit = exhibits.find((x) => x.id === id);
  return (
    <div className="inline-disclosure docket-detail">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${uid}-exhibit`}
        onClick={() => setOpen(!open)}
      >
        {`${open ? 'Hide' : 'Show'} exhibit ${id}`}
      </button>
      <div id={`${uid}-exhibit`} hidden={!open}>
        {entry.detail ? (
          <p>
            <span className="label">Claim as recorded</span>
            <br />
            {entry.detail}
          </p>
        ) : null}
        {exhibit ? (
          <ExhibitDetail exhibit={exhibit} />
        ) : (
          <p className="muted">This exhibit is not in the record yet.</p>
        )}
      </div>
    </div>
  );
}

function DocketDetail({
  entry,
  exhibits,
}: {
  entry: DocketEntry;
  exhibits: readonly ExhibitView[];
}) {
  if (entry.entry === 'appeal') return <AppealDocketDetail entry={entry} exhibits={exhibits} />;
  if (entry.entry === 'counterexample' || entry.entry === 'objection')
    return <ExhibitDeeper entry={entry} exhibits={exhibits} />;
  return null;
}

/** The parts of a case file that has a terminal, in the order the page reads. */
const TERMINAL_SECTIONS: readonly (readonly [string, string])[] = [
  ['panel-brief', 'Summary'],
  ['panel-stages', 'Stages'],
  ['panel-evidence', 'Evidence'],
  ['panel-verify', 'Verify'],
  ['panel-diff', 'Diff'],
  ['panel-arguments', 'Arguments'],
  ['panel-jury', 'Jury'],
  ['panel-cost', 'Cost'],
  ['panel-tape', 'Tape'],
  ['panel-verdict', 'Verdict'],
  ['exhibits', 'Exhibits'],
  ['docket', 'Docket'],
];

/** The parts of a case file with no recorded events: summary, seats, then the disclosures. */
const BRIEF_SECTIONS: readonly (readonly [string, string])[] = [
  ['summary', 'Summary'],
  ['courtroom', 'Courtroom'],
  ['exhibits', 'Exhibits'],
  ['docket', 'Docket'],
];

/**
 * One sticky strip of jump links over a long record. A case file runs to a dozen panels; without
 * this, reaching the verdict means scrolling past everything else.
 */
function JumpNav({ sections }: { sections: readonly (readonly [string, string])[] }) {
  return (
    <nav className="jump" aria-label="Sections of this case file">
      <ol className="jump-list">
        {sections.map(([id, label], i) => (
          <li key={id}>
            <a href={`#${id}`}>
              <span className="jump-n" aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              {label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function CaseFile({
  view,
  slug,
  connection,
  events,
  content,
}: {
  view: CaseView;
  slug?: string;
  connection?: ReactNode;
  /** The recorded events. With them the page shows the trial terminal, not the seat list. */
  events?: readonly TrialEvent[];
  /** Exhibit content (patch diff, witness code) when a source has it. */
  content?: readonly Exhibit[];
}) {
  const lower = (
    <>
      <section id="exhibits" aria-labelledby="exhibits-heading">
        <h2 id="exhibits-heading">{`Exhibits (${view.exhibits.length})`}</h2>
        {view.exhibits.length === 0 ? (
          <p className="muted">No exhibits have been filed.</p>
        ) : (
          view.exhibits.map((x) => (
            <Collapsible key={x.id} level={3} title={x.id} meta={`${x.kind}, ${exhibitState(x)}`}>
              <ExhibitDetail exhibit={x} />
            </Collapsible>
          ))
        )}
      </section>

      <section aria-label="Docket" className="docket-section" id="docket">
        <Collapsible level={2} title="Docket" meta={`${view.docket.length} entries`}>
          <ol className="docket">
            {view.docket.map((d) => (
              <li key={d.seq}>
                <span className="mono muted">{`#${d.seq} ${d.stage} `}</span>
                {d.label}
                <span className="mono muted">{`  ${d.at}`}</span>
                <DocketDetail entry={d} exhibits={view.exhibits} />
              </li>
            ))}
          </ol>
        </Collapsible>
      </section>
    </>
  );

  // With the recorded events the dense terminal is the whole top of the page. Its own title is the
  // h1, and what used to sit above it (headline, summary, review notes) is its Brief panel.
  if (events) {
    const brief: TerminalBriefProps = {
      headline: view.headline,
      summary: view.summary,
      ...(view.status === 'unverified' && view.stampWithheld.length > 0
        ? {
            notVerified: {
              awaitingVerification: view.awaitingVerification,
              reasons: view.stampWithheld,
            },
          }
        : {}),
      ...(view.humanReview
        ? {
            humanReview: {
              reason: REVIEW_REASON[view.humanReview.reason],
              detail: view.humanReview.detail,
              nextSteps: view.humanReview.nextSteps,
            },
          }
        : {}),
      ...(connection ? { connection } : {}),
    };
    return (
      <>
        <JumpNav sections={TERMINAL_SECTIONS} />
        <TerminalWithScrubber events={events} brief={brief} {...(content ? { content } : {})} />
        {lower}
      </>
    );
  }

  return (
    <>
      <JumpNav sections={BRIEF_SECTIONS} />
      <article aria-labelledby="page-heading">
        <p className="label">{`Case file ${slug ?? view.caseId}`}</p>
        <h1 id="page-heading">{view.headline}</h1>
        <Stamp view={view} />
        <StampNote view={view} />
        {connection}

        <section id="summary" aria-labelledby="summary-heading">
          <h2 id="summary-heading">Summary</h2>
          <p className="label">Court summary</p>
          <p>{view.summary}</p>
          {view.status === 'unverified' && view.stampWithheld.length > 0 ? (
            <div className="panel">
              <h3>Why this is not verified</h3>
              {view.awaitingVerification ? (
                <p>
                  The verdict says the fix works, and the Judge has not rejected the patch. But the
                  Judge&apos;s own patch check is not in this record yet, and the VERIFIED stamp
                  rests only on that check, never on the verdict&apos;s claim. The stamp appears
                  once the check is recorded and passes.
                </p>
              ) : null}
              <ul>
                {view.stampWithheld.map((reason, i) => (
                  <li key={i}>{reason}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="meta muted">Cost: [metric]. Time to verdict: [metric].</p>
        </section>

        {view.humanReview ? (
          <section className="panel panel--review" aria-labelledby="review-heading">
            <h2 id="review-heading">Human review needed</h2>
            <p>{REVIEW_REASON[view.humanReview.reason]}</p>
            <p>
              <span className="label">Recorded detail</span>
              <br />
              {view.humanReview.detail}
            </p>
            <p>
              <span className="label">Next steps</span>
            </p>
            <ul>
              {view.humanReview.nextSteps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ul>
          </section>
        ) : null}

        <Courtroom view={view} />

        {lower}
      </article>
    </>
  );
}
