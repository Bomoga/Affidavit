import { Link } from '@tanstack/react-router';
import { useId, useEffect, useState } from 'react';
import { useSourceConfig } from './source.js';

/**
 * The sign-in page. In github auth mode the API rejects unauthenticated requests with 401 and the
 * router redirects here. The button opens the API's GitHub OAuth flow in a popup window (GitHub
 * blocks iframe embedding with X-Frame-Options, so a same-tab navigation leaves the preview
 * iframe without the session cookie). When the popup completes the OAuth flow and lands on the
 * app, the Layout sends a postMessage back to this window, which reloads to pick up the shared
 * session cookie. We also poll popup.closed as a fallback.
 */
export function LoginPage() {
  const source = useSourceConfig();
  const uid = useId();
  const apiBaseUrl = source.mode === 'live' ? source.apiBaseUrl : undefined;
  const [signingIn, setSigningIn] = useState(false);

  // Listen for a postMessage from the popup (sent by the Layout when it loads inside the popup
  // after the OAuth redirect). This is the primary completion signal — popup.location access is
  // blocked in sandboxed preview iframes, so we can't poll the popup's URL directly.
  useEffect(() => {
    if (!signingIn) return;
    const handler = (event: MessageEvent) => {
      const data: unknown = event.data;
      if (
        event.origin === window.location.origin &&
        typeof data === 'object' &&
        data !== null &&
        (data as { type?: unknown }).type === 'affidavit-auth-success'
      ) {
        window.location.reload();
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [signingIn]);

  function handleSignIn() {
    if (!apiBaseUrl) return;
    setSigningIn(true);
    const popup = window.open(
      `${apiBaseUrl}/auth/github/login`,
      'github-auth',
      'width=600,height=700',
    );
    if (!popup) {
      setSigningIn(false);
      return;
    }
    // Fallback: if the user closes the popup manually, reload to check if the session
    // cookie was already set (the OAuth flow may have completed before they closed it).
    const timer = setInterval(() => {
      if (popup.closed) {
        clearInterval(timer);
        setSigningIn(false);
        window.location.reload();
      }
    }, 1000);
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
