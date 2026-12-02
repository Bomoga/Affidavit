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

beforeEach(() => {
  create.mockReset();
  window.localStorage.clear();
});

afterEach(cleanup);

describe('run a pipeline', () => {
  it('starts a run and opens its live case file', async () => {
    create.mockResolvedValue(
      ApiRoutes.createCase.response.parse({
        schemaVersion: 1,
        caseId: 'case-api-abc123',
        stage: 'intake',
      }),
    );
    const { router, container } = renderApp('/', liveSource());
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
      undefined,
    );
  });

  it("shows the API's refusal and stays on the list", async () => {
    create.mockRejectedValue(new CreateCaseError(400, 'bad-request'));
    const { router } = renderApp('/', liveSource());
    fireEvent.click(await screen.findByRole('button', { name: 'Run pipeline' }));
    expect((await screen.findByRole('alert')).textContent).toContain('bad-request');
    expect(router.state.location.pathname).toBe('/');
  });

  it('refuses a repository that is not GitHub before calling the API', async () => {
    const { container } = renderApp('/', liveSource());
    fireEvent.change(await screen.findByLabelText('Repository'), {
      target: { value: 'https://gitlab.com/OWASP/NodeGoat' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Run pipeline' }));
    expect((await screen.findByRole('alert')).textContent).toContain('GitHub repository address');
    expect(create).not.toHaveBeenCalled();
    expect(checkAccessibility(container, APP_CSS)).toEqual([]);
  });

  it('refuses a commit that is not a 40-character hash', async () => {
    renderApp('/', liveSource());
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
    renderApp('/', liveSource());
    const table = await screen.findByRole('table', { name: 'Recent runs' });
    const link = within(table).getByRole('link', { name: 'case-api-abc123' });
    expect(link.getAttribute('href')).toBe('/cases/case-api-abc123');
    expect(within(table).getByText('2026-11-28 15:00:00 UTC')).toBeTruthy();
  });
});
