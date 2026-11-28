// High-contrast technical terminal on a deep charcoal ground, off-white type, one green accent,
// monospace record. DESIGN.md at the repo root is the source of truth for every value here.
// Every text and border pairing is checked against WCAG AA in tokens.test.ts.

export const TOKENS = {
  color: {
    // A deep warm charcoal, not true black: pure black behind off-white type halates and tires
    // the eye over a long record. Still dark enough to keep every ratio above AA.
    bg: '#0b0d0c',
    surface: '#121614',
    // Bubbles and the active stage cell: anything that floats above a panel.
    raised: '#1b211d',
    // Panel outlines, control boundaries and row separators. Clears 3:1 on every ground.
    border: '#6b766e',
    text: '#e4e1da',
    muted: '#a4aaa4',
    accent: '#3ddc84',
    focus: '#3ddc84',
    warn: '#e0b04a',
    // Trial terminal (L3-13): data colors and one hue per agent. All are light enough to pass
    // AA as text on every ground; the two *-bg tokens are row grounds for diff lines.
    'term-amber': '#f5a623',
    'term-pos': '#5fd68a',
    'term-neg': '#ff7a6b',
    'term-cyan': '#62c6e8',
    'term-violet': '#b9a2f5',
    'term-yellow': '#e8d06a',
    'term-add-bg': '#10291b',
    'term-del-bg': '#321614',
  },
  font: {
    mono: "'IBM Plex Mono', ui-monospace, 'Cascadia Mono', 'SF Mono', Menlo, Consolas, monospace",
    prose: "'Atkinson Hyperlegible Next', ui-sans-serif, system-ui, sans-serif",
  },
  // 4px base with 2px and 6px half steps for table cells.
  space: {
    1: '0.125rem',
    2: '0.25rem',
    3: '0.375rem',
    4: '0.5rem',
    5: '0.75rem',
    6: '1rem',
    7: '1.5rem',
    8: '2rem',
    9: '3rem',
  },
  // One terminal line. 20px rather than 18px: a dense table is still a dense table, but the
  // extra 2px keeps a long record from reading as a wall.
  row: '1.25rem',
  duration: {
    instant: '80ms',
    fast: '140ms',
    base: '240ms',
    slow: '420ms',
    stamp: '180ms',
    tick: '600ms',
  },
  ease: {
    out: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
    in: 'cubic-bezier(0.6, 0, 0.9, 0.3)',
    // A small overshoot for things that arrive and want to be noticed: the stamp, a panel.
    spring: 'cubic-bezier(0.34, 1.4, 0.64, 1)',
    linear: 'linear',
    blink: 'steps(1, end)',
  },
  stamp: {
    borderWidth: '1px',
  },
} as const;

/** CSS custom properties plus the reduced-motion rule every animated view must respect. */
export function toCssVariables(): string {
  const lines: string[] = [];
  for (const [name, value] of Object.entries(TOKENS.color))
    lines.push(`  --color-${name}: ${value};`);
  lines.push(`  --font-mono: ${TOKENS.font.mono};`);
  lines.push(`  --font-prose: ${TOKENS.font.prose};`);
  for (const [name, value] of Object.entries(TOKENS.space))
    lines.push(`  --space-${name}: ${value};`);
  lines.push(`  --row: ${TOKENS.row};`);
  for (const [name, value] of Object.entries(TOKENS.duration))
    lines.push(`  --dur-${name}: ${value};`);
  for (const [name, value] of Object.entries(TOKENS.ease))
    lines.push(`  --ease-${name}: ${value};`);
  lines.push(`  --stamp-border-width: ${TOKENS.stamp.borderWidth};`);
  return [
    ':root {',
    ...lines,
    '}',
    '@media (prefers-reduced-motion: reduce) {',
    '  *, *::before, *::after {',
    '    animation-duration: 0.01ms !important;',
    '    animation-iteration-count: 1 !important;',
    '    transition-duration: 0.01ms !important;',
    '    scroll-behavior: auto !important;',
    '  }',
    '}',
  ].join('\n');
}
