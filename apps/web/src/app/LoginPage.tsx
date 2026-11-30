import { Link } from '@tanstack/react-router';
import { useId, useState } from 'react';
import { useSourceConfig } from './source.js';

/**
 * The sign-in page. In github auth mode the API rejects unauthenticated requests with 401 and the
 * router redirects here. The button opens the API's GitHub OAuth flow in a popup window (GitHub
 * blocks iframe embedding with X-Frame-Options, so a same-tab navigation leaves the preview
 * iframe without the session cookie). When the popup returns to the app origin the cookie is
 * shared and the page reloads to pick it up.
 */
export function LoginPage() {
  const source = useSourceConfig();
  const uid = useId();
  const apiBaseUrl = source.mode === 'live' ? source.apiBaseUrl : undefined;
  const [signingIn, setSigningIn] = useState(false);

  function handleSignIn() {
    if (!apiBaseUrl) return;
    setSigningIn(true);
    const popup = window.open(`${apiBaseUrl}/auth/github/login`, 'github-auth', 'width=600,height=700');
    if (!popup) {
      setSigningIn(false);
      return;
    }
    const timer = setInterval(() => {
      if (popup.closed) {
        clearInterval(timer);
        setSigningIn(false);
        window.location.reload();
        return;
      }
      try {
        // The popup starts on our origin at /api/auth/github/login, then redirects to
        // GitHub (cross-origin, throws), then comes back to our origin at / or /auth/...
        // Only treat it as done when it's back on our origin AND past the login URL.
        if (
          popup.location.origin === window.location.origin &&
          !popup.location.pathname.startsWith('/api/auth/github/login')
        ) {
          clearInterval(timer);
          popup.close();
          window.location.reload();
        }
      } catch {
        // Cross-origin — popup is still on GitHub, keep polling.
      }
    }, 500);
  }

  return (
    <>
      <h1 id="page-heading">Sign in</h1>
      <section className="panel login-panel" aria-labelledby={`${uid}-heading`}>
        <h2 id={`${uid}-heading`}>Affidavit</h2>
        <p className="muted">
          Sign in with GitHub to open case files, run pipelines, and watch the trial unfold live.
        </p>
        {apiBaseUrl ? (
          <button
            type="button"
            className="run-submit login-button"
            onClick={handleSignIn}
            disabled={signingIn}
          >
            {signingIn ? 'Signing in...' : 'Sign in with GitHub'}
          </button>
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
