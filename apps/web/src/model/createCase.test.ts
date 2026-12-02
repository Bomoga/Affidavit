import { describe, expect, it, vi } from 'vitest';
import {
  CreateCaseError,
  createCase,
  isAcceptableCommit,
  isAcceptableRepoUrl,
  type FetchLike,
} from './createCase.js';

const INPUT = {
  repoUrl: 'https://github.com/OWASP/NodeGoat',
  commit: 'c5cb68a7084e4ae7dcc60e6a98768720a81841e8',
};

function respond(body: unknown, status = 200) {
  return vi.fn<FetchLike>(() =>
    Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      }),
    ),
  );
}

describe('repository and commit validation', () => {
  it('accepts a GitHub repository address with an optional .git', () => {
    expect(isAcceptableRepoUrl('https://github.com/OWASP/NodeGoat')).toBe(true);
    expect(isAcceptableRepoUrl('https://github.com/OWASP/NodeGoat.git')).toBe(true);
  });

  it('refuses any other host, path or form', () => {
    for (const url of [
      'http://github.com/OWASP/NodeGoat',
      'https://gitlab.com/OWASP/NodeGoat',
      'https://github.com/OWASP/NodeGoat/tree/main',
      'https://github.com/OWASP/NodeGoat?x=1',
      'https://user@github.com/OWASP/NodeGoat',
      'not a url',
    ])
      expect(isAcceptableRepoUrl(url)).toBe(false);
  });

  it('accepts only a 40-character lowercase commit hash', () => {
    expect(isAcceptableCommit(INPUT.commit)).toBe(true);
    expect(isAcceptableCommit('C5CB68A7084E4AE7DCC60E6A98768720A81841E8')).toBe(false);
    expect(isAcceptableCommit('c5cb68a')).toBe(false);
  });
});

describe('createCase', () => {
  it('posts the run to the API and returns the new case id', async () => {
    const doFetch = respond({ schemaVersion: 1, caseId: 'case-api-abc123', stage: 'intake' });
    const created = await createCase('https://api.example.com', INPUT, doFetch);
    expect(created).toEqual({ schemaVersion: 1, caseId: 'case-api-abc123', stage: 'intake' });
    const [url, init] = doFetch.mock.calls[0]!;
    expect(url).toBe('https://api.example.com/cases');
    // The API is on another origin than the page, so the session cookie needs 'include'.
    expect(init).toMatchObject({
      method: 'POST',
      credentials: 'include',
      body: JSON.stringify(INPUT),
    });
  });

  it('uses same-origin credentials when the API shares the page origin', async () => {
    const doFetch = respond({ schemaVersion: 1, caseId: 'case-api-abc123', stage: 'intake' });
    await createCase(`${window.location.origin}/api`, INPUT, doFetch);
    expect(doFetch.mock.calls[0]![1]).toMatchObject({ credentials: 'same-origin' });
  });

  it('keeps a path prefix on the API base URL', async () => {
    const doFetch = respond({ schemaVersion: 1, caseId: 'case-api-abc123', stage: 'intake' });
    await createCase('https://api.example.com/v1', INPUT, doFetch);
    expect(doFetch.mock.calls[0]![0]).toBe('https://api.example.com/v1/cases');
  });

  it("reports the API's fixed error code", async () => {
    await expect(
      createCase('https://api.example.com', INPUT, respond({ error: 'bad-request' }, 400)),
    ).rejects.toMatchObject({ name: 'CreateCaseError', status: 400, code: 'bad-request' });
  });

  it('treats a body that does not match the contract as a failed run', async () => {
    const err = await createCase(
      'https://api.example.com',
      INPUT,
      respond({ schemaVersion: 1, caseId: 'not a case id' }),
    ).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(CreateCaseError);
    expect((err as CreateCaseError).code).toBe('unexpected-response');
  });
});
