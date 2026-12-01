import { ApiRoutes } from '@affidavit/contracts';

/** The parsed POST /cases response, as the contract's own schema produces it. */
type CreateCaseResponse = ReturnType<typeof ApiRoutes.createCase.response.parse>;

/** What the run form submits: the repository to analyse and the commit the run is pinned to. */
export interface CreateCaseInput {
  repoUrl: string;
  commit: string;
}

/** A refused or failed POST /cases. `code` is the API's fixed error code, never a message. */
/** The one fetch shape this client needs, so tests can inject a plain function. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export class CreateCaseError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(`The run could not be started (${code}).`);
    this.name = 'CreateCaseError';
  }
}

/**
 * The only repository the API accepts, mirrored here so the form can say so before submitting:
 * `https://github.com/<owner>/<repo>` with an optional `.git`. Same rule as apps/api.
 */
const GITHUB_REPO_URL_RE =
  /^https:\/\/github\.com\/[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}\/[A-Za-z0-9._-]{1,100}(?:\.git)?$/;

const COMMIT_RE = /^[0-9a-f]{40}$/;

export function isAcceptableRepoUrl(raw: string): boolean {
  return raw.length <= 2048 && GITHUB_REPO_URL_RE.test(raw);
}

/** Contracts v1.0 `CommitSha`: 40 lowercase hex characters. */
export function isAcceptableCommit(raw: string): boolean {
  return COMMIT_RE.test(raw);
}

/**
 * Fetches a CSRF token from the API (GET /auth/csrf). Returns null when unavailable, so the dev
 * auth path (no CSRF) is unaffected; in github auth mode the token is sent back on POST /cases.
 */
export async function getCsrfToken(
  baseUrl: string,
  doFetch: FetchLike = fetch,
): Promise<string | null> {
  try {
    const base = new URL(baseUrl);
    const prefix = base.pathname.replace(/\/+$/, '');
    const url = new URL(base.origin);
    url.pathname = `${prefix}/auth/csrf`;
    const res = await doFetch(url.toString(), { credentials: 'same-origin' });
    if (!res.ok) return null;
    const body = (await res.json().catch(() => null)) as { token?: unknown } | null;
    return typeof body?.token === 'string' ? body.token : null;
  } catch {
    return null;
  }
}

/**
 * Starts a case with POST /cases. The URL is built from the configured origin only, so nothing
 * typed into the form can move the request to another host. The session cookie travels on the
 * same-origin request (the Vite dev proxy); the CSRF token is sent when github auth requires it.
 */
export async function createCase(
  baseUrl: string,
  input: CreateCaseInput,
  doFetch: FetchLike = fetch,
  csrfToken?: string,
): Promise<CreateCaseResponse> {
  const base = new URL(baseUrl);
  const prefix = base.pathname.replace(/\/+$/, '');
  const url = new URL(base.origin);
  url.pathname = `${prefix}/cases`;
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    accept: 'application/json',
  };
  if (csrfToken) headers['x-csrf-token'] = csrfToken;
  const res = await doFetch(url.toString(), {
    method: 'POST',
    headers,
    body: JSON.stringify({ repoUrl: input.repoUrl, commit: input.commit }),
    credentials: 'same-origin',
  });
  const body: unknown = await res.json().catch(() => undefined);
  if (!res.ok) {
    const code = (body as { error?: unknown } | undefined)?.error;
    throw new CreateCaseError(res.status, typeof code === 'string' ? code : 'request-failed');
  }
  const parsed = ApiRoutes.createCase.response.safeParse(body);
  if (!parsed.success) throw new CreateCaseError(res.status, 'unexpected-response');
  return parsed.data;
}
