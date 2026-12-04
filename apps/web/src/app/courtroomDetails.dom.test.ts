import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { PUBLIC_DIR, readDetailsSource } from '../testing/courtroomDetailsData.js';

// Runs the courtroom page's own HUD script against its own markup in jsdom, with no three.js (the
// page then skips the 3D scene), to check the Details popup's behaviour without a browser:
// open and close, focus, tabs, following the stage, and live fields. Layout, the transition and
// the 3D scene are not covered here. Reduced motion is forced so nothing waits on a timer.

const page = readFileSync(join(PUBLIC_DIR, 'courtroom.html'), 'utf8');
const markup = page.slice(page.indexOf('<body>') + '<body>'.length, page.indexOf('<script src='));
const inline = /<script>([\s\S]*?)<\/script>/.exec(page)?.[1] ?? '';

const $ = (id: string): HTMLElement => {
  const node = document.getElementById(id);
  if (!node) throw new Error(`no #${id}`);
  return node;
};
const key = (target: EventTarget, k: string, init: KeyboardEventInit = {}): void => {
  target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...init }));
};
const tabs = (): HTMLElement[] => [...$('detTabs').querySelectorAll<HTMLElement>('[role=tab]')];
const selectedTab = (): string | undefined =>
  tabs().find((t) => t.getAttribute('aria-selected') === 'true')?.textContent ?? undefined;
const stage = (id: string): void =>
  document.querySelector<HTMLElement>(`.track button[data-s="${id}"]`)?.click();
const post = (data: unknown, source: Window | null = window): void => {
  window.dispatchEvent(new MessageEvent('message', { data, source }));
};
const isOpen = (): boolean => !$('detailsPanel').hidden;

