import { Link } from '@tanstack/react-router';
import type { CaseListItem } from './data.js';
import type { CaseStatus, CaseView } from '../model/caseView.js';
import { Stamp, StampNote } from './CaseFile.js';

// ── metrics ──────────────────────────────────────────────────────────────────

interface RepoMetrics {
  total: number;
  verified: number;
  humanReview: number;
  inProgress: number;
  unfixed: number;
  notProven: number;
  closed: number;
  verdictsWritten: number;
  witnessesTotal: number;
  witnessesAdmitted: number;
  patchesTotal: number;
  patchesAccepted: number;
  escalations: number;
}

function computeMetrics(cases: CaseListItem[]): RepoMetrics {
  const m: RepoMetrics = {
    total: cases.length,
    verified: 0,
    humanReview: 0,
    inProgress: 0,
    unfixed: 0,
    notProven: 0,
    closed: 0,
    verdictsWritten: 0,
    witnessesTotal: 0,
    witnessesAdmitted: 0,
    patchesTotal: 0,
    patchesAccepted: 0,
    escalations: 0,
  };
  for (const { view } of cases) {
    switch (view.status) {
      case 'verified':
        m.verified++;
        m.verdictsWritten++;
        break;
      case 'unverified':
        m.verdictsWritten++;
        break;
      case 'human-review':
        m.humanReview++;
        m.escalations++;
        break;
      case 'in-progress':
        m.inProgress++;
        break;
      case 'unfixed':
        m.unfixed++;
        m.verdictsWritten++;
        break;
      case 'not-proven':
        m.notProven++;
        m.verdictsWritten++;
        break;
      case 'closed':
        m.closed++;
        m.verdictsWritten++;
        break;
    }
    for (const ex of view.exhibits) {
      if (ex.kind === 'witness') {
        m.witnessesTotal++;
        if (ex.admitted) m.witnessesAdmitted++;
      } else if (ex.kind === 'patch') {
        m.patchesTotal++;
        if (ex.admitted) m.patchesAccepted++;
      }
    }
  }
  return m;
}

function lastStage(view: CaseView): string {
  const entries = view.docket;
  for (let i = entries.length - 1; i >= 0; i--) {
    const entry = entries[i];
    if (entry?.stage) return entry.stage;
  }
  return 'intake';
}

// ── small presentational pieces ───────────────────────────────────────────────

function DistRow({
  label,
  count,
  tone,
}: {
  label: string;
  count: number;
  tone: 'verified' | 'warn' | 'plain';
}) {
  if (count === 0) return null;
  const mark = tone === 'verified' ? '\u25A0' : tone === 'warn' ? '!' : '\u25A1';
  return (
    <div className={`dash-dist-row dash-dist-row--${tone}`}>
      <span className="dash-dist-mark" aria-hidden="true">
        {mark}
      </span>
      <span>{count}</span>
      <span className="dash-dist-label">{label}</span>
    </div>
  );
}

function Figure({
  value,
  suffix,
  note,
}: {
  value: number | string;
  suffix?: string;
  note: string;
}) {
  return (
    <div className="dash-figure-row">
      <span className="dash-figure">
        {value}
        {suffix ? <small>{suffix}</small> : null}
      </span>
      <span className="dash-note">{note}</span>
    </div>
  );
}

function KvRow({ k, v }: { k: string; v: string }) {
  return (
    <div className="dash-kv">
      <span className="dash-k">{k}</span>
      <span className="dash-v">{v}</span>
    </div>
  );
}

// ── dashboard ─────────────────────────────────────────────────────────────────

