import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Test helper for public/courtroom/details.js, a classic script that sets
// window.AffidavitDetails. A test runs the script itself, the way the courtroom page does, then
// reads the result with installedDetails(). Running it is left to the test files on purpose: the
// source hygiene test keeps code execution from strings out of every non-test file in src.

export interface DetailItem {
  fact?: string;
  label?: string;
  value?: string;
  note?: string;
  table?: string;
  caption?: string;
  cols?: string[];
  rows?: string[][];
  code?: string;
  diff?: string;
  title?: string;
  text?: string;
}

export interface DetailTab {
  tab: string;
  name: string;
  items: DetailItem[];
}

export interface DetailsData {
  caseId: string;
  exhibits: { id: string; kind: string; author: string; state: string }[];
  ballots: { jurorId: string; lens: string; question: string; vote: string; cites: string[] }[];
  verdictCites: string[];
  stages: Record<string, { tabs: DetailTab[] }>;
}

export const PUBLIC_DIR = join(import.meta.dirname, '..', '..', 'public');
export const DETAILS_PATH = join(PUBLIC_DIR, 'courtroom', 'details.js');

export function readDetailsSource(): string {
  return readFileSync(DETAILS_PATH, 'utf8');
}

/** What the script left on window. Throws when no test has run it yet. */
export function installedDetails(): DetailsData {
  const data = (window as unknown as { AffidavitDetails?: DetailsData }).AffidavitDetails;
  if (!data) throw new Error('courtroom/details.js did not set window.AffidavitDetails');
  return data;
}

/** The key an item answers to when a live run sends a replacement, if it has one. */
export function itemKey(item: DetailItem): string | undefined {
  return item.fact ?? item.table ?? item.code ?? item.diff;
}

export function stageItems(data: DetailsData, stage: string): DetailItem[] {
  return (data.stages[stage]?.tabs ?? []).flatMap((t) => t.items);
}
