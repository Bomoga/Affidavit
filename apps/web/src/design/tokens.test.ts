import { describe, expect, it } from 'vitest';
import { contrastRatio } from './contrast.js';
import { TOKENS, toCssVariables } from './tokens.js';

const AA_TEXT = 4.5;
const AA_NON_TEXT = 3;

describe('contrastRatio', () => {
  it('returns 21 for black on white and 1 for identical colors', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#123456', '#123456')).toBeCloseTo(1, 5);
  });

  it('is symmetric', () => {
    expect(contrastRatio('#0b0d0c', '#3ddc84')).toBeCloseTo(
      contrastRatio('#3ddc84', '#0b0d0c'),
      10,
    );
  });

  it('rejects malformed colors', () => {
    expect(() => contrastRatio('green', '#000000')).toThrow();
  });
});

describe('case-file palette meets WCAG AA', () => {
  const bgs = [TOKENS.color.bg, TOKENS.color.surface, TOKENS.color.raised] as const;
  const c = TOKENS.color;

  // The contrast table in DESIGN.md section 3.4, to two decimals. A token that is not asserted
  // here is not a token: change the value, and this table and DESIGN.md change with it.
  const table: readonly (readonly [keyof typeof c, number, number, number])[] = [
    ['text', 14.93, 13.98, 12.55],
    ['muted', 8.23, 7.7, 6.92],
    ['accent', 10.93, 10.23, 9.18],
    ['warn', 9.73, 9.11, 8.17],
    ['term-amber', 9.62, 9.01, 8.08],
    ['term-pos', 10.65, 9.97, 8.95],
    ['term-neg', 7.66, 7.17, 6.43],
    ['term-cyan', 9.99, 9.35, 8.4],
    ['term-violet', 8.87, 8.3, 7.45],
    ['term-yellow', 12.68, 11.87, 10.66],
    ['border', 4.12, 3.86, 3.46],
  ];

  it.each(table)('%s matches the documented ratios and clears its floor', (name, ...ratios) => {
    const floor = name === 'border' ? AA_NON_TEXT : AA_TEXT;
    bgs.forEach((bg, i) => {
      const ratio = contrastRatio(c[name], bg);
      expect(ratio).toBeCloseTo(ratios[i] ?? 0, 2);
      expect(ratio).toBeGreaterThanOrEqual(floor);
    });
  });

  it('keeps diff rows readable on their tinted grounds', () => {
    expect(contrastRatio(c.text, c['term-add-bg'])).toBeCloseTo(11.87, 2);
    expect(contrastRatio(c.text, c['term-del-bg'])).toBeCloseTo(12.76, 2);
    expect(contrastRatio(c['term-pos'], c['term-add-bg'])).toBeCloseTo(8.47, 2);
    expect(contrastRatio(c['term-neg'], c['term-del-bg'])).toBeCloseTo(6.54, 2);
  });

  it('separates regions with a border, never with a surface alone', () => {
    // Surfaces sit within 1.3:1 of the ground on purpose, so they cannot carry a boundary.
    expect(contrastRatio(c.surface, c.bg)).toBeLessThan(1.3);
    expect(contrastRatio(c.raised, c.bg)).toBeLessThan(1.3);
  });

  it('keeps primary text readable on every background', () => {
    for (const bg of bgs)
      expect(contrastRatio(TOKENS.color.text, bg)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it('keeps muted text readable on every background', () => {
    for (const bg of bgs)
      expect(contrastRatio(TOKENS.color.muted, bg)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it('keeps the green accent readable as text on every background', () => {
    for (const bg of bgs)
      expect(contrastRatio(TOKENS.color.accent, bg)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it('keeps the stamp outline and focus ring visible as non-text UI', () => {
    for (const bg of bgs) {
      expect(contrastRatio(TOKENS.color.accent, bg)).toBeGreaterThanOrEqual(AA_NON_TEXT);
      expect(contrastRatio(TOKENS.color.focus, bg)).toBeGreaterThanOrEqual(AA_NON_TEXT);
    }
  });

  it('keeps the escalation color readable as text', () => {
    for (const bg of bgs)
      expect(contrastRatio(TOKENS.color.warn, bg)).toBeGreaterThanOrEqual(AA_TEXT);
  });
});

describe('case-file aesthetic', () => {
  it('uses a deep charcoal ground and off-white type', () => {
    // Charcoal rather than pure black: black behind off-white type halates over a long record.
    expect(TOKENS.color.bg).toBe('#0b0d0c');
    expect(contrastRatio(TOKENS.color.text, '#ffffff')).toBeLessThan(1.35);
  });

  it('uses a monospace stack for the record and a separate prose face', () => {
    expect(TOKENS.font.mono).toMatch(/^'IBM Plex Mono', .*monospace$/);
    expect(TOKENS.font.prose).toMatch(/^'Atkinson Hyperlegible Next', .*sans-serif$/);
  });

  it('names none of the banned default faces in any stack', () => {
    for (const stack of Object.values(TOKENS.font))
      expect(stack).not.toMatch(/\b(Inter|Roboto|Arial|Helvetica)\b/i);
  });

  it('keeps the spacing scale ascending on a 2px grid', () => {
    const px = Object.values(TOKENS.space).map((v) => parseFloat(v) * 16);
    expect(px).toEqual([2, 4, 6, 8, 12, 16, 24, 32, 48]);
  });

  it('exposes every token as a CSS custom property and honors reduced motion', () => {
    const css = toCssVariables();
    for (const name of Object.keys(TOKENS.color)) expect(css).toContain(`--color-${name}:`);
    for (const name of Object.keys(TOKENS.space)) expect(css).toContain(`--space-${name}:`);
    for (const name of Object.keys(TOKENS.duration)) expect(css).toContain(`--dur-${name}:`);
    for (const name of Object.keys(TOKENS.ease)) expect(css).toContain(`--ease-${name}:`);
    expect(css).toContain('--font-mono:');
    expect(css).toContain('--font-prose:');
    expect(css).toContain('--row:');
    expect(css).toContain('prefers-reduced-motion: reduce');
  });
});
