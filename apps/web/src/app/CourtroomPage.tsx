import { Link } from '@tanstack/react-router';
import { useEffect } from 'react';

// The 3D courtroom prototype (L3-13) is a standalone page in /public so it can load its own
// three.js build and run its own scene loop outside the React bundle. This route frames it
// inside the app: the case list links here, the app header stays for navigation, and the
// iframe isolates the prototype's scripts and full-bleed styles from the rest of the app.
export function CourtroomPage() {
  useEffect(() => {
    document.title = 'Courtroom prototype - Affidavit';
  }, []);
  return (
    <div className="courtroom-route">
      <h1 id="page-heading">Courtroom prototype</h1>
      <p className="courtroom-note">
        A 3D prototype of the trial. Sample case, not wired to the API.{' '}
        <Link to="/">Back to all case files</Link>
      </p>
      <div className="courtroom-stage">
        <iframe
          src="/courtroom.html"
          title="Affidavit courtroom prototype"
          className="courtroom-frame"
          allow="fullscreen; autoplay"
        />
      </div>
    </div>
  );
}