export function Dashboard({ cases }: { cases: CaseListItem[] }) {
  const m = computeMetrics(cases);
  const brief = cases[0];

  return (
    <>
      {/* ticker */}
      <div className="dash-ticker" role="group" aria-label="Repository summary">
        <span className="tk">
          cases <b>{m.total}</b>
        </span>
        <span className="tk">
          verified <b>{m.verified}</b>
        </span>
        <span className="tk">
          human review <b>{m.humanReview}</b>
        </span>
        <span className="tk">
          in progress <b>{m.inProgress}</b>
        </span>
        <span className="tk">
          verdicts <b>{m.verdictsWritten}</b>
        </span>
      </div>

      {/* metrics grid */}
      <div className="dash-grid">
        <section className="dash-panel" aria-labelledby="dash-cases-heading">
          <h3 id="dash-cases-heading" className="dash-panel-bar">
            Cases
          </h3>
          <Figure value={m.total} note="all cases opened" />
          <div className="dash-dist">
            <DistRow label="verified" count={m.verified} tone="verified" />
            <DistRow label="human review" count={m.humanReview} tone="warn" />
            <DistRow label="in progress" count={m.inProgress} tone="plain" />
            <DistRow label="not proven" count={m.notProven} tone="plain" />
            <DistRow label="not fixed" count={m.unfixed} tone="plain" />
            <DistRow label="closed" count={m.closed} tone="plain" />
          </div>
        </section>

        <section className="dash-panel" aria-labelledby="dash-verdicts-heading">
          <h3 id="dash-verdicts-heading" className="dash-panel-bar">
            Verdicts
          </h3>
          <Figure value={m.verdictsWritten} note="signed verdicts" />
          <div className="dash-rows">
            <KvRow k="Proven fixed" v={String(m.verified)} />
            <KvRow k="Not proven" v={String(m.notProven)} />
            <KvRow k="Not fixed" v={String(m.unfixed)} />
            <KvRow k="Closed" v={String(m.closed)} />
          </div>
        </section>

        <section className="dash-panel" aria-labelledby="dash-witness-heading">
          <h3 id="dash-witness-heading" className="dash-panel-bar">
            Witness admission
          </h3>
          <Figure
            value={m.witnessesAdmitted}
            suffix={` of ${m.witnessesTotal}`}
            note="admitted by the Judge"
          />
          <div className="dash-rows">
            <KvRow k="Witnesses filed" v={String(m.witnessesTotal)} />
            <KvRow k="Admitted" v={String(m.witnessesAdmitted)} />
          </div>
        </section>

        <section className="dash-panel" aria-labelledby="dash-patches-heading">
          <h3 id="dash-patches-heading" className="dash-panel-bar">
            Patches
          </h3>
          <Figure
            value={m.patchesAccepted}
            suffix={` of ${m.patchesTotal}`}
            note="confirmed by the Judge"
          />
          <div className="dash-rows">
            <KvRow k="Patches filed" v={String(m.patchesTotal)} />
            <KvRow k="Accepted" v={String(m.patchesAccepted)} />
            <KvRow k="Escalation rate" v={`${m.escalations} of ${m.total}`} />
          </div>
        </section>
      </div>

      {/* docket table */}
      <div className="table-wrap">
        <table className="case-table" aria-label="Case files">
          <thead>
            <tr>
              <th scope="col">Case</th>
              <th scope="col">Stage</th>
              <th scope="col">Finding</th>
              <th scope="col">Verdict</th>
            </tr>
          </thead>
          <tbody>
            {cases.map(({ slug, view }) => (
              <tr key={slug}>
                <th scope="row">
                  <Link to="/cases/$caseId" params={{ caseId: slug }} className="mono">
                    {slug}
                  </Link>
                </th>
                <td className="mono">{lastStage(view)}</td>
                <td>{view.headline}</td>
                <td className="case-status">
                  <Stamp view={view} />
                  <StampNote view={view} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* case brief */}
      {brief ? <CaseBrief slug={brief.slug} view={brief.view} /> : null}
    </>
  );
}

function CaseBrief({ slug, view }: { slug: string; view: CaseView }) {
  const witnesses = view.exhibits.filter((e) => e.kind === 'witness');
  const patches = view.exhibits.filter((e) => e.kind === 'patch');
  const counters = view.exhibits.filter((e) => e.kind === 'counterexample');
  return (
    <section className="dash-brief panel" aria-labelledby="dash-brief-heading">
      <h2 id="dash-brief-heading" className="dash-brief-title">
        Case brief
      </h2>
      <p className="label">{slug}</p>
      <p className="dash-brief-headline">{view.headline}</p>
      <p className="muted">{view.summary}</p>
      <div className="dash-brief-facts">
        <KvRow k="Exhibits" v={String(view.exhibits.length)} />
        <KvRow k="Witnesses" v={String(witnesses.length)} />
        <KvRow k="Counterexamples" v={String(counters.length)} />
        <KvRow k="Patches" v={String(patches.length)} />
        <KvRow k="Docket entries" v={String(view.docket.length)} />
      </div>
      <p className="dash-brief-link">
        <Link to="/cases/$caseId" params={{ caseId: slug }}>
          Open full case file
        </Link>
      </p>
    </section>
  );
}
