import { Link } from '@tanstack/react-router';
import { useId, useEffect, useRef, useState } from 'react';
import { apiUrl } from '../model/apiUrl.js';
import { AUTH_POPUP_NAME } from './authGate.js';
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
  const popupRef = useRef<Window | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  // Stop the popup-closed fallback poll if the page goes away first.
  useEffect(() => () => clearInterval(timerRef.current), []);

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
        // The popup closes itself after posting; close it from here too in case it could not.
        clearInterval(timerRef.current);
        try {
          popupRef.current?.close();
        } catch {
          // Already closed or not ours to close.
        }
        popupRef.current = null;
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
      apiUrl(apiBaseUrl, '/auth/github/login'),
      AUTH_POPUP_NAME,
      'width=600,height=700',
    );
    if (!popup) {
      setSigningIn(false);
      return;
    }
    popupRef.current = popup;
    clearInterval(timerRef.current);
    // Fallback: if the user closes the popup manually, reload to check if the session
    // cookie was already set (the OAuth flow may have completed before they closed it).
    const timer = setInterval(() => {
      if (popup.closed) {
        clearInterval(timer);
        popupRef.current = null;
        setSigningIn(false);
        window.location.reload();
      }
    }, 1000);
    timerRef.current = timer;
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
        <Link to="/cases">Back to case files</Link>
      </p>
    </>
  );
}
