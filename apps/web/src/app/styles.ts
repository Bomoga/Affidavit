import { toCssVariables } from '../design/tokens.js';
import { TERMINAL_CSS } from '../terminal/terminalCss.js';

// Every color comes from a design token, so the contrast pairs are checkable in tests
// (a11y/check.ts reads this string). Green is reserved for the VERIFIED stamp, links and focus.
const RULES = `
*, *::before, *::after { box-sizing: border-box; }
html { color-scheme: dark; }
body {
  margin: 0;
  background: var(--color-bg);
  color: var(--color-text);
  font-family: var(--font-prose);
  font-size: 1rem;
  line-height: 1.5;
}
a { color: var(--color-accent); text-underline-offset: 0.2em; }
:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px; }
main:focus { outline: none; }
.skip-link {
  position: absolute;
  left: 1rem;
  top: -4rem;
  padding: var(--space-4) var(--space-5);
  background: var(--color-surface);
  color: var(--color-text);
  border: 1px solid var(--color-accent);
}
.skip-link:focus { top: 1rem; }
.site-header, .site-footer, main {
  max-width: 62rem;
  margin: 0 auto;
  padding: var(--space-6);
}
.site-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  border-bottom: 1px solid var(--color-border);
}
.brand, .label, .mono, th, .stamp, .meta {
  font-family: var(--font-mono);
}
.brand { margin: 0; letter-spacing: 0.08em; text-transform: uppercase; color: var(--color-text); }
.label { margin: 0; font-size: 0.75rem; font-weight: 500; letter-spacing: 0.06em; text-transform: uppercase; color: var(--color-muted); }
.muted { color: var(--color-muted); }
h1, h2, h3 { font-family: var(--font-mono); }
h1 { font-size: 1.75rem; line-height: 2.25rem; font-weight: 500; letter-spacing: -0.01em; margin: var(--space-2) 0 var(--space-6); }
h2 { font-size: 1.25rem; line-height: 1.5rem; font-weight: 500; margin: var(--space-8) 0 var(--space-5); }
h3 { font-size: 1rem; margin: 0; }
.stamp {
  display: inline-block;
  margin: 0 0 var(--space-6);
  padding: var(--space-2) var(--space-5);
  border: var(--stamp-border-width) solid var(--color-muted);
  color: var(--color-muted);
  font-weight: 700;
  letter-spacing: 0.14em;
  font-size: 0.875rem;
  animation: stamp-in var(--dur-stamp) var(--ease-in);
}
.stamp-note { margin: calc(-1 * var(--space-4)) 0 var(--space-6); font-family: var(--font-mono); font-size: 0.8125rem; color: var(--color-text); }
.proof { display: grid; grid-template-columns: max-content auto; gap: var(--space-2) var(--space-6); margin: var(--space-4) 0; font-size: 0.875rem; }
.proof > div { display: contents; }
.proof dt { color: var(--color-muted); font-family: var(--font-mono); }
.proof dd { margin: 0; color: var(--color-text); }
.docket-section { margin-top: var(--space-8); }
.courtroom-now { margin: 0 0 var(--space-5); }
.seats { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: var(--space-4); }
.seat {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  letter-spacing: 0.04em;
  padding: var(--space-2) var(--space-5);
  background: var(--color-surface);
  color: var(--color-muted);
  border: 1px dashed var(--color-border);
}
.seat--active { color: var(--color-text); border: 1px solid var(--color-text); font-weight: 700; animation: seat-in var(--dur-base) var(--ease-out); }
@keyframes seat-in {
  from { opacity: 0.4; }
  to { opacity: 1; }
}
.stamp--verified { border-color: var(--color-accent); color: var(--color-accent); }
.stamp--warn { border-color: var(--color-warn); color: var(--color-warn); }
@keyframes stamp-in {
  from { opacity: 0; transform: scale(1.12); }
  to { opacity: 1; transform: none; }
}
.panel {
  background: var(--color-surface);
  color: var(--color-text);
  border: 1px solid var(--color-border);
  padding: var(--space-6);
  margin: var(--space-6) 0;
}
.panel--review { border-color: var(--color-warn); }
.panel--review h2 { margin-top: 0; color: var(--color-warn); }
.panel ul, .panel p { margin: var(--space-4) 0; }
.case-table { border-bottom: 1px solid var(--color-border); }
.case-table th[scope="row"] { font-weight: 400; overflow-wrap: anywhere; }
.case-table .case-status { width: 1%; white-space: nowrap; }
.case-table .stamp { margin: 0; padding: 0 var(--space-3); font-size: 0.8125rem; animation: none; }
.case-table .stamp-note { margin: var(--space-2) 0 0; white-space: normal; min-width: 16rem; }
.disclosure { background: var(--color-surface); color: var(--color-text); border: 1px solid var(--color-border); margin: var(--space-4) 0; }
.disclosure > h2, .disclosure > h3 { margin: 0; }
.disclosure button {
  all: unset;
  display: block;
  width: 100%;
  box-sizing: border-box;
  padding: var(--space-5) var(--space-6);
  cursor: pointer;
  color: var(--color-text);
  font-family: var(--font-mono);
  font-size: 0.875rem;
}
.disclosure button:focus-visible { outline: 2px solid var(--color-focus); outline-offset: -2px; }
.disclosure button:hover { text-decoration: underline; }
.disclosure .panel-body { padding: 0 var(--space-6) var(--space-6); }
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}
.hash { overflow-wrap: anywhere; }
table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
caption { text-align: left; padding: var(--space-4) 0; color: var(--color-muted); }
th, td { text-align: left; vertical-align: top; padding: var(--space-3) var(--space-4); border-top: 1px dotted var(--color-border); }
th { color: var(--color-muted); font-weight: 500; }
thead th { font-size: 0.75rem; letter-spacing: 0.06em; text-transform: uppercase; border-top: 0; border-bottom: 1px solid var(--color-border); }
.table-wrap { overflow-x: auto; }
.docket { list-style: none; margin: 0; padding: 0; }
.docket li { padding: var(--space-3) 0; border-top: 1px dotted var(--color-border); animation: docket-in var(--dur-base) var(--ease-out); }
@keyframes docket-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
.docket-detail { margin: var(--space-2) 0 var(--space-2) var(--space-6); }
.inline-disclosure > button {
  all: unset;
  cursor: pointer;
  color: var(--color-accent);
  font-family: var(--font-mono);
  font-size: 0.875rem;
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
.inline-disclosure > button:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px; }
.connection { margin: 0 0 var(--space-6); font-family: var(--font-mono); font-size: 0.875rem; color: var(--color-text); }
.connection--live { color: var(--color-accent); }
.connection--reconnecting, .connection--disconnected { color: var(--color-warn); }
.connection-row { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--space-5); margin: 0 0 var(--space-6); }
.connection-row .connection { margin: 0; }
.connection-row button {
  background: var(--color-bg);
  color: var(--color-text);
  border: 1px solid var(--color-border);
  padding: var(--space-1) var(--space-4);
  font-family: var(--font-mono);
  font-size: 0.875rem;
  cursor: pointer;
  transition: border-color var(--dur-instant) var(--ease-out);
}
.connection-row button:hover { border-color: var(--color-text); }
.site-footer { color: var(--color-muted); font-size: 0.875rem; border-top: 1px solid var(--color-border); margin-top: var(--space-9); }

/* ── dashboard ─────────────────────────────────────────────────────────────── */
.dash-ticker {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-6);
  padding: var(--space-5) var(--space-6);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-left: 3px solid var(--color-accent);
  margin: var(--space-6) 0;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--color-muted);
}
.dash-ticker .tk { white-space: nowrap; }
.dash-ticker b { color: var(--color-text); font-weight: 700; }

.dash-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--space-5);
  margin: 0 0 var(--space-6);
}
@media (max-width: 54rem) {
  .dash-grid { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 30rem) {
  .dash-grid { grid-template-columns: 1fr; }
}

.dash-panel {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  padding: var(--space-5) var(--space-6);
}
.dash-panel-bar {
  font-size: 0.75rem;
  font-weight: 500;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-muted);
  margin: 0 0 var(--space-4);
}

.dash-figure-row { margin-bottom: var(--space-3); }
.dash-figure {
  font-family: var(--font-mono);
  font-size: 2rem;
  font-weight: 500;
  line-height: 2.25rem;
  color: var(--color-text);
}
.dash-figure small { font-size: 0.875rem; color: var(--color-muted); font-weight: 400; }
.dash-note { display: block; font-size: 0.8125rem; color: var(--color-muted); }

.dash-dist { margin-top: var(--space-4); }
.dash-dist-row {
  display: flex;
  align-items: baseline;
  gap: var(--space-3);
  padding: var(--space-1) 0;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--color-text);
}
.dash-dist-mark { width: 0.75rem; text-align: center; font-weight: 700; }
.dash-dist-row--verified .dash-dist-mark { color: var(--color-accent); }
.dash-dist-row--warn .dash-dist-mark { color: var(--color-warn); }
.dash-dist-row--plain .dash-dist-mark { color: var(--color-muted); }
.dash-dist-label { color: var(--color-muted); }

.dash-rows { margin-top: var(--space-4); }
.dash-kv {
  display: flex;
  justify-content: space-between;
  padding: var(--space-2) 0;
  font-size: 0.8125rem;
  border-top: 1px dotted var(--color-border);
}
.dash-kv:first-child { border-top: 0; }
.dash-k { color: var(--color-muted); font-family: var(--font-mono); }
.dash-v { color: var(--color-text); font-family: var(--font-mono); }

.dash-brief { margin-top: var(--space-6); }
.dash-brief-title { margin: 0 0 var(--space-2); }
.dash-brief-headline { font-family: var(--font-mono); font-size: 1rem; margin: var(--space-3) 0; }
.dash-brief-facts { margin-top: var(--space-5); }
.dash-brief-link { margin-top: var(--space-5); }
`;

export const APP_CSS = `${toCssVariables()}\n${RULES}\n${TERMINAL_CSS}`;
