import { Link } from '@tanstack/react-router';
import { useId } from 'react';
import { useSourceConfig } from './source.js';

/**
 * The sign-in page. In github auth mode the API rejects unauthenticated requests with 401 and the
 * router redirects here. The button opens the API's GitHub OAuth flow, which redirects to GitHub
 * and back to the API callback; the API sets a session cookie and redirects here.
 */
export function LoginPage() {
  const source = useSourceConfig();
  const uid = useId();
  const apiBaseUrl = source.mode === 'live' ? source.apiBaseUrl : undefined;

  return (
    <>
      <h1 id="page-heading">Sign in</h1>
      <section className="panel login-panel" aria-labelledby={`${uid}-heading`}>
        <h2 id={`${uid}-heading`}>Affidavit</h2>
        <p className="muted">
          Sign in with GitHub to open case files, run pipelines, and watch the trial unfold live.
        </p>
        {apiBaseUrl ? (
          <a className="run-submit login-button" href={`${apiBaseUrl}/auth/github/login`}>
            Sign in with GitHub
          </a>
        ) : (
          <p role="alert">This build has no API address, so sign-in is not available here.</p>
        )}
        <p className="run-note">
          A session cookie is set on sign-in. It expires after 8 hours or 1 hour idle.
        </p>
      </section>
      <p>
        <Link to="/">Back to case files</Link>
      </p>
    </>
  );
}
