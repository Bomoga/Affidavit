import { Link } from '@tanstack/react-router';
import { useEffect } from 'react';

// The API base, when the build is pointed at the live API. In the fixture-backed build this is
// unset, and sign in is honestly unavailable rather than silently broken.
const API_URL = import.meta.env.VITE_AFFIDAVIT_API_URL;

/**
 * Sign-in page. Affidavit authenticates only through GitHub (apps/api/src/auth.ts), so the page
 * is one button that hands off to the API's /auth/github/login route. No password is ever held
 * on this site.
 */
export function LoginPage() {
  useEffect(() => {
    document.title = 'Sign in - Affidavit';
  }, []);
  const href = API_URL ? `${API_URL.replace(/\/+$/, '')}/auth/github/login` : undefined;

  return (
    <>
      <h1 id="page-heading">Sign in</h1>
      <p className="muted">
        Affidavit signs you in through GitHub. Only a provisioned tenant can open a case file.
      </p>
      <div className="login-card panel">
        <p className="label">Authentication</p>
        {href ? (
          <a className="login-button" href={href}>
            <span aria-hidden="true">{'>'}</span>
            Sign in with GitHub
          </a>
        ) : (
          <p role="status" className="muted">
            The live API is not configured in this build, so sign in is not available here. Set the
            API address to enable it.
          </p>
        )}
        <p className="muted login-note">
          Sign in sends you to GitHub and back. No password is stored on this site.
        </p>
      </div>
      <p>
        <Link to="/">Back to case files</Link>
      </p>
    </>
  );
}
