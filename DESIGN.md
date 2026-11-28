# Affidavit design system

One direction, chosen and closed: **high-contrast technical terminal**. Affidavit's UI is a court record rendered as a terminal. It is dense, square, monospaced, and legible at a glance, and it never decorates evidence.

This file is the source of truth for visual decisions in `apps/web`. Read it before writing or changing UI code. Token values here are mirrored in `apps/web/src/design/tokens.ts`; where the two disagree, this file wins and the code is the bug (see [Adoption](#11-adoption-from-the-current-code)).

Scope: `apps/web` today. CLI output, GitHub App check summaries, and MCP responses borrow the vocabulary and copy rules in sections 2 and 9, not the tokens.

## 1. Principles

1. **The record is the interface.** A case is a docket, exhibits, a diff, ballots, and a verdict. Show those as ledgers and tables. No marketing layer sits between the reader and the record.
2. **Contrast carries hierarchy.** Charcoal ground, off-white type, 1px rules. Hierarchy comes from weight, position, and rule style, never from shadows, blur, or gradients.
3. **Color is a claim.** Every hue has one meaning (section 3.3). A color never appears without a glyph or word that says the same thing.
4. **Green is earned.** The accent green marks a signed, verified verdict. It is the only large use of the accent in the product, and it is the one place the design spends its boldness.
5. **Plain language first.** The summary is set in the prose face at reading size. Technical exhibits sit one step deeper, in mono.
6. **Untrusted text looks quoted.** Anything that came from the repo under review or from an agent is data. It renders inside a quote block with a source label and never borrows the styling of system chrome.

## 2. Vocabulary

| Term | Meaning | Rendered as |
| --- | --- | --- |
| Status line | Case id, stage, cost, stamp | Full-width bar, 2px amber top rule |
| Panel | One named part of the record (Evidence, Verify, Diff) | Bordered box with a title bar |
| Row | One 18px terminal line | The vertical unit inside panels |
| Stamp | Verdict state | Thin outlined label, mono, tracked |
| Chip | Agent identity | Solid hue block, black text |
| Bubble | An agent's remark on a panel | The only rounded shape in the system |

State words are a fixed set that comes from the contracts (`PASS`, `FAIL`, `VERIFIED`, `ESCALATED`, and so on). They are set in capitals because they are enum values, not prose. Nothing else is set in capitals: no all-caps sentences, no all-caps eyebrow above a prose heading.

## 3. Color

Dark only. `color-scheme: dark`. There is no light theme and no theme toggle.

### 3.1 Ground, surfaces, borders

| Token | Value | Use |
| --- | --- | --- |
| `--color-bg` | `#0b0d0c` | Page ground and panel bodies. A deep warm charcoal, not true black: pure black behind off-white type halates, and a record is read for minutes at a time. |
| `--color-surface` | `#121614` | Status line, panel title bars, scrubber, table file headers |
| `--color-raised` | `#1b211d` | Bubbles, the active stage cell, anything floating above a panel |
| `--color-border` | `#6b766e` | Panel outlines, control boundaries, and row separators |
| `--color-term-add-bg` | `#10291b` | Added diff rows, passing matrix cells |
| `--color-term-del-bg` | `#321614` | Removed diff rows, failing matrix cells |

Surfaces differ from the ground by 1.10:1 and 1.22:1, so a surface is never the only thing separating two regions. A border always does that job.

There is one line color. Every line in the product clears 3:1 on every ground, and `a11y/check.ts` enforces that for any token used in a `border` or `outline`. A fainter, decorative rule color is deliberately not offered: line weight and style (section 5.3) carry the hierarchy instead.

### 3.2 Text and accent

| Token | Value | Use |
| --- | --- | --- |
| `--color-text` | `#e4e1da` | Primary text |
| `--color-muted` | `#a4aaa4` | Secondary text, pending states, column heads |
| `--color-accent` | `#3ddc84` | The VERIFIED stamp, links, the focus ring. Nothing else. |
| `--color-focus` | `#3ddc84` | Focus ring |

### 3.3 Signal hues

| Token | Value | Meaning | Always paired with |
| --- | --- | --- | --- |
| `--color-term-amber` | `#f5a623` | The court's own voice: field labels, panel titles, the active stage, the Judge | Label text |
| `--color-term-pos` | `#5fd68a` | A single check passed | `+` or `PASS` |
| `--color-term-neg` | `#ff7a6b` | A single check failed, a rejection reason | `x`, `-`, or `FAIL` |
| `--color-warn` | `#e0b04a` | Escalation, human review, a voided round | `!` and a full 1px border |
| `--color-term-cyan` | `#62c6e8` | Defense, exhibit ids | Chip label or id text |
| `--color-term-violet` | `#b9a2f5` | Prosecution | Chip label |
| `--color-term-yellow` | `#e8d06a` | Remedy | Chip label |

Rules:

- Accent green and `term-pos` are close in hue on purpose and never share a component. Accent means signed and verified. `term-pos` means one check passed.
- Amber, warn, and Remedy yellow sit close together. Hue alone never tells them apart: warn always has its `!` and its own border, Remedy always has its chip.
- Violet is a flat identity hue for one agent. It is never a background wash, never a gradient stop, never a brand color.
- A new hue needs a new meaning. If nothing new is being said, use text or muted.

### 3.4 Contrast

Computed with the WCAG 2.x formula in `apps/web/src/design/contrast.ts`. Text needs 4.5:1, non-text UI needs 3:1.

| Foreground | on `bg` | on `surface` | on `raised` |
| --- | --- | --- | --- |
| `text` | 14.93 | 13.98 | 12.55 |
| `muted` | 8.23 | 7.70 | 6.92 |
| `accent` | 10.93 | 10.23 | 9.18 |
| `warn` | 9.73 | 9.11 | 8.17 |
| `term-amber` | 9.62 | 9.01 | 8.08 |
| `term-pos` | 10.65 | 9.97 | 8.95 |
| `term-neg` | 7.66 | 7.17 | 6.43 |
| `term-cyan` | 9.99 | 9.35 | 8.40 |
| `term-violet` | 8.87 | 8.30 | 7.45 |
| `term-yellow` | 12.68 | 11.87 | 10.66 |
| `border` (non-text) | 4.12 | 3.86 | 3.46 |

Diff rows: `text` on `term-add-bg` 11.87, on `term-del-bg` 12.76. `term-pos` on `term-add-bg` 8.47, `term-neg` on `term-del-bg` 6.54. Chips set `bg` black on the hue, so their ratios equal the hue's `bg` column.

Every pairing in this table must be asserted in `tokens.test.ts`. A token that is not in the test is not a token.

## 4. Typography

Two families with separate jobs. No third face.

| Role | Family | Weights | Job |
| --- | --- | --- | --- |
| Record | **IBM Plex Mono** | 400, 500, 700, 400 italic | All chrome, tables, ids, hashes, logs, labels, headings, buttons |
| Prose | **Atkinson Hyperlegible Next** | 400, 700 | Plain-language summaries, bubble bodies, help and error sentences |

Why these two. Plex Mono reads as both terminal and typed legal record, and its italic is a true typewriter italic, which we reserve for quoted testimony. Atkinson Hyperlegible Next was drawn to keep `0`/`O` and `1`/`l`/`I` apart, which matters when a sentence cites an exhibit id or a hash.

```css
--font-mono: 'IBM Plex Mono', ui-monospace, 'Cascadia Mono', 'SF Mono', Menlo, Consolas, monospace;
--font-prose: 'Atkinson Hyperlegible Next', ui-sans-serif, system-ui, sans-serif;
```

The generic tails exist only for a failed font load. Do not name Inter, Roboto, Arial, or Helvetica in any stack.

Loading: self-hosted WOFF2 from the app's own origin, Latin subset, `font-display: swap`, preload Plex Mono 400 only. No third-party font CDN. The files come from the `@fontsource/ibm-plex-mono` and `@fontsource/atkinson-hyperlegible-next` packages (both OFL-1.1) and are imported in `apps/web/src/design/fonts.ts`. A new weight or style needs a new import there, or the browser will fake it.

### 4.1 Scale

Six sizes. No others.

| Token | Size / line | Family, weight | Use |
| --- | --- | --- | --- |
| `--text-micro` | 0.75rem / 1.125rem | Mono 500, `0.06em`, capitals | Field labels, column heads, panel titles (700, `0.12em`) |
| `--text-data` | 0.8125rem / 1.125rem | Mono 400 | The default inside every panel |
| `--text-note` | 0.875rem / 1.25rem | Prose 400 | Bubble bodies, inline help |
| `--text-prose` | 1rem / 1.5rem | Prose 400 | Summaries. Measure capped at 68ch. |
| `--text-title` | 1.25rem / 1.5rem | Mono 500 | Section headings on prose pages |
| `--text-display` | 1.75rem / 2.25rem | Mono 500, `-0.01em` | The case headline. One per page. |

The verdict outcome word reuses the `--text-prose` size (1rem) in mono at weight 700 on a single 18px row. It is one word and never wraps.

### 4.2 Rules

- `font-variant-numeric: tabular-nums` everywhere inside a panel. Numeric columns align right.
- Weight does the emphasis: 400 for data, 500 for labels, 700 for states and totals. No underline for emphasis, no color for emphasis.
- Italic means quoted. It appears only on text that someone else said: agent claims and repo excerpts.
- Sentence case for every sentence, heading, and button. Capitals only for enum state words and micro labels.
- Hashes and ids wrap with `overflow-wrap: anywhere`. Never truncate evidence with an ellipsis.

## 5. Space

### 5.1 Scale

Base unit 4px, with 2px and 6px half steps for table cells.

| Token | Value | px |
| --- | --- | --- |
| `--space-1` | 0.125rem | 2 |
| `--space-2` | 0.25rem | 4 |
| `--space-3` | 0.375rem | 6 |
| `--space-4` | 0.5rem | 8 |
| `--space-5` | 0.75rem | 12 |
| `--space-6` | 1rem | 16 |
| `--space-7` | 1.5rem | 24 |
| `--space-8` | 2rem | 32 |
| `--space-9` | 3rem | 48 |

`--row: 1.25rem` (20px) is the terminal line and the `line-height` of everything inside a panel. Table rows add no vertical padding: the 20px line supplies the air and a 1px dotted line separates rows. Horizontal gaps between labeled fields are `2ch` so they land on character cells.

Typical use: table cell padding `0 --space-3`; panel body `--space-3 --space-4`; gap between panels `--space-4`; prose page gutters `--space-6`; between prose sections `--space-8`.

### 5.2 Shape

- `border-radius: 0` on everything. The single exception is the bubble (`0.125rem 0.625rem 0.625rem 0.625rem`), because a rounded shape with a tail says "an agent is speaking" and nothing else in the system may say that.
- No blurred shadows. The bubble's hard offset (`0.1875rem 0.1875rem 0 var(--color-bg)`) is the only shadow.
- No gradients, glows, scanlines, noise, or CRT curvature. The terminal is a layout discipline, not a costume.

### 5.3 Line style is meaning

| Line | Meaning |
| --- | --- |
| 1px solid `border` | Boundary of a record or a control |
| 1px dotted `border` | Separator between rows of the same record |
| 1px dashed `border` | Vacant or pending (an empty seat, a stage not yet reached) |
| 1px dotted around text | Unknown or untrusted origin |
| 2px solid top rule | Now: the status line, the active stage (amber), a finished stage (text) |
| 1px solid `warn` | Needs a human |
| 1px solid `accent` | Verified |

## 6. Layout

Left aligned throughout. Nothing is centered except single glyphs in matrix cells.

| Breakpoint | Grid |
| --- | --- |
| below 60rem | One column, panels stacked in record order |
| 60rem to 92rem | Two columns |
| 92rem and up | Twelve columns |

The terminal view spans up to 112rem. Prose pages cap at 62rem with a 68ch measure.

```
┌ AFFIDAVIT  case ...  stage ...  cost ...                [ VERIFIED ] ┐
├ scrubber ────────────────────────────────────────────────────────────┤
│ headline, then the plain-language summary in the prose face          │
├ STAGES ──────────────────────────────────────────────────────────────┤
├ EVIDENCE (6) ───────────────────┬ DIFF (6) ──────────────────────────┤
├ VERIFY (4) ──────────┬ ARGUMENTS (8) ────────────────────────────────┤
├ JURY (7) ──────────────────────────────┬ COST (5) ───────────────────┤
├ TAPE (8) ───────────────────────────────────────┬ VERDICT (4) ───────┤
```

Rules:

- **A list of cases is a docket**: a table with one row per case and the stamp in the last column. Never a grid of cards.
- **The first screen is a case**, live or from a fixture. No hero section, no feature trio, no centered headline over a call to action.
- Panels fill their grid area and stretch to equal height in a row. A panel that would be empty shows its title bar and one muted row that says what will appear there and when.
- Wide content (diffs, the jury table) scrolls inside its panel. The page never scrolls sideways.

## 7. Components

**Header.** Sticky at the top, `bg` ground with a 1px `border` bottom rule, inner content capped at 62rem. Brand in mono 700, tracked, with one block caret in `accent` that breathes (section 8.2). The primary nav link is `muted`; the active one is `text` with an `accent` bottom rule, because a case file is always inside "Case files".

**Breadcrumb.** One row above a case file: `Case files / <case id>`, mono micro. Links are `muted` and become `text` on hover; the current page is `text` with no link. The id is case content, so it renders as text.

**Jump nav.** A sticky strip of section links over a long case file, one per panel plus Exhibits and Docket, numbered `01` to `12`. Mono micro on `bg`, 2px transparent bottom rule, `muted` until hover (`text` and a `muted` rule). It scrolls sideways inside itself on narrow screens and never widens the page. Each target carries `scroll-margin-top` so the sticky header and the strip never cover it.

**Status line.** `surface` ground, 1px `border`, 2px amber top rule. Label and value pairs: label in micro amber, value in data size at weight 500. The stamp sits at the right end.

**Panel.** 1px `border` box on `bg`. Title bar on `surface` with the title in micro amber at left and muted metadata at right. Body padding `--space-3 --space-4`.

**Stamp.** Mono 700, `0.14em` tracking, 1px outline, no fill. Three looks: plain (`muted` outline and text), warn, verified (`accent`). The verified stamp is the only component that animates on its own (section 8).

**Chip.** Solid agent hue, black text, micro size, no radius. Unknown actors get `bg` with a dotted outline.

**Table.** Collapsed borders, a dotted `border` line between rows, column heads in micro muted, totals in weight 700 above a solid `border` line.

**Button.** Mono, `bg` ground, 1px `border`, `--space-1 --space-4` padding. Hover: border becomes `text`, ground becomes `raised`. Pressed: 1px down. Disabled: `muted` text, dotted border. The label is the verb that happens ("Replay verdict", not "Submit").

**Link.** `accent`, underlined, `0.2em` offset. No arrow glyph appended.

**Focus.** `2px solid var(--color-focus)`, offset 2px, on every interactive element, never removed. Inside a bordered control the offset is -2px.

**Bubble.** `raised` ground, 1px border in the agent's hue, chip plus sequence number in the head, body in `--text-note`. Quoted material inside it gets a 2px hue-colored left rule, a micro source label, and italic text.

**Glyphs.** Text characters only, always `aria-hidden` with a screen-reader word beside them: `□` pending, `▶` active, `■` done, `+` favorable or added, `x` adverse, `-` removed, `!` caution, `·` neutral. No icon font, no emoji.

## 8. Motion

Motion answers an event in the record. One thing loops: the brand caret, which says the terminal is awake. Everything else plays once, in response to something arriving, and never repeats on scroll or re-render.

### 8.1 Tokens

| Token | Value | Use |
| --- | --- | --- |
| `--dur-instant` | 80ms | Hover and pressed states (border, ground, 1px press) |
| `--dur-fast` | 140ms | Disclosure open and close, focus ring, row and panel hover |
| `--dur-base` | 240ms | A new docket row, a bubble arriving, a seat becoming active |
| `--dur-slow` | 420ms | A panel or stage rule entering, once per mount |
| `--dur-stamp` | 180ms | The verdict stamp |
| `--dur-tick` | 600ms | Changed-value flash on a numeric cell |
| `--ease-out` | `cubic-bezier(0.2, 0.8, 0.2, 1)` | Anything entering |
| `--ease-in` | `cubic-bezier(0.6, 0, 0.9, 0.3)` | Anything leaving, and the stamp |
| `--ease-spring` | `cubic-bezier(0.34, 1.4, 0.64, 1)` | The stamp and a seat taking the floor |
| `--ease-linear` | `linear` | The tick flash fade |
| `--ease-blink` | `steps(1, end)` | The stage cursor and the brand caret |

### 8.2 Choreography

- **Row in:** opacity 0 to 1 with `translateY(0.25rem)` to none, `--dur-base`, `--ease-out`, 30ms apart up to the seventh row.
- **Panel in:** opacity 0 to 1 with `translateY(0.5rem)` to none, `--dur-slow`, `--ease-out`, 40ms apart in grid order, once per mount. Moving the scrubber does not replay it.
- **Stage rule:** the 2px rule over each stage cell draws left to right, `--dur-slow`, 40ms apart.
- **Bubble in:** opacity 0 to 1 with `translateY(0.375rem)` to none, `--dur-base`, `--ease-out`.
- **Hover:** a table row tints to `surface` and a panel border lightens to `muted`, both `--dur-fast`. A bubble rises at most 2px. Nothing moves further than that.
- **Tick:** the cell ground goes from `raised` to transparent over `--dur-tick`, `--ease-linear`. Numeric cells in Cost and matrix cells in Evidence only.
- **Stage cursor:** a block cursor after the active stage name blinks four times (`1s` period, `--ease-blink`) when the stage changes, then holds solid. It never blinks indefinitely.
- **Brand caret:** the one looping motion, a 1.8s opacity breathe on the block after the wordmark. It carries no state; it is the terminal idling.
- **The stamp:** scale 1.12 to 1 and opacity 0 to 1 over `--dur-stamp` with `--ease-in`. Everything else in the system decelerates into place; the stamp accelerates and stops dead, because a stamp hits the page. This is the one orchestrated moment in the product. It plays once per verdict, only when the verdict arrives while the page is open, and never on reload of an already-decided case.

### 8.3 Limits

- No typewriter reveals, no parallax, no scroll-jacking, no animated counters. Evidence appears whole and at once.
- An entrance staggers once, on mount. Nothing replays when the reader scrolls or the scrubber moves.
- Hover moves an element by at most 2px, and only on a control or a bubble.
- Animate `opacity`, `transform`, `background-color`, and `border-color` only.
- `prefers-reduced-motion: reduce` collapses every duration to effectively zero through the global rule in `tokens.ts`. Every view must be complete and correct with no animation at all.

## 9. Copy

- No em dashes in any user-facing string.
- Sentence case. Plain verbs. An action keeps one name from button to confirmation.
- Numbers come from the structured verdict or a real run. Until a real run exists the UI shows `[metric]`, set in muted with a dotted outline.
- Errors say what happened and what to do next. They do not apologize.
- A candidate with no admissible witness never shows as a clean pass. Its stamp reads as escalated, in warn, with the reason on the next row.

## 10. Banned

These are not style preferences. A change that introduces one is rejected.

- Gradients of any kind, including purple on white, and any light or white page ground.
- Inter, Roboto, Arial, or Helvetica named in a font stack, or a bare `system-ui` body.
- Three-card hero grids, feature trios, card grids for cases, centered marketing heroes.
- Rounded corners outside the bubble, pill buttons, blurred shadows, glassmorphism.
- Glow, scanlines, flicker, matrix rain, CRT curvature, typewriter text.
- Emoji or icon fonts as interface icons. Arrow glyphs appended to links.
- Color as the only carrier of a state.
- A hex value in component CSS. Components reference tokens only.
- Em dashes in copy. Invented numbers.

## 11. Adoption from the current code

Adopted in `apps/web`:

| Area | State |
| --- | --- |
| Color tokens | `bg`, `surface`, `raised`, `border`, `text`, `muted` in `tokens.ts`; `index.html` matches `bg` and `text` |
| Font stacks | `--font-mono` and `--font-prose` as in section 4; `--font-body` is gone |
| Font files | Both families bundled from `@fontsource` packages: Plex Mono 400, 400 italic, 500, 700 and Atkinson 400, 700. The build preloads Plex Mono 400 (`vite.config.ts`) |
| Borders | Every border and outline uses `--color-border`, except the plain stamp, which stays `muted` |
| Spacing | `--space-1` to `--space-9` and `--row` emitted; margin, padding, and gap reference them |
| Motion | `--dur-*` and `--ease-*` emitted; stamp, docket row, panel, stage rule, seat, and bubble use them |
| Navigation | Sticky header with the active section rule, a breadcrumb on a case file, and the sticky jump nav over the panels |
| Case list | Docket table with a hover tint and an accent rule on the hovered row |
| Tests | Section 3.4 is asserted row by row in `tokens.test.ts`; `a11y/check.ts` also checks `raised` |

Not yet built:

| Item | What is missing |
| --- | --- |
| Stamp, once per verdict | The stamp still animates on every mount of a case page. Section 8.2 wants it only when a verdict arrives live. |
| Tick flash | Specified in section 8.2, no code yet. |
| Type scale variables | Sizes in the CSS match section 4.1 but are literals, not `--text-*` variables. |

The charcoal ground changes the "near-black" wording in implementation plan L3-07; the plan text has not been changed.
