import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  Outlet,
  RouterProvider,
  useNavigate,
  useRouterState,
  type RouterHistory,
} from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { CaseListPage, CasePage, LoginPage, NotFoundPage } from './pages.js';
import { CourtroomPage } from './CourtroomPage.js';
import { SAFE_CASE_ID } from '../model/liveStream.js';
import { SourceProvider, useSourceConfig, type SourceConfig } from './source.js';
import { apiCredentials, apiUrl } from '../model/apiUrl.js';
import { AUTH_POPUP_NAME, useAuthGate } from './authGate.js';
import { APP_CSS } from './styles.js';

function ConfigErrorPage() {
  useEffect(() => {
    document.title = 'Live API URL is missing or not allowed - Affidavit';
  }, []);
  return (
    <>
      <h1 id="page-heading">Live API URL is missing or not allowed</h1>
      <p role="alert">
        This build is set to use the live API, but its address is missing or is not allowed. Set
        VITE_AFFIDAVIT_API_URL to an https address, or to a localhost address for development, with
        no login details, query or double slash in the path. Case files are not shown until this is
        fixed.
      </p>
    </>
  );
}

function Layout() {
  const source = useSourceConfig();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const mainRef = useRef<HTMLElement>(null);
  const previous = useRef(pathname);
  const gate = useAuthGate(source);
  const apiBaseUrl = source.mode === 'live' ? source.apiBaseUrl : undefined;
  const [signOutFailed, setSignOutFailed] = useState(false);

  // After a client-side navigation, move focus to the content so keyboard and screen reader
  // users land on the new page instead of the link they activated.
  // Comparing with the previous path (not a first-run flag) keeps this correct when StrictMode
  // runs the effect twice on mount.
  useEffect(() => {
    if (previous.current !== pathname) {
      previous.current = pathname;
      mainRef.current?.focus();
    }
  }, [pathname]);

  // If this page loaded inside a popup (the OAuth sign-in flow opens a popup that redirects
  // back here after GitHub authorization), notify the opener window so it can reload and
  // pick up the session cookie. popup.location access is blocked in sandboxed iframes, so
  // the LoginPage listens for this postMessage instead of polling the popup's URL. The popup
  // then closes itself, so no second app window is left open. It closes only when it is the
  // sign-in popup (by window name), never a tab some other page opened.
  useEffect(() => {
    const opener = window.opener as Window | null;
    if (opener && !opener.closed) {
      try {
        opener.postMessage({ type: 'affidavit-auth-success' }, window.location.origin);
      } catch {
        // Opener might be restricted; the popup-closed fallback in LoginPage handles it.
      }
      if (window.name === AUTH_POPUP_NAME) window.close();
    }
  }, []);

  // When already authenticated, /login would re-render the LoginPage and trap the user in a
  // sign-in loop. Redirect to the case list instead.
  useEffect(() => {
    if (gate === 'ok' && pathname === '/login') {
      void navigate({ to: '/cases' });
    }
  }, [gate, pathname, navigate]);

  async function handleSignOut() {
    if (!apiBaseUrl) return;
    setSignOutFailed(false);
    try {
      const csrfRes = await fetch(apiUrl(apiBaseUrl, '/auth/csrf'), {
        credentials: apiCredentials(apiBaseUrl),
      });
      if (!csrfRes.ok) throw new Error('csrf token request failed');
      const body = (await csrfRes.json()) as { token?: unknown };
      if (typeof body.token !== 'string') throw new Error('csrf token missing');
      const res = await fetch(apiUrl(apiBaseUrl, '/auth/logout'), {
        method: 'POST',
        credentials: apiCredentials(apiBaseUrl),
        headers: { 'x-csrf-token': body.token },
      });
      if (!res.ok) throw new Error('logout failed');
    } catch {
      // The server did not end the session, so do not reload as if signed out.
      setSignOutFailed(true);
      return;
    }
    window.location.reload();
  }

  return (
    <>
      <style>{APP_CSS}</style>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="header-inner">
          <p className="brand">Affidavit</p>
          <nav aria-label="Primary">
            <Link to="/" activeOptions={{ exact: true }}>
              Courtroom
            </Link>
            <Link to="/cases">Case files</Link>
            {gate === 'ok' ? (
              <button type="button" onClick={() => void handleSignOut()} className="nav-button">
                Sign out
              </button>
            ) : (
              <Link to="/login">Sign in</Link>
            )}
          </nav>
        </div>
      </header>
      <main id="main" tabIndex={-1} ref={mainRef}>
        {signOutFailed ? (
          <p role="alert">Sign out failed. You are still signed in. Try again.</p>
        ) : null}
        {source.mode === 'config-error' ? (
          <ConfigErrorPage />
        ) : gate === 'unauthenticated' ? (
          <LoginPage />
        ) : gate === 'checking' ? (
          <p role="status">Checking sign-in.</p>
        ) : gate === 'ok' && pathname === '/login' ? (
          <p role="status">Redirecting…</p>
        ) : (
          <Outlet />
        )}
      </main>
      <footer className="site-footer">
        <p>Case content is untrusted data and is shown as plain text only.</p>
      </footer>
    </>
  );
}

const rootRoute = createRootRoute({ component: Layout, notFoundComponent: NotFoundPage });
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: CourtroomPage,
  // ?case=<id> asks the courtroom to replay that case. The id goes into a URL path later, so
  // anything outside the safe set is dropped here.
  validateSearch: (search: Record<string, unknown>): { case?: string } => {
    const id = search['case'];
    return typeof id === 'string' && SAFE_CASE_ID.test(id) ? { case: id } : {};
  },
});
const caseListRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/cases',
  component: CaseListPage,
});
const caseRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/cases/$caseId',
  component: CasePage,
});
const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  component: LoginPage,
});
const routeTree = rootRoute.addChildren([indexRoute, caseListRoute, caseRoute, loginRoute]);

export function createAppRouter(history?: RouterHistory) {
  return createRouter({ routeTree, ...(history ? { history } : {}) });
}

export function createAppQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}

export function App({
  router,
  client,
  source = { mode: 'fake' },
}: {
  router: ReturnType<typeof createAppRouter>;
  client: QueryClient;
  source?: SourceConfig;
}) {
  return (
    <QueryClientProvider client={client}>
      <SourceProvider value={source}>
        <RouterProvider router={router} />
      </SourceProvider>
    </QueryClientProvider>
  );
}
