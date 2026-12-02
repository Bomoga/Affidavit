import { Link } from '@tanstack/react-router';
import { useEffect, useRef } from 'react';
import { RunPipeline } from './RunPipeline.js';
import { useSourceConfig } from './source.js';

// The 3D courtroom is the app's home page. It is a standalone page in /public so it can load its
// own three.js build and run its own scene loop outside the React bundle. This route frames it
// inside the app: the app header stays for navigation, and the iframe isolates the courtroom's
// scripts and full-bleed styles from the rest of the app.
//
// The courtroom does not carry a sample case. Instead the RunPipeline form starts a real run on
// the API; when it starts, the case file page opens and streams the trial live. The iframe is
// told to enter the courtroom so the user sees the scene while they start a run.
export function CourtroomPage() {
  const source = useSourceConfig();
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    document.title = 'Courtroom - Affidavit';
  }, []);

  // When the source is live, tell the courtroom to enter its idle scene (no sample case).
  useEffect(() => {
    if (source.mode !== 'live') return;
    const iframe = iframeRef.current;
    if (!iframe) return;
    const send = () =>
      iframe.contentWindow?.postMessage({ type: 'affidavit-courtroom', action: 'enter' }, '*');
    if (iframe.contentWindow) send();
    else iframe.addEventListener('load', send, { once: true });
  }, [source.mode]);

  return (
    <div className="courtroom-route">
      <h1 id="page-heading">Courtroom</h1>
      <p className="courtroom-note">
        <Link to="/cases">All case files</Link>
      </p>
      <div className="courtroom-stage">
        <iframe
          ref={iframeRef}
          src="/courtroom.html"
          title="Affidavit courtroom"
          className="courtroom-frame"
          allow="fullscreen; autoplay"
        />
      </div>
      {source.mode === 'live' && source.apiBaseUrl ? (
        <RunPipeline apiBaseUrl={source.apiBaseUrl} />
      ) : source.mode === 'config-error' ? (
        <p role="alert">
          This build is set to use the live API, but its address is missing or is not allowed. Case
          files are not shown until this is fixed.
        </p>
      ) : null}
    </div>
  );
}
