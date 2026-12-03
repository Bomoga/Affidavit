import { Link, useNavigate } from '@tanstack/react-router';
import { useId, useState, type FormEvent } from 'react';
import {
  CreateCaseError,
  createCase,
  getCsrfToken,
  isAcceptableCommit,
  isAcceptableRepoUrl,
} from '../model/createCase.js';
import { addRun, readRuns, type RunRecord } from './runs.js';

/** The pinned NodeGoat commit the recorded case file was built from. */
const DEFAULT_REPO = 'https://github.com/OWASP/NodeGoat';
const DEFAULT_COMMIT = 'c5cb68a7084e4ae7dcc60e6a98768720a81841e8';

type Create = typeof createCase;

/** ISO timestamp as a stable UTC label; no locale-dependent formatting. */
function startedLabel(iso: string): string {
  const t = iso.slice(0, 19).replace('T', ' ');
  return `${t} UTC`;
}

/**
 * Starts a case with the API and opens its case file, which streams the run live. Recent runs are
 * kept in this browser because the API has no case list yet.
 */
export function RunPipeline({
  apiBaseUrl,
  create = createCase,
  store,
  onCreated,
}: {
  apiBaseUrl?: string;
  create?: Create;
  store?: Pick<Storage, 'getItem' | 'setItem'>;
  /** When provided, the case id is passed here instead of navigating to the case file. */
  onCreated?: (caseId: string) => void;
}) {
  const navigate = useNavigate();
  const uid = useId();
  const repoId = `${uid}-repo`;
  const commitId = `${uid}-commit`;
  const [repoUrl, setRepoUrl] = useState(DEFAULT_REPO);
  const [commit, setCommit] = useState(DEFAULT_COMMIT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [runs, setRuns] = useState<RunRecord[]>(() => readRuns(store));

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy) return;
    const repo = repoUrl.trim();
    const sha = commit.trim();
    if (!apiBaseUrl) {
      setError('This build has no API address, so a run cannot be started here.');
      return;
    }
    if (!isAcceptableRepoUrl(repo)) {
      setError('Enter a GitHub repository address like https://github.com/owner/repo.');
      return;
    }
    if (!isAcceptableCommit(sha)) {
      setError('Enter the 40-character lowercase commit hash to pin the run to.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const token = await getCsrfToken(apiBaseUrl);
      const created = await create(
        apiBaseUrl,
        { repoUrl: repo, commit: sha },
        fetch,
        token ?? undefined,
      );
      setRuns(
        addRun(
          { caseId: created.caseId, repoUrl: repo, startedAt: new Date().toISOString() },
          store,
        ),
      );
      if (onCreated) onCreated(created.caseId);
      else await navigate({ to: '/cases/$caseId', params: { caseId: created.caseId } });
    } catch (err) {
      setError(err instanceof CreateCaseError ? err.message : 'The run could not be started.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section className="panel run-panel" aria-labelledby={`${uid}-heading`}>
        <h2 id={`${uid}-heading`}>Run a pipeline</h2>
        <p className="muted">
          Starts a case on the API and the worker: intake, map, arraign, defense, prosecution,
          remedy, verify and verdict.{' '}
          {onCreated
            ? 'The courtroom plays each stage as it happens, and the case file keeps the same run as a text record.'
            : 'The case file opens and streams each stage as it happens.'}
        </p>
        <form className="run-form" onSubmit={(e) => void onSubmit(e)} noValidate>
          <div className="run-field">
            <label htmlFor={repoId}>Repository</label>
            <input
              id={repoId}
              name="repoUrl"
              type="url"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              spellCheck={false}
              autoComplete="off"
              aria-describedby={`${repoId}-hint`}
            />
            <p id={`${repoId}-hint`} className="run-hint">
              A GitHub repository address, for example https://github.com/OWASP/NodeGoat
            </p>
          </div>
          <div className="run-field">
            <label htmlFor={commitId}>Commit</label>
            <input
              id={commitId}
              name="commit"
              value={commit}
              onChange={(e) => setCommit(e.target.value)}
              spellCheck={false}
              autoComplete="off"
              aria-describedby={`${commitId}-hint`}
            />
            <p id={`${commitId}-hint`} className="run-hint">
              The 40-character lowercase hash the run is pinned to.
            </p>
          </div>
          <button type="submit" className="run-submit" disabled={busy}>
            {busy ? 'Starting the run...' : 'Run pipeline'}
          </button>
        </form>
        {error ? (
          <p role="alert" className="run-error">
            {error}
          </p>
        ) : null}
        <p className="run-note">
          Stage work is scripted until the real discovery, Judge and model ports are wired, so this
          runs the pipeline end to end with fake stages.
        </p>
      </section>

      {runs.length > 0 ? (
        <section aria-labelledby={`${uid}-runs`}>
          <h2 id={`${uid}-runs`}>Recent runs</h2>
          <div className="table-wrap">
            <table className="case-table" aria-label="Recent runs">
              <thead>
                <tr>
                  <th scope="col">Case</th>
                  <th scope="col">Repository</th>
                  <th scope="col">Started</th>
                  <th scope="col">Watch</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.caseId}>
                    <th scope="row">
                      <Link to="/cases/$caseId" params={{ caseId: run.caseId }} className="mono">
                        {run.caseId}
                      </Link>
                    </th>
                    <td className="mono run-repo">{run.repoUrl}</td>
                    <td className="mono">{startedLabel(run.startedAt)}</td>
                    <td>
                      <Link
                        to="/"
                        search={{ case: run.caseId }}
                        aria-label={`Watch ${run.caseId} in the 3D courtroom`}
                      >
                        3D courtroom
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </>
  );
}