describe('courtroom details popup behaviour', () => {
  beforeAll(() => {
    expect(inline.length).toBeGreaterThan(1000);
    document.body.innerHTML = markup;
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    // The page's own scripts, run as the page runs them. Both are this repo's static files.
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    (new Function(readDetailsSource()) as () => void)();
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    (new Function(inline) as () => void)();
    $('start').click();
  });

  it('starts closed', () => {
    expect(isOpen()).toBe(false);
    expect($('detailsBtn').getAttribute('aria-expanded')).toBe('false');
  });

  it('opens from its button on the current stage and moves focus inside', () => {
    $('detailsBtn').focus();
    $('detailsBtn').click();
    expect(isOpen()).toBe(true);
    expect($('detailsPanel').classList.contains('on')).toBe(true);
    expect($('detailsBtn').getAttribute('aria-expanded')).toBe('true');
    expect($('detTitle').textContent).toBe('Details: Defense');
    expect(tabs().map((t) => t.textContent)).toEqual(['Summary', 'Witness', 'Rules']);
    expect(selectedTab()).toBe('Summary');
    expect(document.activeElement).toBe(tabs()[0]);
    expect($('detBody').getAttribute('aria-labelledby')).toBe(tabs()[0]?.id);
    // With no live run attached the popup carries no source tags.
    expect($('detSrc').hidden).toBe(true);
    expect($('detSrc').textContent).toBe('');
    expect($('detailsPanel').querySelectorAll('.srctag:not([hidden])')).toHaveLength(0);
    expect($('detailsPanel').textContent).not.toMatch(/sample|worked example/i);
    expect($('detBody').textContent).toContain('admitted (differential)');
  });

  it('moves between tabs with the arrow keys without changing the stage', () => {
    key(tabs()[0]!, 'ArrowRight');
    expect(selectedTab()).toBe('Witness');
    expect(document.activeElement).toBe(tabs()[1]);
    expect(tabs().map((t) => t.tabIndex)).toEqual([-1, 0, -1]);
    expect($('detTitle').textContent).toBe('Details: Defense');
    expect($('detBody').querySelector('pre')?.textContent).toContain('witness<Params>');
    expect($('detBody').querySelectorAll('button.dcopy').length).toBe(2);
    key(tabs()[1]!, 'End');
    expect(selectedTab()).toBe('Rules');
    key(tabs()[2]!, 'ArrowRight');
    expect(selectedTab()).toBe('Summary');
    key(tabs()[0]!, 'ArrowLeft');
    expect(selectedTab()).toBe('Rules');
    key(tabs()[2]!, 'Home');
    expect(selectedTab()).toBe('Summary');
  });

  it('follows the stage without closing, and shows only the tabs that stage has', () => {
    stage('remedy');
    expect(isOpen()).toBe(true);
    expect($('detTitle').textContent).toBe('Details: Remedy');
    expect(tabs().map((t) => t.textContent)).toEqual(['Summary', 'Diff']);
    tabs()[1]!.click();
    expect(selectedTab()).toBe('Diff');
    const lines = [...$('detBody').querySelectorAll('pre span')];
    const added = lines.filter((l) => l.classList.contains('add'));
    const removed = lines.filter((l) => l.classList.contains('del'));
    expect(removed).toHaveLength(1);
    expect(added.length).toBeGreaterThan(1);
    // Colour is not the only sign: the gutter characters stay in the text.
    expect(added.every((l) => l.textContent?.startsWith('+'))).toBe(true);
    expect(removed.every((l) => l.textContent?.startsWith('-'))).toBe(true);
    expect(lines.filter((l) => l.classList.contains('hh'))).toHaveLength(2);
    expect(lines.some((l) => l.classList.contains('fh') && l.textContent?.startsWith('+++ '))).toBe(
      true,
    );
    // The chosen tab is kept where the next stage has it, and falls back where it does not.
    stage('verify');
    expect(selectedTab()).toBe('Summary');
    stage('remedy');
    expect(selectedTab()).toBe('Diff');
  });

  it('lets the arrow keys drive the trial when the focus is outside the popup', () => {
    $('next').focus();
    key($('next'), 'ArrowRight');
    expect(isOpen()).toBe(true);
    expect($('detTitle').textContent).toBe('Details: Verify');
  });

  it('closes on Escape and returns focus to its button', () => {
    tabs()[0]!.focus();
    key(tabs()[0]!, 'Escape');
    expect(isOpen()).toBe(false);
    expect($('detailsPanel').classList.contains('on')).toBe(false);
    expect($('detailsBtn').getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe($('detailsBtn'));
  });

  it('toggles with D, and gives way to the other panels', () => {
    key(document.body, 'd');
    expect(isOpen()).toBe(true);
    key(document.body, 'D');
    expect(isOpen()).toBe(false);
    key(document.body, 'd');
    key(document.body, 'c');
    expect(isOpen()).toBe(false);
    expect($('castPanel').hidden).toBe(false);
    key(document.body, 'd');
    expect($('castPanel').hidden).toBe(true);
    expect(isOpen()).toBe(true);
    $('detailsPanel').querySelector<HTMLElement>('[data-close]')?.click();
    expect(isOpen()).toBe(false);
  });

  it('leaves browser shortcuts alone, so Ctrl+C can copy selected code', () => {
    key(document.body, 'd');
    key($('detBody'), 'c', { ctrlKey: true });
    expect(isOpen()).toBe(true);
    expect($('castPanel').hidden).toBe(true);
    key(document.body, 'd', { metaKey: true });
    expect(isOpen()).toBe(true);
  });

  it('prefers live fields, tags both sources, and writes hostile values as text', () => {
    const hostile = '<img src=x onerror="window.__pwned = 1">';
    post({
      type: 'affidavit-courtroom',
      action: 'details',
      caseId: 'case-live-1',
      details: {
        defense: {
          witnessId: hostile,
          rulings: [['exhibit-witness-009', 'passes', 'fails', '2 of 2 parameters', 'admitted']],
          notAKey: 'ignored',
          __proto__: { polluted: 'yes' },
        },
        nowhere: { x: 'y' },
      },
    });
    stage('defense');
    expect(isOpen()).toBe(true);
    const body = $('detBody');
    expect($('detSrc').hidden).toBe(true);
    expect($('detSub').textContent).toContain('case-live-1');
    expect($('detSub').textContent).toContain('Values sent by this run are tagged.');
    expect(body.textContent).toContain(hostile);
    expect($('detailsPanel').querySelector('img')).toBeNull();
    expect((window as unknown as { __pwned?: number }).__pwned).toBeUndefined();
    expect(body.textContent).toContain('exhibit-witness-009');
    expect(body.textContent).not.toContain('admitted (differential)');
    expect(body.textContent).not.toContain('ignored');
    const tags = [...body.querySelectorAll('.srctag')].map((t) => t.textContent);
    // Only what the run sent is tagged; nothing on the page is called a sample.
    expect(tags.length).toBeGreaterThan(0);
    expect(tags.every((t) => t === 'this run')).toBe(true);
    // The witness code is not in the event stream, so it carries no "this run" tag.
    tabs()[1]!.click();
    expect(body.querySelectorAll('.srctag')).toHaveLength(0);
    // A stage the run sent nothing for says so, and tags nothing.
    stage('map');
    expect($('detSrc').hidden).toBe(true);
    expect(body.querySelectorAll('.srctag')).toHaveLength(0);
    expect($('detSub').textContent).toContain('Nothing from case case-live-1');
    expect($('detailsPanel').textContent).not.toMatch(/sample|worked example/i);
  });

  it('ignores details that do not come from the embedding app', () => {
    stage('defense');
    post(
      {
        type: 'affidavit-courtroom',
        action: 'details',
        caseId: 'case-live-1',
        details: { defense: { witnessId: 'from-elsewhere' } },
      },
      null,
    );
    expect($('detBody').textContent).not.toContain('from-elsewhere');
  });

  it('drops the live fields of one case when another case takes the stage', () => {
    post({ type: 'affidavit-courtroom', action: 'stage', stage: 'defense', caseId: 'case-live-2' });
    tabs()[0]!.click();
    expect($('detBody').textContent).not.toContain('exhibit-witness-009');
    expect($('detSub').textContent).toContain('case-live-2');
    expect($('detBody').querySelectorAll('.srctag')).toHaveLength(0);
  });
});
