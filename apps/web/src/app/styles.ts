import { toCssVariables } from '../design/tokens.js';
import { TERMINAL_CSS } from '../terminal/terminalCss.js';

// Every color comes from a design token, so the contrast pairs are checkable in tests
// (a11y/check.ts reads this string). Green is reserved for the VERIFIED stamp, links and focus.
const RULES = `
*, *::before, *::after { box-sizing: border-box; }
html { color-scheme: dark; scroll-behavior: smooth; }
body {
  margin: 0;
  background: var(--color-bg);
  color: var(--color-text);
  font-family: var(--font-prose);
  font-size: 1rem;
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
}
a { color: var(--color-accent); text-underline-offset: 0.2em; }
:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px; }
main:focus { outline: none; }
.skip-link {
  position: absolute;
  left: 1rem;
  top: -4rem;
  z-index: 40;
  padding: var(--space-4) var(--space-5);
  background: var(--color-surface);
  color: var(--color-text);
  border: 1px solid var(--color-accent);
  transition: top var(--dur-fast) var(--ease-out);
}
.skip-link:focus { top: 0.5rem; }
.site-header {
  position: sticky;
  top: 0;
  z-index: 30;
  background: var(--color-bg);
  border-bottom: 1px solid var(--color-border);
}
.header-inner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-6);
  height: 3.5rem;
  max-width: 72rem;
  margin: 0 auto;
  padding: 0 var(--space-6);
}
.site-footer, main {
  max-width: 72rem;
  margin: 0 auto;
  padding: 0 var(--space-6) var(--space-6);
}
.brand, .label, .mono, th, .stamp, .meta {
  font-family: var(--font-mono);
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: var(--space-3);
  margin: 0;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--color-text);
}
/* The block caret is the app's one ambient motion: a terminal cursor at rest. */
.brand::after {
  content: "";
  display: inline-block;
  width: 0.45rem;
  height: 1rem;
  background: var(--color-accent);
  animation: caret-breathe 1.8s var(--ease-out) infinite;
}
@keyframes caret-breathe {
  0%, 40% { opacity: 1; }
  60%, 100% { opacity: 0.2; }
}
.site-header nav { display: flex; align-items: center; gap: var(--space-5); }
.site-header nav a {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  letter-spacing: 0.06em;
  color: var(--color-muted);
  text-decoration: none;
  padding: var(--space-1) 0;
  border-bottom: 1px solid transparent;
  transition: color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out);
}
.site-header nav a:hover { color: var(--color-text); border-bottom-color: var(--color-muted); }
.site-header nav a[data-status="active"] { color: var(--color-text); border-bottom-color: var(--color-accent); }
.site-header nav .nav-button {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  letter-spacing: 0.06em;
  color: var(--color-muted);
  background: none;
  border: none;
  border-bottom: 1px solid transparent;
  padding: var(--space-1) 0;
  cursor: pointer;
  transition: color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out);
}
.site-header nav .nav-button:hover { color: var(--color-text); border-bottom-color: var(--color-muted); }
.crumbs { padding-top: var(--space-5); margin: 0 0 var(--space-4); }
.crumbs ol { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--space-3); list-style: none; margin: 0; padding: 0; font-family: var(--font-mono); font-size: 0.75rem; }
.crumbs li { color: var(--color-muted); }
.crumbs li + li::before { content: "/"; margin-right: var(--space-3); color: var(--color-muted); }
.crumbs a { color: var(--color-muted); text-decoration: none; border-bottom: 1px solid transparent; transition: color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out); }
.crumbs a:hover { color: var(--color-text); border-bottom-color: var(--color-text); }
.crumbs li[aria-current] { color: var(--color-text); }

/* In-page navigation: one sticky strip of jump links over the whole case file. */
.jump {
  position: sticky;
  top: calc(3.5rem + 1px);
  z-index: 20;
  margin: 0 0 var(--space-5);
  background: var(--color-bg);
  border-bottom: 1px solid var(--color-border);
}
.jump-list { display: flex; gap: 0; margin: 0; padding: 0; list-style: none; overflow-x: auto; scrollbar-width: none; }
.jump-list::-webkit-scrollbar { display: none; }
.jump-list li { flex: 0 0 auto; }
.jump a {
  display: inline-flex;
  align-items: baseline;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-4);
  font-family: var(--font-mono);
  font-size: 0.75rem;
  letter-spacing: 0.04em;
  white-space: nowrap;
  color: var(--color-muted);
  text-decoration: none;
  border-bottom: 2px solid transparent;
  transition: color var(--dur-fast) var(--ease-out), background var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out);
}
.jump a:hover { color: var(--color-text); background: var(--color-surface); border-bottom-color: var(--color-muted); }
.jump-n { color: var(--color-muted); font-size: 0.6875rem; }
.jump a:hover .jump-n { color: var(--color-muted); }
[id] { scroll-margin-top: calc(3.5rem + 3.25rem); }

.label { margin: 0; font-size: 0.75rem; font-weight: 500; letter-spacing: 0.06em; text-transform: uppercase; color: var(--color-muted); }
.muted { color: var(--color-muted); }
h1, h2, h3 { font-family: var(--font-mono); }
h1 { font-size: 1.75rem; line-height: 2.25rem; font-weight: 500; letter-spacing: -0.01em; margin: var(--space-6) 0 var(--space-5); }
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
/* Break an id at its hyphens on a narrow screen, so the status column stays in view. */
.case-table th[scope="row"] { font-weight: 400; overflow-wrap: break-word; }
.case-table .case-status { width: 1%; white-space: nowrap; }
.case-table .stamp { margin: 0; padding: 0 var(--space-3); font-size: 0.8125rem; animation: none; }
.case-table .stamp-note { margin: var(--space-2) 0 0; white-space: normal; min-width: 16rem; }
.case-table tbody tr { transition: background var(--dur-fast) var(--ease-out); animation: docket-in var(--dur-base) var(--ease-out) backwards; }
.case-table tbody tr:nth-child(2) { animation-delay: 60ms; }
.case-table tbody tr:nth-child(n + 3) { animation-delay: 120ms; }
.case-table tbody tr:hover { background: var(--color-surface); }
.case-table tbody th { border-left: 2px solid transparent; transition: border-color var(--dur-fast) var(--ease-out); }
.case-table tbody tr:hover th { border-left-color: var(--color-accent); }
.case-table a { text-decoration: none; border-bottom: 1px solid var(--color-border); transition: border-color var(--dur-fast) var(--ease-out), color var(--dur-fast) var(--ease-out); }
.case-table a:hover { border-bottom-color: var(--color-accent); }
.disclosure {
  background: var(--color-surface);
  color: var(--color-text);
  border: 1px solid var(--color-border);
  margin: var(--space-4) 0;
  transition: border-color var(--dur-fast) var(--ease-out);
}
.disclosure:hover { border-color: var(--color-muted); }
.disclosure > h2, .disclosure > h3 { margin: 0; }
.disclosure button {
  all: unset;
  display: flex;
  align-items: baseline;
  gap: var(--space-3);
  width: 100%;
  box-sizing: border-box;
  padding: var(--space-5) var(--space-6);
  cursor: pointer;
  color: var(--color-text);
  font-family: var(--font-mono);
  font-size: 0.875rem;
}
.disclosure button:focus-visible { outline: 2px solid var(--color-focus); outline-offset: -2px; }
.disclosure button:hover { color: var(--color-text); background: var(--color-raised); }
.disclosure-mark { display: inline-block; color: var(--color-muted); transition: transform var(--dur-fast) var(--ease-out); }
.disclosure button[aria-expanded="true"] .disclosure-mark { transform: rotate(90deg); }
.disclosure-title { flex: 1 1 auto; }
.disclosure-meta { color: var(--color-muted); }
.disclosure .panel-body { padding: 0 var(--space-6) var(--space-6); animation: body-in var(--dur-base) var(--ease-out); }
@keyframes body-in {
  from { opacity: 0; transform: translateY(-0.25rem); }
  to { opacity: 1; transform: none; }
}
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
.docket li { padding: var(--space-3) 0; border-top: 1px dotted var(--color-border); animation: docket-in var(--dur-base) var(--ease-out) backwards; }
.docket li:nth-child(1) { animation-delay: 0ms; }
.docket li:nth-child(2) { animation-delay: 30ms; }
.docket li:nth-child(3) { animation-delay: 60ms; }
.docket li:nth-child(4) { animation-delay: 90ms; }
.docket li:nth-child(5) { animation-delay: 120ms; }
.docket li:nth-child(6) { animation-delay: 150ms; }
.docket li:nth-child(n + 7) { animation-delay: 180ms; }
@keyframes docket-in {
  from { opacity: 0; transform: translateY(0.25rem); }
  to { opacity: 1; transform: none; }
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
.connection--live::before {
  content: "";
  display: inline-block;
  width: 0.5rem;
  height: 0.5rem;
  margin-right: var(--space-3);
  background: var(--color-accent);
  animation: live-pulse 2s var(--ease-out) infinite;
}
@keyframes live-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}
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
  transition: border-color var(--dur-instant) var(--ease-out), background var(--dur-instant) var(--ease-out);
}
.connection-row button:hover { border-color: var(--color-text); background: var(--color-raised); }
.site-footer { color: var(--color-muted); font-size: 0.875rem; border-top: 1px solid var(--color-border); margin-top: var(--space-9); padding-top: var(--space-5); }
.site-footer p { margin: 0; }

/* ── Split layout: courtroom sidebar + case content (mockup 3) ── */
/* Case pane is first in the DOM so its h1 precedes the sidebar's h2 (no heading skip). */
.split-layout {
  display: grid;
  grid-template-columns: 280px 1fr;
  grid-template-areas: "sidebar content";
  min-height: calc(100vh - 3.5rem);
}
.courtroom-pane {
  grid-area: sidebar;
  position: sticky;
  top: 3.5rem;
  height: calc(100vh - 3.5rem);
  border-right: 1px solid var(--color-border);
  display: flex;
  flex-direction: column;
  padding: var(--space-6) var(--space-5);
  overflow-y: auto;
  animation: sidebar-in var(--dur-slow) var(--ease-out);
}
@keyframes sidebar-in {
  from { opacity: 0; transform: translateY(0.5rem); }
  to { opacity: 1; transform: none; }
}

.case-pane { grid-area: content; padding: var(--space-6) var(--space-7) var(--space-9); min-width: 0; animation: case-in var(--dur-slow) var(--ease-out) backwards; }
.case-pane .term { margin-inline: 0; }
@keyframes case-in {
  from { opacity: 0; transform: translateX(1rem); }
  to { opacity: 1; transform: none; }
}

/* Case at a glance, above the progress bar in the sidebar */
.case-side { display: flex; flex-direction: column; gap: var(--space-6); margin-bottom: var(--space-6); }
.case-side .label { margin: 0 0 var(--space-3); font-size: 0.625rem; letter-spacing: 0.1em; }
.case-side-id { margin: 0; font-family: var(--font-mono); font-size: 0.8125rem; overflow-wrap: anywhere; }
.case-side-stages { list-style: none; margin: 0; padding: 0; }
.case-side-stages li { display: flex; align-items: baseline; gap: var(--space-3); padding: var(--space-2) 0; font-family: var(--font-mono); font-size: 0.75rem; color: var(--color-muted); }
.case-side-stages .mark { flex: none; width: 1.75rem; font-size: 0.625rem; letter-spacing: 0.06em; text-transform: uppercase; }
.case-side-stages li[data-state="done"] { color: var(--color-text); }
.case-side-stages li[data-state="active"] { color: var(--color-term-amber); font-weight: 700; }
.case-side-facts { margin: 0; display: grid; grid-template-columns: 1fr auto; gap: var(--space-2) var(--space-4); font-family: var(--font-mono); font-size: 0.75rem; }
.case-side-fact { display: contents; }
.case-side-facts dt { color: var(--color-muted); }
.case-side-facts dd { margin: 0; text-align: right; }

/* Stage progress bar in the sidebar */
.stage-progress { margin-top: auto; padding-top: var(--space-6); border-top: 1px solid var(--color-border); }
.stage-progress .label { margin: 0 0 var(--space-3); font-size: 0.625rem; letter-spacing: 0.1em; }
.stage-bar { display: flex; gap: 2px; height: 4px; }
.stage-seg { flex: 1; background: var(--color-border); }
.stage-seg--done { background: var(--color-text); }
.stage-seg--active { background: var(--color-term-amber); animation: stage-pulse 2s var(--ease-out) infinite; }
@keyframes stage-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
.stage-progress-label { font-family: var(--font-mono); font-size: 0.6875rem; color: var(--color-muted); margin: var(--space-3) 0 0; }
.stage-current { color: var(--color-term-amber); font-weight: 700; }

/* Tab navigation (replaces JumpNav) */
.pane-tabs {
  display: flex;
  gap: 0;
  margin-bottom: var(--space-5);
  border-bottom: 1px solid var(--color-border);
  overflow-x: auto;
  scrollbar-width: none;
}
.pane-tabs::-webkit-scrollbar { display: none; }
.pane-tabs a {
  display: inline-block;
  padding: var(--space-3) var(--space-5);
  font-family: var(--font-mono);
  font-size: 0.75rem;
  letter-spacing: 0.04em;
  color: var(--color-muted);
  text-decoration: none;
  white-space: nowrap;
  border-bottom: 2px solid transparent;
  transition: color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out);
}
.pane-tabs a:hover { color: var(--color-text); }
.pane-tabs a.active { color: var(--color-text); border-bottom-color: var(--color-accent); }

/* Mobile: sidebar collapses above content */
@media (max-width: 47.99rem) {
  .split-layout { grid-template-columns: 1fr; grid-template-areas: "sidebar" "content"; }
  .courtroom-pane { position: static; height: auto; border-right: 0; border-bottom: 1px solid var(--color-border); overflow-y: visible; }
  .stage-progress { margin-top: 0; }
  .case-pane { padding: var(--space-6) var(--space-6) var(--space-9); }
}
@media (prefers-reduced-motion: no-preference) {
  .jump { transition: box-shadow var(--dur-fast) var(--ease-out); }
}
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
  animation: dash-ticker-in var(--dur-slow) var(--ease-out) backwards;
}
@keyframes dash-ticker-in {
  from { opacity: 0; transform: translateY(-0.5rem); }
  to { opacity: 1; transform: none; }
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
  transition: border-color var(--dur-fast) var(--ease-out), background var(--dur-fast) var(--ease-out);
  animation: dash-panel-in var(--dur-slow) var(--ease-spring) backwards;
}
.dash-panel:nth-child(2) { animation-delay: 80ms; }
.dash-panel:nth-child(3) { animation-delay: 160ms; }
.dash-panel:nth-child(4) { animation-delay: 240ms; }
.dash-panel:hover { border-color: var(--color-muted); background: var(--color-raised); }
@keyframes dash-panel-in {
  from { opacity: 0; transform: translateY(0.75rem) scale(0.98); }
  to { opacity: 1; transform: none; }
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

.dash-brief { margin-top: var(--space-6); animation: dash-brief-in var(--dur-slow) var(--ease-out) backwards; animation-delay: 320ms; }
@keyframes dash-brief-in {
  from { opacity: 0; transform: translateY(0.5rem); }
  to { opacity: 1; transform: none; }
}
.dash-brief-title { margin: 0 0 var(--space-2); }
.dash-brief-headline { font-family: var(--font-mono); font-size: 1rem; margin: var(--space-3) 0; }
.dash-brief-facts { margin-top: var(--space-5); }
.dash-brief-link { margin-top: var(--space-5); }
.dash-brief-link a { text-decoration: none; border-bottom: 1px solid var(--color-border); transition: border-color var(--dur-fast) var(--ease-out); }
.dash-brief-link a:hover { border-bottom-color: var(--color-accent); }

.run-panel h2 { margin-top: 0; }
.run-form {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) auto;
  gap: var(--space-5);
  align-items: end;
  margin: var(--space-5) 0 var(--space-4);
}
.run-field { display: flex; flex-direction: column; gap: var(--space-2); min-width: 0; }
.run-field label { font-family: var(--font-mono); font-size: 0.75rem; letter-spacing: 0.06em; text-transform: uppercase; color: var(--color-muted); }
.run-field input {
  font-family: var(--font-mono);
  font-size: 0.875rem;
  color: var(--color-text);
  background: var(--color-bg);
  border: 1px solid var(--color-border);
  padding: var(--space-4);
  border-radius: 0;
  min-width: 0;
}
.run-field input:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 1px; border-color: var(--color-focus); }
.run-hint { margin: 0; font-size: 0.75rem; color: var(--color-muted); }
.run-submit {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-bg);
  background: var(--color-accent);
  border: 1px solid var(--color-bg);
  padding: var(--space-4) var(--space-6);
  cursor: pointer;
  transition: background var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out);
}
.run-submit:hover:not(:disabled) { background: var(--color-text); border-color: var(--color-bg); }
.run-submit:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px; }
.run-submit:disabled { background: var(--color-surface); color: var(--color-muted); border-color: var(--color-border); cursor: progress; }
.run-error { margin: var(--space-4) 0 0; color: var(--color-warn); font-family: var(--font-mono); font-size: 0.8125rem; }
.run-note { margin: var(--space-4) 0 0; font-size: 0.75rem; color: var(--color-muted); }
.run-repo { overflow-wrap: anywhere; }
.login-panel { max-width: 30rem; }
.login-panel h2 { margin-top: 0; }
.login-button { display: inline-block; text-decoration: none; text-align: center; }
.courtroom-route { display: flex; flex-direction: column; min-height: calc(100vh - 3.5rem); }
.courtroom-note { margin: 0 0 var(--space-5); }
.courtroom-text-option { margin-top: var(--space-5); }
.view-switch { margin: 0 0 var(--space-4); }
.courtroom-stage { position: relative; flex: 1 1 60vh; min-height: 320px; border: 1px solid var(--color-border); background: var(--color-bg); }
.courtroom-frame { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; display: block; }
@media (max-width: 720px) {
  .run-form { grid-template-columns: 1fr; }
}
`;

export const APP_CSS = `${toCssVariables()}\n${RULES}\n${TERMINAL_CSS}`;
