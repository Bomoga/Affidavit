import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  NonRetryableStreamError,
  SessionEndedError,
  type StreamTransport,
} from '../model/liveStream.js';
import type { SourceConfig } from './source.js';
import { renderApp } from './testUtils.js';

const BASE_WITH_SLASH = 'http://localhost:3000/';

const idleTransport: StreamTransport = {
  open: () => new Promise(() => undefined),
};

const live = (transport: StreamTransport = idleTransport): SourceConfig => ({
  mode: 'live',
  transport,
  apiBaseUrl: BASE_WITH_SLASH,
  backoff: { baseMs: 1, capMs: 1, maxAttempts: 2 },
});

type Handler = (url: string, init?: RequestInit) => Response;

function stubFetch(handler: Handler) {
  const urls: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : String(input);
      urls.push(url);
      return Promise.resolve(handler(url, init));
    }),
  );
  return urls;
}

let reload: ReturnType<typeof vi.fn>;
const realLocation = window.location;

beforeEach(() => {
  reload = vi.fn();
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { ...realLocation, origin: realLocation.origin, reload },
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Object.defineProperty(window, 'location', { configurable: true, value: realLocation });
  Object.defineProperty(window, 'opener', { configurable: true, value: null });
  window.name = '';
});

describe('API URLs with a trailing slash on the base', () => {
  it('the auth gate calls /auth/csrf without a double slash and shows sign-in on 401', async () => {
    const urls = stubFetch(() => new Response('{"error":"unauthenticated"}', { status: 401 }));
    renderApp('/', live());
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Sign in'),
    );
    expect(urls).toEqual(['http://localhost:3000/auth/csrf']);
  });

  it('the sign-in popup opens /auth/github/login without a double slash', async () => {
    stubFetch(() => new Response('{}', { status: 401 }));
    const popup = { closed: false, close: vi.fn() };
    const open = vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window);
    renderApp('/', live());
    fireEvent.click(await screen.findByRole('button', { name: 'Sign in with GitHub' }));
    expect(String(open.mock.calls[0]?.[0])).toBe('http://localhost:3000/auth/github/login');
  });
});

describe('sign out', () => {
  it('does not reload as if signed out when logout fails, and says so', async () => {
    const urls = stubFetch((url) =>
      url.endsWith('/auth/logout')
        ? new Response('{"error":"csrf-failed"}', { status: 403 })
        : Response.json({ token: 'tok' }),
    );
    renderApp('/', live());
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Sign out failed');
    expect(reload).not.toHaveBeenCalled();
    expect(urls).toContain('http://localhost:3000/auth/logout');
  });

  it('reloads after a successful logout', async () => {
    stubFetch((url) =>
      url.endsWith('/auth/logout')
        ? new Response(null, { status: 204 })
        : Response.json({ token: 'tok' }),
    );
    renderApp('/', live());
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('sign-in popup completion', () => {
  it('the popup posts success to its opener and then closes itself', async () => {
    const opener = { closed: false, postMessage: vi.fn() };
    Object.defineProperty(window, 'opener', { configurable: true, value: opener });
    window.name = 'github-auth';
    const close = vi.spyOn(window, 'close').mockImplementation(() => undefined);
    renderApp('/');
    await waitFor(() =>
      expect(opener.postMessage).toHaveBeenCalledWith(
        { type: 'affidavit-auth-success' },
        realLocation.origin,
      ),
    );
    expect(close).toHaveBeenCalled();
  });

  it('a window that is not the sign-in popup does not close itself', async () => {
    const opener = { closed: false, postMessage: vi.fn() };
    Object.defineProperty(window, 'opener', { configurable: true, value: opener });
    const close = vi.spyOn(window, 'close').mockImplementation(() => undefined);
    renderApp('/');
    await waitFor(() => expect(opener.postMessage).toHaveBeenCalled());
    expect(close).not.toHaveBeenCalled();
  });

  it('the login page closes the popup when it hears success, then reloads', async () => {
    stubFetch(() => new Response('{}', { status: 401 }));
    const popup = { closed: false, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window);
    renderApp('/', live());
    fireEvent.click(await screen.findByRole('button', { name: 'Sign in with GitHub' }));
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { type: 'affidavit-auth-success' },
        origin: realLocation.origin,
      }),
    );
    expect(popup.close).toHaveBeenCalled();
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

describe('live case page when the session is gone', () => {
  it.each([
    ['a 401 on connect', () => Promise.reject(new NonRetryableStreamError(401))],
    ['session-ended mid-stream', () => Promise.reject(new SessionEndedError())],
  ])('asks the user to sign in after %s, not a not-found page', async (_label, open) => {
    stubFetch(() => Response.json({ token: 'tok' }));
    renderApp('/cases/case-nodegoat-sqli-001', live({ open }));
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Sign in'),
    );
    expect(screen.queryByText('Case file not found')).toBeNull();
  });

  it('still shows not found for a 404', async () => {
    stubFetch(() => Response.json({ token: 'tok' }));
    renderApp(
      '/cases/case-nodegoat-sqli-001',
      live({ open: () => Promise.reject(new NonRetryableStreamError(404)) }),
    );
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Case file not found'),
    );
  });
});

describe('credentials for the auth gate and sign out', () => {
  const sourceAt = (apiBaseUrl: string): SourceConfig => ({
    mode: 'live',
    transport: idleTransport,
    apiBaseUrl,
  });

  async function signOutCredentials(apiBaseUrl: string) {
    const seen: (RequestCredentials | undefined)[] = [];
    stubFetch((url, init) => {
      seen.push(init?.credentials);
      return url.endsWith('/auth/logout')
        ? new Response(null, { status: 204 })
        : Response.json({ token: 'tok' });
    });
    renderApp('/', sourceAt(apiBaseUrl));
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    return seen;
  }

  it("sends 'include' when the API is on another origin (gate, csrf, logout)", async () => {
    const seen = await signOutCredentials('http://127.0.0.1:3999');
    expect(seen).toHaveLength(3);
    expect(new Set(seen)).toEqual(new Set(['include']));
  });

  it("sends 'same-origin' when the API is on the page's origin", async () => {
    const seen = await signOutCredentials(`${realLocation.origin}/api`);
    expect(seen).toHaveLength(3);
    expect(new Set(seen)).toEqual(new Set(['same-origin']));
  });
});
