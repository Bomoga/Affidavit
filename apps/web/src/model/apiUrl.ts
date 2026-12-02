/**
 * Joins an API path onto the configured base URL. A trailing slash on the base (for example
 * `VITE_AFFIDAVIT_API_URL=https://api.example.com/`) is dropped, so the result never has a double
 * slash such as `//auth/csrf`. The path is set on a parsed URL built from the base's origin, so the
 * host can only ever be the configured one.
 */
export function apiUrl(baseUrl: string, path: string): URL {
  const base = new URL(baseUrl);
  const prefix = base.pathname.replace(/\/+$/, '');
  const url = new URL(base.origin);
  url.pathname = `${prefix}${path.startsWith('/') ? path : `/${path}`}`;
  return url;
}

/**
 * The fetch `credentials` mode for calls to the API. When the API is on the page's own origin
 * (the preview's Vite /api proxy), 'same-origin' sends the session cookie. When it is on another
 * origin (local GitHub sign-in: web on 127.0.0.1:5173, API on 127.0.0.1:3000), the cookie is only
 * sent with 'include'; the API's CORS allows credentials for its configured web origins only.
 */
export function apiCredentials(
  baseUrl: string,
  pageOrigin: string | undefined = typeof window === 'undefined'
    ? undefined
    : window.location.origin,
): RequestCredentials {
  if (!pageOrigin) return 'same-origin';
  try {
    return new URL(baseUrl, pageOrigin).origin === pageOrigin ? 'same-origin' : 'include';
  } catch {
    return 'same-origin';
  }
}
