import { useEffect, useState } from 'react';
import { apiCredentials, apiUrl } from '../model/apiUrl.js';
import type { SourceConfig } from './source.js';

/** The window name of the sign-in popup; the app closes itself after sign-in only under it. */
export const AUTH_POPUP_NAME = 'github-auth';

/**
 * The auth gate checks whether the API accepts the current request. In github auth mode the API
 * returns 401 without a session cookie; in dev mode every request is the fixed dev tenant, so
 * the check endpoint either returns 200 or 404 (the route is registered only in github mode).
 * The gate runs once on mount and never blocks fake or config-error sources.
 */
export type AuthGateStatus = 'checking' | 'ok' | 'unauthenticated';

export function useAuthGate(source: SourceConfig): AuthGateStatus {
  const [status, setStatus] = useState<AuthGateStatus>('checking');

  useEffect(() => {
    if (source.mode !== 'live' || !source.apiBaseUrl) {
      setStatus('ok');
      return;
    }
    let cancelled = false;
    setStatus('checking');
    fetch(apiUrl(source.apiBaseUrl, '/auth/csrf'), {
      credentials: apiCredentials(source.apiBaseUrl),
    })
      .then((res) => {
        if (!cancelled) setStatus(res.status === 401 ? 'unauthenticated' : 'ok');
      })
      .catch(() => {
        // A network error is not an auth failure; the SSE stream reports connection problems.
        if (!cancelled) setStatus('ok');
      });
    return () => {
      cancelled = true;
    };
  }, [source]);

  return status;
}
