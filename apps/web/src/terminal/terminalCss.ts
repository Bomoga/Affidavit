// Styles for the trial terminal (L3-13). Appended to APP_CSS, which defines the tokens, the
// focus ring, `.sr-only` and the reduced-motion rule. Every selector is under `.term`, every
// color is a token (a11y/check.ts reads this string), and the layout never depends on color alone.
//
// Agent hues: Defense cyan, Prosecution violet, Remedy yellow, Judge amber, Juror off-white,
// Stenographer grey. `--term-hue` carries the hue to a bubble's border and tail.

/** Bubbles in a gutter beside the panel, overlapping its edge, tails pointing left into it. */
function sideNotes(selector: string): string {
  return `
  ${selector} { display: grid; grid-template-columns: minmax(0, 1fr) 14.5rem; align-items: start; }
  ${selector} > .term-box { align-self: stretch; }
  ${selector} .term-body { padding-right: var(--space-6); }
  ${selector} > .term-notes { margin: var(--space-8) 0 var(--space-4) calc(-1 * var(--space-4)); }
  ${selector} .term-note-list { grid-template-columns: minmax(0, 1fr); }
  ${selector} .term-bubble { border-radius: 0.125rem 0.625rem 0.625rem 0.625rem; }
  ${selector} .term-bubble:nth-child(even) { margin-top: 0; margin-left: var(--space-4); }
  ${selector} .term-bubble::before {
    top: 0.5rem;
    left: -0.3125rem;
    border-top: 0;
    border-left: 1px solid var(--term-hue);
    border-bottom: 1px solid var(--term-hue);
  }
  ${selector} .term-earlier { margin-left: var(--space-6); }`;
}

