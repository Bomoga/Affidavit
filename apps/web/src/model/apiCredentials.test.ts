import { describe, expect, it } from 'vitest';
import { apiCredentials } from './apiUrl.js';
import { createSseTransport } from './sseTransport.js';

describe('apiCredentials', () => {
  it("is 'same-origin' when the API is on the page's origin (the preview's /api proxy)", () => {
    expect(apiCredentials('http://127.0.0.1:5173/api', 'http://127.0.0.1:5173')).toBe(
      'same-origin',
    );
    expect(apiCredentials('https://app.example.com/', 'https://app.example.com')).toBe(
      'same-origin',
    );
  });

  it("is 'include' when the API is on another origin (local GitHub sign-in)", () => {
    expect(apiCredentials('http://127.0.0.1:3000', 'http://127.0.0.1:5173')).toBe('include');
    expect(apiCredentials('https://api.example.com', 'https://app.example.com')).toBe('include');
    expect(apiCredentials('http://localhost:5173', 'http://127.0.0.1:5173')).toBe('include');
  });

  it('defaults to the current page origin', () => {
    expect(apiCredentials(`${window.location.origin}/api`)).toBe('same-origin');
    expect(apiCredentials('https://api.example.com')).toBe('include');
  });
});

describe('SSE transport credentials', () => {
  async function credentialsFor(baseUrl: string) {
    let init: RequestInit | undefined;
    const t = createSseTransport({
      baseUrl,
      fetch: (_i, i) => {
        init = i;
        return Promise.resolve(new Response('', { status: 500 }));
      },
    });
    await t.open('c', undefined, new AbortController().signal).catch(() => undefined);
    return init?.credentials;
  }

  it("sends 'same-origin' for a same-origin API and 'include' for a cross-origin one", async () => {
    expect(await credentialsFor(`${window.location.origin}/api`)).toBe('same-origin');
    expect(await credentialsFor('https://api.example.com')).toBe('include');
  });
});
