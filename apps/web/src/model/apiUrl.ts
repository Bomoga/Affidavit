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
