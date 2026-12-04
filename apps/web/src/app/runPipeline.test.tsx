import { ApiRoutes } from '@affidavit/contracts';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkAccessibility } from '../a11y/check.js';
import { CreateCaseError, createCase } from '../model/createCase.js';
import { createFakeTransport } from '../model/fakeTransport.js';
import { RUNS_KEY } from './runs.js';
import { APP_CSS } from './styles.js';
import { renderApp } from './testUtils.js';

vi.mock('../model/createCase.js', async (original) => {
  const real = await original<typeof import('../model/createCase.js')>();
  return { ...real, createCase: vi.fn() };
});

const create = vi.mocked(createCase);
const BASE = 'https://api.example.com';

function liveSource() {
  return {
    mode: 'live' as const,
    transport: createFakeTransport({ events: [] }),
    apiBaseUrl: BASE,
  };
}

const CSRF_TOKEN = 'test-csrf-token';

/** URLs the page fetched. /auth/csrf is answered here and anything else fails: no test touches the network. */
let fetched: string[] = [];

beforeEach(() => {
  create.mockReset();
  window.localStorage.clear();
  fetched = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) => {
      const url = input instanceof Request ? input.url : String(input);
      fetched.push(url);
      if (url === `${BASE}/auth/csrf`)
        return Promise.resolve(Response.json({ token: CSRF_TOKEN }, { status: 200 }));
      return Promise.reject(new Error(`unexpected fetch in test: ${url}`));
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('run a pipeline', () => {
  it('starts a run and opens its live case file', async () => {
    create.mockResolvedValue(
      ApiRoutes.createCase.response.parse({
        schemaVersion: 1,
        caseId: 'case-api-abc123',
        stage: 'intake',
      }),
    );
    const { router, container } = renderApp('/cases', liveSource());
    expect(await screen.findByRole('heading', { name: 'Run a pipeline' })).toBeTruthy();
    expect(checkAccessibility(container, APP_CSS)).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Run pipeline' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/cases/case-api-abc123'));
    expect(create).toHaveBeenCalledWith(
      BASE,
      {
        repoUrl: 'https://github.com/OWASP/NodeGoat',
        commit: 'c5cb68a7084e4ae7dcc60e6a98768720a81841e8',
      },
      expect.any(Function),
      CSRF_TOKEN,
    );
    // The auth gate's check and the token fetch were the only requests, both answered by the stub.
    expect(fetched).toEqual([`${BASE}/auth/csrf`, `${BASE}/auth/csrf`]);
  });

  it('keeps the courtroom on screen and offers the same run as a text case file', async () => {
    create.mockResolvedValue(
      ApiRoutes.createCase.response.parse({
        schemaVersion: 1,
        caseId: 'case-api-abc123',
        stage: 'intake',
      }),
    );
    const { router, container } = renderApp('/', liveSource());
    expect(await screen.findByTitle('Affidavit courtroom')).toBeTruthy();
    // The text record is reachable before any run, and the 3D page does not claim to open it.
    const primary = screen.getByRole('navigation', { name: 'Primary' });
    expect(within(primary).getByRole('link', { name: 'Case files' }).getAttribute('href')).toBe(
      '/cases',
    );
    expect(screen.queryByText(/The case file opens/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Run pipeline' }));
    const link = await screen.findByRole('link', {
      name: 'open the case file for case-api-abc123',
    });
    expect(link.getAttribute('href')).toBe('/cases/case-api-abc123');
    expect(router.state.location.pathname).toBe('/');
    expect(screen.getByTitle('Affidavit courtroom')).toBeTruthy();
    expect(checkAccessibility(container, APP_CSS)).toEqual([]);
  });

  it("shows the API's refusal and stays on the list", async () => {
    create.mockRejectedValue(new CreateCaseError(400, 'bad-request'));
    const { router } = renderApp('/cases', liveSource());
    fireEvent.click(await screen.findByRole('button', { name: 'Run pipeline' }));
    expect((await screen.findByRole('alert')).textContent).toContain('bad-request');
    expect(router.state.location.pathname).toBe('/cases');
  });

  it('refuses a repository that is not GitHub before calling the API', async () => {
    const { container } = renderApp('/cases', liveSource());
    fireEvent.change(await screen.findByLabelText('Repository'), {
      target: { value: 'https://gitlab.com/OWASP/NodeGoat' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Run pipeline' }));
    expect((await screen.findByRole('alert')).textContent).toContain('GitHub repository address');
    expect(create).not.toHaveBeenCalled();
    expect(checkAccessibility(container, APP_CSS)).toEqual([]);
  });

  it('refuses a commit that is not a 40-character hash', async () => {
    renderApp('/cases', liveSource());
    fireEvent.change(await screen.findByLabelText('Commit'), { target: { value: 'main' } });
    fireEvent.click(screen.getByRole('button', { name: 'Run pipeline' }));
    expect((await screen.findByRole('alert')).textContent).toContain('40-character');
    expect(create).not.toHaveBeenCalled();
  });

  it('lists the runs this browser started', async () => {
    window.localStorage.setItem(
      RUNS_KEY,
      JSON.stringify([
        {
          caseId: 'case-api-abc123',
          repoUrl: 'https://github.com/OWASP/NodeGoat',
          startedAt: '2026-11-28T15:00:00.000Z',
        },
      ]),
    );
    renderApp('/cases', liveSource());
    const table = await screen.findByRole('table', { name: 'Recent runs' });
    const link = within(table).getByRole('link', { name: 'case-api-abc123' });
    expect(link.getAttribute('href')).toBe('/cases/case-api-abc123');
    expect(within(table).getByText('2026-11-28 15:00:00 UTC')).toBeTruthy();
  });

  it('offers the way back to the 3D courtroom from the runs list and from a case file', async () => {
    window.localStorage.setItem(
      RUNS_KEY,
      JSON.stringify([
        {
          caseId: 'case-api-abc123',
          repoUrl: 'https://github.com/OWASP/NodeGoat',
          startedAt: '2026-11-28T15:00:00.000Z',
        },
      ]),
    );
    const { router } = renderApp('/cases', liveSource());
    const nav = await screen.findByRole('navigation', { name: 'Primary' });
    expect(within(nav).getByRole('link', { name: 'Courtroom' }).getAttribute('href')).toBe('/');
    const watch = await screen.findByRole('link', {
      name: 'Watch case-api-abc123 in the 3D courtroom',
    });
    expect(watch.getAttribute('href')).toBe('/?case=case-api-abc123');
    fireEvent.click(watch);
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(router.state.location.search).toEqual({ case: 'case-api-abc123' });
    expect(await screen.findByTitle('Affidavit courtroom')).toBeTruthy();
    // The courtroom names the case it is showing and still offers its text record.
    const text = await screen.findByRole('link', {
      name: 'open the case file for case-api-abc123',
    });
    fireEvent.click(text);
    await waitFor(() => expect(router.state.location.pathname).toBe('/cases/case-api-abc123'));
    const back = await screen.findByRole('link', { name: 'Watch this case in the 3D courtroom' });
    expect(back.getAttribute('href')).toBe('/?case=case-api-abc123');
  });

  it('ignores a case id in the address that is not a safe id', async () => {
    renderApp('/?case=..%2F..%2Fetc', liveSource());
    expect(await screen.findByTitle('Affidavit courtroom')).toBeTruthy();
    // The route drops the unsafe value, so the page puts no case on stage and builds no link.
    expect(screen.queryByText(/This run as text/)).toBeNull();
    expect(screen.queryByRole('link', { name: /open the case file/ })).toBeNull();
  });
});
