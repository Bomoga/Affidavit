import { Link } from '@tanstack/react-router';
import { useEffect } from 'react';

// The 3D courtroom is the app's home page. It is a standalone page in /public so it can load its
// own three.js build and run its own scene loop outside the React bundle. This route frames it
// inside the app: the app header stays for navigation, and the iframe isolates the courtroom's
// scripts and full-bleed styles from the rest of the app.
export function CourtroomPage() {
  useEffect(() => {
    document.title = 'Courtroom - Affidavit';
  }, []);
  return (
    <div className="courtroom-route">
      <h1 id="page-heading">Courtroom</h1>
      <p className="courtroom-note">
        <Link to="/cases">All case files</Link>
      </p>
      <div className="courtroom-stage">
        <iframe
          src="/courtroom.html"
          title="Affidavit courtroom"
          className="courtroom-frame"
          allow="fullscreen; autoplay"
        />
      </div>
    </div>
  );
}
