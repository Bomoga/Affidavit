import { Link } from '@tanstack/react-router';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { ConnectionStatus } from './CaseFile.js';
import { RunPipeline } from './RunPipeline.js';
import { useSourceConfig, useTrialStream } from './source.js';
import { courtroomStages } from '../model/courtroomStages.js';
import type { BackoffPolicy, StreamTransport } from '../model/liveStream.js';

// The 3D courtroom is the app's home page. It is a standalone page in /public so it can load its
// own three.js build and run its own scene loop outside the React bundle. This route frames it
// inside the app: the app header stays for navigation, and the iframe isolates the courtroom's
// scripts and full-bleed styles from the rest of the app.
//
// The courtroom does not carry a sample case. Instead the RunPipeline form starts a real run on
// the API; when it starts, the case's live event stream drives the 3D scene: each stage-entered
// event from the API advances the courtroom to that stage, so the user watches the trial unfold
// in real time. The case file page (/cases/:id) stays available for the detailed terminal view.
export function CourtroomPage() {
  const source = useSourceConfig();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [activeCaseId, setActiveCaseId] = useState<string | null>(null);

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

  // When a case is created, tell the courtroom to show the intake stage with the case label.
  function handleCreated(caseId: string) {
    setActiveCaseId(caseId);
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'affidavit-courtroom', action: 'stage', stage: 'intake', caseId },
      '*',
    );
  }

  return (
    <div className="courtroom-route">
      <h1 id="page-heading">Courtroom</h1>
      <p className="courtroom-note">
        Prefer plain text? <Link to="/cases">All case files</Link> keep the full written record of
        every run, with no 3D.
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
        <>
          {activeCaseId ? (
            // The 3D scene is the show; the case file is the same run as a written record.
            <p className="courtroom-note courtroom-text-option">
              This run as text:{' '}
              <Link to="/cases/$caseId" params={{ caseId: activeCaseId }}>
                open the case file for <span className="mono">{activeCaseId}</span>
              </Link>
            </p>
          ) : null}
          <RunPipeline apiBaseUrl={source.apiBaseUrl} onCreated={handleCreated} />
          {activeCaseId ? (
            <LiveStage
              caseId={activeCaseId}
              transport={source.transport}
              backoff={source.backoff}
              maxEvents={source.maxEvents}
              iframeRef={iframeRef}
            />
          ) : null}
        </>
      ) : source.mode === 'config-error' ? (
        <p role="alert">
          This build is set to use the live API, but its address is missing or is not allowed. Case
          files are not shown until this is fixed.
        </p>
      ) : null}
    </div>
  );
}

/**
 * Streams the active case's events and forwards each stage the record reaches to the courtroom
 * iframe, so the 3D scene advances through the real trial stages as they happen. Also renders the
 * connection status so the user can see whether the stream is live or needs a retry.
 */
function LiveStage({
  caseId,
  transport,
  backoff,
  maxEvents,
  iframeRef,
}: {
  caseId: string;
  transport: StreamTransport;
  backoff?: BackoffPolicy;
  maxEvents?: number;
  iframeRef: RefObject<HTMLIFrameElement | null>;
}) {
  const { snapshot, retry } = useTrialStream(caseId, transport, backoff, maxEvents);
  const forwardedIndexRef = useRef(0);
  const lastCaseIdRef = useRef(caseId);
  if (lastCaseIdRef.current !== caseId) {
    lastCaseIdRef.current = caseId;
    forwardedIndexRef.current = 0;
  }

  // Forward each stage the record reaches to the courtroom iframe one at a time
  // with a delay, so the 3D scene advances through each trial stage visibly. When
  // the fake trial completes instantly, all events arrive in one batch; without
  // pacing, the courtroom would jump straight to the verdict. The stages come from
  // courtroomStages, not only stage-entered events, so the verdict, a dismissal
  // and an escalation each reach their closing scene.
  useEffect(() => {
    const stageEvents = courtroomStages(snapshot.events);
    if (stageEvents.length === 0) return;

    const start = forwardedIndexRef.current;
    if (start >= stageEvents.length) return;

    const STAGE_DELAY_MS = 800;
    let cancelled = false;

    const forward = (i: number) => {
      if (cancelled || i >= stageEvents.length) return;
      const stage = stageEvents[i];
      if (!stage) return;
      iframeRef.current?.contentWindow?.postMessage(
        { type: 'affidavit-courtroom', action: 'stage', stage },
        '*',
      );
      forwardedIndexRef.current = i + 1;
      if (i + 1 < stageEvents.length) {
        setTimeout(() => forward(i + 1), STAGE_DELAY_MS);
      }
    };

    const timer = setTimeout(() => forward(start), 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [snapshot.events, iframeRef]);

  const status = snapshot.status;
  if (status === 'not-found' || status === 'unauthenticated') return null;

  return (
    <ConnectionStatus
      status={status}
      dropped={snapshot.invalidCount}
      tooLong={snapshot.tooLong}
      onRetry={retry}
    />
  );
}
