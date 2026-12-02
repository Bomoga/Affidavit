import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CSRF_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  githubConfig,
  makeApp,
  signIn,
} from './test-helpers.js';

describe('CSRF secret cookie SameSite', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('is SameSite=Strict outside the preview', async () => {
    const { app } = await makeApp(githubConfig());
    const s = await signIn(app, 41);
    // Without a CSRF secret cookie the endpoint mints one.
    const res = await app.inject({
      method: 'GET',
      url: '/auth/csrf',
      cookies: { [SESSION_COOKIE_NAME]: s.cookies[SESSION_COOKIE_NAME]! },
    });
    const csrfCookie = res.cookies.find((c) => c.name === CSRF_COOKIE_NAME)!;
    expect(csrfCookie.sameSite).toBe('Strict');
    await app.close();
  });

  it('is SameSite=None and Secure in preview mode, so cross-site iframe POSTs pass CSRF', async () => {
    vi.stubEnv('BASE44_PREVIEW_MODE', '1');
    const { app } = await makeApp(githubConfig());
    const login = await app.inject({ method: 'GET', url: '/auth/github/login' });
    const state = new URL(String(login.headers.location)).searchParams.get('state') ?? '';
    const stateCookie = login.cookies.find((c) => c.name === 'affidavit_oauth_state')!.value;
    const cb = await app.inject({
      method: 'GET',
      url: `/auth/github/callback?code=code-42&state=${state}`,
      cookies: { affidavit_oauth_state: stateCookie },
    });
    expect(cb.statusCode).toBe(204);
    const session = cb.cookies.find((c) => c.name === 'affidavit_session')!.value;
    const csrfRes = await app.inject({
      method: 'GET',
      url: '/auth/csrf',
      cookies: { affidavit_session: session },
    });
    const csrfCookie = csrfRes.cookies.find((c) => c.name === 'affidavit_csrf')!;
    expect(csrfCookie.sameSite).toBe('None');
    expect(csrfCookie.secure).toBe(true);
    const { token } = csrfRes.json<{ token: string }>();
    const logout = await app.inject({
      method: 'POST',
      url: '/auth/logout',
      headers: { 'x-csrf-token': token, origin: 'http://localhost:5173' },
      cookies: { affidavit_session: session, affidavit_csrf: csrfCookie.value },
    });
    expect(logout.statusCode).toBe(204);
    await app.close();
  });
});

describe('OAuth exchange logging', () => {
  it('writes nothing to stderr when the GitHub exchange fails or succeeds', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const { app } = await makeApp(githubConfig());
      // A code the fake GitHub rejects: the token response has no access_token.
      const login = await app.inject({ method: 'GET', url: '/auth/github/login' });
      const state = new URL(String(login.headers.location)).searchParams.get('state') ?? '';
      const stateCookie = login.cookies.find((c) => c.name === 'affidavit_oauth_state')!.value;
      const bad = await app.inject({
        method: 'GET',
        url: `/auth/github/callback?code=not-a-code&state=${state}`,
        cookies: { affidavit_oauth_state: stateCookie },
      });
      expect(bad.statusCode).toBe(502);
      await signIn(app, 43);
      expect(spy).not.toHaveBeenCalled();
      await app.close();
    } finally {
      spy.mockRestore();
    }
  });
});