export const TERMINAL_CSS = `
.term {
  --term-hue: var(--color-muted);
  margin-inline: calc(50% - min(50vw - var(--space-6), 56rem));
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  line-height: var(--row);
  font-variant-numeric: tabular-nums;
  color: var(--color-text);
}
.term p, .term dl, .term dd, .term ul, .term ol, .term blockquote { margin: 0; padding: 0; }
.term ul, .term ol { list-style: none; }
.term h1, .term h2, .term h3, .term h4 { margin: 0; font-family: var(--font-mono); font-size: inherit; line-height: inherit; }
.term-dim { color: var(--color-muted); }
.term-num { text-align: right; }
.term-add { color: var(--color-term-pos); }
.term-del { color: var(--color-term-neg); }

/* Status line */
.term-status {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--space-2) 2ch;
  padding: var(--space-3) var(--space-5);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-top: 2px solid var(--color-term-amber);
}
.term .term-title { font-size: 0.8125rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text); }
.term-brand { color: var(--color-term-amber); }
.term-status-fields { display: flex; flex-wrap: wrap; gap: var(--space-1) 2ch; min-width: 0; }
.term-status-fields > div { display: flex; gap: var(--space-4); min-width: 0; }
.term-status-fields dt, .term-kv dt, .term-facts dt {
  color: var(--color-term-amber);
  font-size: 0.75rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.term-status-fields dd { overflow-wrap: anywhere; font-weight: 500; }
.term-stamp { font-weight: 700; letter-spacing: 0.08em; }
.term-stamp--plain { color: var(--color-text); }
.term-stamp--warn { color: var(--color-warn); }
.term-stamp--verified { color: var(--color-accent); }

/* Scrubber */
.term-scrub {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2) var(--space-5);
  padding: var(--space-2) var(--space-4);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-top: 0;
}
.term-scrub label { color: var(--color-term-amber); font-size: 0.75rem; letter-spacing: 0.08em; text-transform: uppercase; }
.term-scrub input[type="range"] { flex: 1 1 12rem; min-width: 8rem; margin: 0; accent-color: var(--color-term-amber); }
.term-scrub-pos { min-width: 13rem; }
.term-scrub-buttons { display: inline-flex; gap: var(--space-2); }
.term-scrub button {
  font: inherit;
  padding: var(--space-1) var(--space-4);
  background: var(--color-bg);
  color: var(--color-text);
  border: 1px solid var(--color-border);
  cursor: pointer;
  transition: border-color var(--dur-instant) var(--ease-out), background var(--dur-instant) var(--ease-out), transform var(--dur-instant) var(--ease-out);
}
.term-scrub button:hover:not(:disabled) { border-color: var(--color-text); background: var(--color-raised); }
.term-scrub button:active:not(:disabled) { transform: translateY(1px); }
.term-scrub button:disabled { color: var(--color-muted); border-style: dotted; cursor: default; }

/* Brief: headline, summary and review notes, above the grid */
.term-brief { margin-top: var(--space-5); }
/* The summary is prose, not record: it is the one paragraph read for meaning, not scanned. */
.term-summary { font-family: var(--font-prose); font-size: 1rem; line-height: 1.6; max-width: 68ch; color: var(--color-text); }
.term-brief-review { margin-top: var(--space-3); padding: var(--space-2) var(--space-4); border: 1px solid var(--color-warn); }
.term-brief-review-title { font-weight: 700; color: var(--color-warn); }

/* Grid of panels */
.term-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-5); margin-top: var(--space-5); align-items: stretch; }
.term-panel { display: flex; flex-direction: column; min-width: 0; animation: term-panel-in var(--dur-slow) var(--ease-out) backwards; }
.term-panel:nth-child(2) { animation-delay: 40ms; }
.term-panel:nth-child(3) { animation-delay: 80ms; }
.term-panel:nth-child(4) { animation-delay: 120ms; }
.term-panel:nth-child(5) { animation-delay: 160ms; }
.term-panel:nth-child(6) { animation-delay: 200ms; }
.term-panel:nth-child(7) { animation-delay: 240ms; }
.term-panel:nth-child(8) { animation-delay: 280ms; }
.term-panel:nth-child(9) { animation-delay: 320ms; }
@keyframes term-panel-in {
  from { opacity: 0; transform: translateY(0.5rem); }
  to { opacity: 1; transform: none; }
}
.term-box {
  flex: 1 1 auto;
  min-width: 0;
  background: var(--color-bg);
  border: 1px solid var(--color-border);
  transition: border-color var(--dur-fast) var(--ease-out);
}
.term-panel:hover .term-box { border-color: var(--color-muted); }
.term-bar {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: var(--space-5);
  padding: var(--space-1) var(--space-4);
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
}
.term .term-bar h2, .term .term-bar h3 { font-size: 0.75rem; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: var(--color-term-amber); }
.term-bar-meta { font-size: 0.75rem; text-align: right; color: var(--color-muted); }
.term-body { padding: var(--space-4) var(--space-5); min-width: 0; }
.term-panel--noted .term-body { padding-bottom: var(--space-5); }
.term-scroll { position: relative; overflow-x: auto; max-width: 100%; }
.term-box { position: relative; overflow: hidden; }

/* Tables */
.term table { width: 100%; border-collapse: collapse; font-size: inherit; }
.term th, .term td {
  padding: 0 var(--space-3);
  border-top: 1px dotted var(--color-border);
  text-align: left;
  vertical-align: top;
  font-weight: 400;
}
.term th.term-num, .term td.term-num { text-align: right; white-space: nowrap; }
.term thead th { border-top: 0; font-size: 0.75rem; letter-spacing: 0.06em; text-transform: uppercase; color: var(--color-muted); white-space: nowrap; }
.term tfoot th, .term tfoot td { font-weight: 700; }
.term tfoot tr:first-child th, .term tfoot tr:first-child td { border-top: 1px solid var(--color-border); }
.term tfoot th { color: var(--color-term-amber); font-size: 0.75rem; letter-spacing: 0.08em; text-transform: uppercase; }
/* A row is the unit you read across a wide table; the tint keeps your eye on the line. */
.term tbody tr { transition: background-color var(--dur-fast) var(--ease-out); }
.term tbody tr:hover { background: var(--color-surface); }

/* Shared cells and tags */
.term-res { font-weight: 700; letter-spacing: 0.04em; }
.term-res--pass { color: var(--color-term-pos); }
.term-res--fail { color: var(--color-term-neg); }
.term-state { font-weight: 700; letter-spacing: 0.06em; white-space: nowrap; }
.term-state--pos { color: var(--color-term-pos); }
.term-state--neg { color: var(--color-term-neg); }
.term-state--warn { color: var(--color-warn); }
.term-state--pending { color: var(--color-muted); }
.term-id { color: var(--color-term-cyan); overflow-wrap: anywhere; font-weight: 400; }
.term-ids { display: inline-flex; flex-wrap: wrap; gap: var(--space-1) var(--space-3); }
.term-ids .term-id, .term-bubble .term-id { padding: 0 var(--space-2); border: 1px dotted var(--color-border); }
.term-chip {
  display: inline-block;
  padding: 0 var(--space-3);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;
  background: var(--color-muted);
  color: var(--color-bg);
}
.term-chip--defense { background: var(--color-term-cyan); color: var(--color-bg); }
.term-chip--prosecution { background: var(--color-term-violet); color: var(--color-bg); }
.term-chip--remedy { background: var(--color-term-yellow); color: var(--color-bg); }
.term-chip--judge { background: var(--color-term-amber); color: var(--color-bg); }
.term-chip--juror { background: var(--color-text); color: var(--color-bg); }
.term-chip--stenographer { background: var(--color-muted); color: var(--color-bg); }
.term-chip--unknown { background: var(--color-bg); color: var(--color-text); outline: 1px dotted var(--color-border); }
.term-tone { display: inline-block; width: 1ch; margin-right: var(--space-3); font-weight: 700; }
.term-tone--pos { color: var(--color-term-pos); }
.term-tone--neg { color: var(--color-term-neg); }
.term-tone--warn { color: var(--color-warn); }
.term-tone--neutral { color: var(--color-muted); }
.term-reason { color: var(--color-term-neg); margin: var(--space-1) 0; }

/* STAGES: animated segmented ticker */
/* 14ch fits the longest cell ("08 □ PENDING", "PROSECUTION") in the record face without a wrap. */
.term-rail { display: grid; grid-template-columns: repeat(auto-fit, minmax(14ch, 1fr)); gap: var(--space-2) 0; }
.term-rail-item {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: var(--space-1) var(--space-3);
  border-left: 1px dotted var(--color-border);
  color: var(--color-muted);
  transition: background-color var(--dur-fast) var(--ease-out), color var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-out), border-left-color var(--dur-fast) var(--ease-out);
  animation: rail-item-in var(--dur-slow) var(--ease-out) backwards;
}
/* Each cell arrives one after another, cascading across the grid. */
.term-rail-item:nth-child(1) { animation-delay: 0ms; }
.term-rail-item:nth-child(2) { animation-delay: 50ms; }
.term-rail-item:nth-child(3) { animation-delay: 100ms; }
.term-rail-item:nth-child(4) { animation-delay: 150ms; }
.term-rail-item:nth-child(5) { animation-delay: 200ms; }
.term-rail-item:nth-child(6) { animation-delay: 250ms; }
.term-rail-item:nth-child(7) { animation-delay: 300ms; }
.term-rail-item:nth-child(8) { animation-delay: 350ms; }
.term-rail-item:nth-child(9) { animation-delay: 400ms; }
.term-rail-item:nth-child(10) { animation-delay: 450ms; }
.term-rail-item:nth-child(n + 11) { animation-delay: 500ms; }
@keyframes rail-item-in {
  from { opacity: 0; transform: translateY(0.375rem); }
  to { opacity: 1; transform: none; }
}
/* Hover: a cell lifts and its border brightens. */
.term-rail-item:hover { transform: translateY(-1px); background: var(--color-surface); border-left-color: var(--color-muted); }
.term-rail-item:hover::before { background: var(--color-muted); }
.term-rail-item--done:hover::before { background: var(--color-term-pos); }

/* The stage rule draws itself left to right as the rail arrives, one cell after another. */
.term-rail-item::before {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: 2px;
  background: var(--color-border);
  transform-origin: left center;
  animation: rail-rule var(--dur-slow) var(--ease-out) backwards;
}
.term-rail-item:nth-child(2)::before { animation-delay: 40ms; }
.term-rail-item:nth-child(3)::before { animation-delay: 80ms; }
.term-rail-item:nth-child(4)::before { animation-delay: 120ms; }
.term-rail-item:nth-child(5)::before { animation-delay: 160ms; }
.term-rail-item:nth-child(6)::before { animation-delay: 200ms; }
.term-rail-item:nth-child(7)::before { animation-delay: 240ms; }
.term-rail-item:nth-child(8)::before { animation-delay: 280ms; }
.term-rail-item:nth-child(9)::before { animation-delay: 320ms; }
.term-rail-item:nth-child(10)::before { animation-delay: 360ms; }
.term-rail-item:nth-child(n + 11)::before { animation-delay: 400ms; }
@keyframes rail-rule {
  from { transform: scaleX(0); }
  to { transform: none; }
}
.term-rail-top { display: flex; gap: var(--space-3); font-size: 0.75rem; }
.term-rail-state { text-transform: uppercase; letter-spacing: 0.06em; }
.term-rail-name { font-weight: 700; letter-spacing: 0.01em; text-transform: uppercase; overflow-wrap: anywhere; }
.term-rail-meta { font-size: 0.75rem; }
/* The state glyph pops in with a small overshoot. */
.term-rail-glyph { display: inline-block; animation: rail-glyph-pop var(--dur-base) var(--ease-spring) backwards; }
@keyframes rail-glyph-pop {
  from { opacity: 0; transform: scale(0.3); }
  to { opacity: 1; transform: none; }
}

/* Done stages: full color, brightened bar, soft green glow. */
.term-rail-item--done { color: var(--color-text); }
.term-rail-item--done::before { background: var(--color-text); }
.term-rail-item--done .term-rail-top, .term-rail-item--done .term-rail-meta { color: var(--color-muted); }
/* A soft green tint fades in at the top of each completed cell. */
.term-rail-item--done::after {
  content: "";
  position: absolute;
  left: 0; right: 0; top: 0; bottom: 0;
  pointer-events: none;
  background: linear-gradient(180deg, var(--color-term-pos), transparent 35%);
  opacity: 0;
  animation: rail-done-glow var(--dur-slow) var(--ease-out) forwards;
  animation-delay: var(--dur-slow);
}
@keyframes rail-done-glow { to { opacity: 0.06; } }

/* Active stage: amber highlight, pulsing halo, blinking cursor. */
.term-rail-item--active { background: var(--color-raised); color: var(--color-term-amber); }
.term-rail-item--active::before { background: var(--color-term-amber); }
/* A pulsing amber halo around the active cell. */
.term-rail-item--active::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  animation: rail-active-pulse 2s var(--ease-out) infinite;
}
@keyframes rail-active-pulse {
  0%, 100% { box-shadow: 0 0 6px -3px var(--color-term-amber); }
  50% { box-shadow: 0 0 16px -3px var(--color-term-amber); }
}
/* A block cursor blinks four times when the floor moves, then holds solid. */
.term-rail-item--active .term-rail-state::after {
  content: "";
  display: inline-block;
  width: 0.5ch;
  height: 0.8em;
  margin-left: var(--space-2);
  vertical-align: -0.05em;
  background: var(--color-term-amber);
  animation: rail-cursor 1s var(--ease-blink) 4;
}
@keyframes rail-cursor {
  0%, 49% { opacity: 1; }
  50%, 100% { opacity: 0; }
}

/* EVIDENCE */
.term-exhibit {
  position: relative;
  padding-left: var(--space-4);
  border-left: 2px solid var(--term-hue);
  animation: exhibit-in var(--dur-base) var(--ease-out) backwards;
  transition: border-left-color var(--dur-fast) var(--ease-out);
}
.term-exhibit + .term-exhibit { margin-top: var(--space-3); padding-top: var(--space-3); border-top: 1px solid var(--color-border); }
.term-exhibit:hover { border-left-color: var(--color-text); }
.term-exhibit:nth-child(2) { animation-delay: 60ms; }
.term-exhibit:nth-child(3) { animation-delay: 120ms; }
.term-exhibit:nth-child(n + 4) { animation-delay: 180ms; }
@keyframes exhibit-in {
  from { opacity: 0; transform: translateY(0.375rem); }
  to { opacity: 1; transform: none; }
}
/* Each exhibit's left border carries its author's hue. */
.term-exhibit--defense { --term-hue: var(--color-term-cyan); }
.term-exhibit--prosecution { --term-hue: var(--color-term-violet); }
.term-exhibit--remedy { --term-hue: var(--color-term-yellow); }
.term-exhibit--judge { --term-hue: var(--color-term-amber); }
.term-exhibit--juror { --term-hue: var(--color-text); }
.term-exhibit--stenographer, .term-exhibit--unknown { --term-hue: var(--color-muted); }
.term-exhibit-head, .term-round-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--space-1) var(--space-5); margin-bottom: var(--space-1); }
.term-exhibit-head .term-id { font-weight: 700; }
.term-exhibit-head .term-state, .term-round-head .term-state { margin-left: auto; animation: state-pop var(--dur-base) var(--ease-spring) backwards; animation-delay: var(--dur-fast); }
@keyframes state-pop {
  from { opacity: 0; transform: scale(0.7); }
  to { opacity: 1; transform: none; }
}
.term-kind { text-transform: uppercase; letter-spacing: 0.06em; font-size: 0.75rem; color: var(--color-muted); }
.term-exhibit-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-2) var(--space-6); align-items: start; }
.term .term-matrix { width: auto; }
.term-exhibit-grid > .term-scroll { justify-self: start; }
.term .term-matrix th, .term .term-matrix td { padding: 0 var(--space-2); }
.term .term-matrix .term-matrix-variant { text-align: left; border-left: 1px dotted var(--color-border); color: var(--color-text); }
.term .term-matrix .term-matrix-first, .term .term-matrix .term-norun { border-left: 1px dotted var(--color-border); }
.term .term-matrix tbody th { color: var(--color-muted); }
/* Run matrix rows slide in from the left, staggered. */
.term .term-matrix tbody tr { animation: matrix-row-in var(--dur-base) var(--ease-out) backwards; }
.term .term-matrix tbody tr:nth-child(2) { animation-delay: 80ms; }
.term .term-matrix tbody tr:nth-child(3) { animation-delay: 160ms; }
.term .term-matrix tbody tr:nth-child(n + 4) { animation-delay: 240ms; }
@keyframes matrix-row-in {
  from { opacity: 0; transform: translateX(0.375rem); }
  to { opacity: 1; transform: none; }
}
.term-norun { text-align: center; color: var(--color-muted); }
.term-facts { display: flex; flex-wrap: wrap; gap: 0 2ch; animation: facts-fade-in var(--dur-base) var(--ease-out) backwards; animation-delay: var(--dur-base); }
@keyframes facts-fade-in { from { opacity: 0; } to { opacity: 1; } }
.term-facts > div { display: flex; align-items: baseline; gap: var(--space-4); }
.term-kv > div { display: contents; }
.term-facts-line { margin-left: var(--space-4); }
.term-family { display: inline-flex; flex-wrap: wrap; gap: 1px; vertical-align: bottom; }
.term-cell { display: inline-block; min-width: 1.125rem; text-align: center; font-weight: 700; font-size: 0.75rem; animation: cell-pop var(--dur-base) var(--ease-spring) backwards; }
.term-cell:nth-child(2) { animation-delay: 30ms; }
.term-cell:nth-child(3) { animation-delay: 60ms; }
.term-cell:nth-child(4) { animation-delay: 90ms; }
.term-cell:nth-child(n + 5) { animation-delay: 120ms; }
@keyframes cell-pop {
  from { opacity: 0; transform: scale(0.3); }
  to { opacity: 1; transform: none; }
}
.term-cell--pass { background: var(--color-term-add-bg); color: var(--color-term-pos); }
.term-cell--fail { background: var(--color-term-del-bg); color: var(--color-term-neg); }

/* VERIFY */
.term-round {
  position: relative;
  padding-left: var(--space-4);
  border-left: 2px solid var(--term-hue, var(--color-border));
  animation: round-in var(--dur-base) var(--ease-out) backwards;
  transition: border-left-color var(--dur-fast) var(--ease-out);
}
.term-round + .term-round { margin-top: var(--space-3); padding-top: var(--space-3); border-top: 1px solid var(--color-border); }
.term-round:hover { border-left-color: var(--color-text); }
.term-round:nth-child(2) { animation-delay: 60ms; }
.term-round:nth-child(3) { animation-delay: 120ms; }
.term-round:nth-child(n + 4) { animation-delay: 180ms; }
@keyframes round-in {
  from { opacity: 0; transform: translateY(0.375rem); }
  to { opacity: 1; transform: none; }
}
.term-round--pos { --term-hue: var(--color-term-pos); }
.term-round--neg { --term-hue: var(--color-term-neg); }
.term-round--warn { --term-hue: var(--color-warn); }
.term .term-round-head h3, .term .term-round-head h4 { font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; }
.term-checks li { display: flex; gap: var(--space-4); border-top: 1px dotted var(--color-border); padding: 0; animation: check-in var(--dur-base) var(--ease-out) backwards; }
.term-checks li:nth-child(2) { animation-delay: 60ms; }
.term-checks li:nth-child(3) { animation-delay: 120ms; }
.term-checks li:nth-child(n + 4) { animation-delay: 180ms; }
@keyframes check-in {
  from { opacity: 0; transform: translateX(0.375rem); }
  to { opacity: 1; transform: none; }
}
.term-check-sub { padding-left: var(--space-6); }
.term-void-note { color: var(--color-warn); margin: var(--space-1) 0; }
.term-round--void .term-checks { color: var(--color-muted); }
.term-round--void .term-check-label, .term-round--void .term-res { text-decoration: line-through; }
.term-round--void .term-res--pass, .term-round--void .term-res--fail { color: var(--color-muted); }

/* DIFF */
.term-diff-files { display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-5); margin-bottom: var(--space-2); padding-left: var(--space-4); border-left: 2px solid var(--color-term-cyan); animation: diff-header-in var(--dur-base) var(--ease-out) backwards; }
@keyframes diff-header-in { from { opacity: 0; transform: translateY(0.375rem); } to { opacity: 1; transform: none; } }
.term-diff-path { overflow-wrap: anywhere; }
.term .term-diff { width: max-content; min-width: 100%; }
.term .term-diff th, .term .term-diff td { border-top: 0; padding: 0 var(--space-3); white-space: pre; }
.term .term-diff thead th { border-bottom: 1px dotted var(--color-border); }
.term .term-diff .term-diff-no { width: 1%; min-width: 2.75rem; text-align: right; color: var(--color-muted); border-right: 1px dotted var(--color-border); }
.term .term-diff .term-diff-mark { width: 1%; font-weight: 700; text-align: center; }
.term .term-diff tbody tr { animation: diff-row-in var(--dur-base) var(--ease-out) backwards; }
.term .term-diff tbody tr:nth-child(2) { animation-delay: 40ms; }
.term .term-diff tbody tr:nth-child(3) { animation-delay: 80ms; }
.term .term-diff tbody tr:nth-child(4) { animation-delay: 120ms; }
.term .term-diff tbody tr:nth-child(5) { animation-delay: 160ms; }
.term .term-diff tbody tr:nth-child(n + 6) { animation-delay: 200ms; }
@keyframes diff-row-in { from { opacity: 0; transform: translateX(0.375rem); } to { opacity: 1; transform: none; } }
.term-diff-file td { background: var(--color-surface); color: var(--color-text); font-weight: 700; }
.term-diff-hunk td { background: var(--color-surface); color: var(--color-term-cyan); }
.term-diff-line--add td { background: var(--color-term-add-bg); color: var(--color-text); }
.term-diff-line--del td { background: var(--color-term-del-bg); color: var(--color-text); }
.term .term-diff .term-diff-line--add .term-diff-mark { background: var(--color-term-add-bg); color: var(--color-term-pos); }
.term .term-diff .term-diff-line--del .term-diff-mark { background: var(--color-term-del-bg); color: var(--color-term-neg); }

/* ARGUMENTS */
.term .term-args td { width: 50%; padding-top: var(--space-1); padding-bottom: var(--space-1); }
.term .term-args td + td { border-left: 1px dotted var(--color-border); }
.term-args-claim, .term-args-ruling { margin-left: var(--space-4); }
.term-args-quote { display: block; margin-top: var(--space-1); padding-left: var(--space-4); border-left: 2px solid var(--color-border); color: var(--color-muted); overflow-wrap: anywhere; }
.term-args-cites li { display: inline; margin-right: var(--space-5); }

/* JURY */
.term-sub { display: block; font-size: 0.75rem; color: var(--color-muted); }
.term-vote { font-weight: 700; text-transform: uppercase; }
.term .term-jury { min-width: 44rem; }
.term .term-jury .term-id { white-space: nowrap; }
.term .term-jury .term-ids { flex-direction: column; align-items: flex-start; }
.term-conf { white-space: nowrap; }
.term-conf-fill { color: var(--color-term-cyan); }
.term-conf-rest { color: var(--color-muted); }
.term-conf-n { margin-left: var(--space-3); }

/* TAPE */
.term-tape-scroll { height: 15rem; overflow-y: auto; }
.term .term-tape thead th { position: sticky; top: 0; background: var(--color-bg); color: var(--color-muted); }
.term .term-tape td { white-space: nowrap; }
.term .term-tape .term-tape-text { white-space: normal; width: 100%; overflow-wrap: anywhere; }
.term-actor { text-transform: uppercase; font-size: 0.75rem; letter-spacing: 0.04em; }
.term-actor--defense { color: var(--color-term-cyan); }
.term-actor--prosecution { color: var(--color-term-violet); }
.term-actor--remedy { color: var(--color-term-yellow); }
.term-actor--judge { color: var(--color-term-amber); }
.term-actor--juror { color: var(--color-text); }
.term-actor--stenographer, .term-actor--unknown { color: var(--color-muted); }

/* VERDICT */
.term-verdict-line { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: var(--space-1) var(--space-5); margin-bottom: var(--space-2); }
.term-outcome { font-size: 1rem; font-weight: 700; letter-spacing: 0.08em; }
.term-outcome--neutral { color: var(--color-text); }
.term-outcome--neg { color: var(--color-term-neg); }
.term-outcome--warn { color: var(--color-warn); }
.term-verdict-line .term-stamp { padding: 0 var(--space-3); border: 1px solid var(--color-muted); }
.term-verdict-line .term-stamp--verified { border: 1px solid var(--color-accent); }
.term-verdict-line .term-stamp--warn { border: 1px solid var(--color-warn); }
.term-kv { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 0 var(--space-5); margin-bottom: var(--space-2); }
.term-hash { overflow-wrap: anywhere; }

/* Bubbles: under the panel by default, overlapping its bottom edge, tails pointing up into it */
.term-notes { position: relative; z-index: 1; margin: calc(-1 * var(--space-4)) var(--space-4) var(--space-2) var(--space-6); }
.term-note-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr)); gap: var(--space-4); align-items: start; }
.term-bubble {
  position: relative;
  min-width: 0;
  padding: var(--space-3) var(--space-4);
  background: var(--color-raised);
  color: var(--color-text);
  border: 1px solid var(--term-hue);
  border-radius: 0.125rem 0.625rem 0.625rem 0.625rem;
  box-shadow: 0.1875rem 0.1875rem 0 var(--color-bg);
  animation: term-bubble-in var(--dur-base) var(--ease-out);
  transition: transform var(--dur-fast) var(--ease-out);
}
.term-bubble:hover { transform: translateY(-0.125rem); }
.term-bubble::before {
  content: "";
  position: absolute;
  top: -0.3125rem;
  left: 0.75rem;
  width: 0.5rem;
  height: 0.5rem;
  background: var(--color-raised);
  border-top: 1px solid var(--term-hue);
  border-left: 1px solid var(--term-hue);
  transform: rotate(45deg);
}
.term-bubble:nth-child(even) { margin-top: var(--space-4); }
.term-bubble--defense { --term-hue: var(--color-term-cyan); }
.term-bubble--prosecution { --term-hue: var(--color-term-violet); }
.term-bubble--remedy { --term-hue: var(--color-term-yellow); }
.term-bubble--judge { --term-hue: var(--color-term-amber); }
.term-bubble--juror { --term-hue: var(--color-text); }
.term-bubble--stenographer, .term-bubble--unknown { --term-hue: var(--color-muted); }
.term-bubble-head { display: flex; justify-content: space-between; align-items: baseline; gap: var(--space-4); }
.term-bubble-seq { font-size: 0.75rem; color: var(--color-muted); }
.term-bubble-title { margin-top: var(--space-1); font-weight: 700; }
.term-bubble-body { font-family: var(--font-prose); font-size: 0.875rem; line-height: 1.25rem; }
.term-quote { margin-top: var(--space-2); padding: var(--space-1) var(--space-3); background: var(--color-bg); border-left: 2px solid var(--term-hue); }
.term-quote-label { font-size: 0.75rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--color-muted); }
.term-quote-text { overflow-wrap: anywhere; font-style: italic; }
.term-bubble-cites { margin-top: var(--space-2); font-size: 0.75rem; }
.term-earlier { margin-top: var(--space-3); }
.term-earlier summary { display: inline-block; padding: 0 var(--space-3); cursor: pointer; font-size: 0.75rem; background: var(--color-surface); color: var(--color-text); border: 1px dotted var(--color-border); }
.term-earlier[open] summary { margin-bottom: var(--space-4); }
@keyframes term-bubble-in {
  from { opacity: 0; transform: translateY(0.375rem); }
  to { opacity: 1; transform: none; }
}

@media (min-width: 60rem) {
  .term-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-areas:
      "stages stages"
      "evidence verify"
      "diff diff"
      "arguments jury"
      "cost verdict"
      "tape tape";
  }
  .term-panel--stages { grid-area: stages; }
  .term-panel--evidence { grid-area: evidence; }
  .term-panel--verify { grid-area: verify; }
  .term-panel--diff { grid-area: diff; }
  .term-panel--arguments { grid-area: arguments; }
  .term-panel--jury { grid-area: jury; }
  .term-panel--cost { grid-area: cost; }
  .term-panel--tape { grid-area: tape; }
  .term-panel--verdict { grid-area: verdict; }
}

@media (min-width: 60rem) and (max-width: 91.99rem) {
${sideNotes('.term-panel--diff.term-panel--noted')}
}

@media (min-width: 92rem) {
  .term-grid {
    grid-template-columns: repeat(12, minmax(0, 1fr));
    grid-template-areas:
      "stages stages stages stages stages stages stages stages stages stages stages stages"
      "evidence evidence evidence evidence evidence evidence diff diff diff diff diff diff"
      "verify verify verify verify arguments arguments arguments arguments arguments arguments arguments arguments"
      "jury jury jury jury jury jury jury cost cost cost cost cost"
      "tape tape tape tape tape tape tape tape verdict verdict verdict verdict";
  }
${sideNotes('.term-panel--evidence.term-panel--noted')}
${sideNotes('.term-panel--diff.term-panel--noted')}
}
`;
