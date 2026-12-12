import { readFileSync } from 'node:fs';
import type { KeyedFinding } from './keys.ts';
import { FINDING_KINDS } from './types.ts';
import type { FindingKind } from './types.ts';

/** Today's drift, written down so a later scan can tell new drift from old. */
export interface Baseline {
  readonly version: 1;
  /** The `--group-by` the counts were made with. A ratchet uses it, so the counts compare. */
  readonly groupBy: string;
  readonly counts: Readonly<Record<string, Readonly<Partial<Record<FindingKind, number>>>>>;
  /** Every finding's key, sorted. */
  readonly keys: readonly string[];
}

/** The baseline file is missing, unreadable or the wrong shape. The message says which, and names the file. */
export class BaselineError extends Error {
  override readonly name = 'BaselineError';
}

export interface Rise {
  readonly folder: string;
  readonly kind: FindingKind;
  readonly was: number;
  readonly now: number;
}

export interface Comparison {
  /** Findings whose key the baseline does not hold, in the order given. */
  readonly newFindings: KeyedFinding[];
  /** Folder and kind counts that went up. */
  readonly risen: Rise[];
  /** How many fewer findings there are than the baseline held, or 0. */
  readonly fewer: number;
  readonly passed: boolean;
}

function countsOf(findings: readonly KeyedFinding[]): Record<string, Partial<Record<FindingKind, number>>> {
  const counts: Record<string, Partial<Record<FindingKind, number>>> = {};
  for (const finding of findings) {
    const folder = (counts[finding.folder] ??= {});
    folder[finding.kind] = (folder[finding.kind] ?? 0) + 1;
  }
  return counts;
}

export function makeBaseline(findings: readonly KeyedFinding[], groupBy: string): Baseline {
  const counts = countsOf(findings);
  const sortedCounts: Record<string, Partial<Record<FindingKind, number>>> = {};
  for (const folder of Object.keys(counts).sort()) {
    const row: Partial<Record<FindingKind, number>> = {};
    for (const kind of FINDING_KINDS) {
      const n = counts[folder]?.[kind];
      if (n !== undefined && n > 0) row[kind] = n;
    }
    sortedCounts[folder] = row;
  }
  return { version: 1, groupBy, counts: sortedCounts, keys: [...new Set(findings.map(finding => finding.key))].sort() };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function readBaseline(file: string): Baseline {
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    throw new BaselineError(`There is no baseline file at ${file}. Write one first with --write-baseline ${file}.`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new BaselineError(`${file} is not valid JSON, so it cannot be used as a baseline. Write it again with --write-baseline.`);
  }
  const wrong = (why: string): never => {
    throw new BaselineError(`${file} is not a baseline this version can read: ${why}. Write it again with --write-baseline.`);
  };
  if (!isRecord(parsed)) return wrong('it is not an object');
  if (parsed['version'] !== 1) return wrong('its version is not 1');
  const { groupBy, counts, keys } = parsed;
  if (typeof groupBy !== 'string') return wrong('groupBy must be text');
  if (!Array.isArray(keys) || !keys.every(key => typeof key === 'string')) return wrong('keys must be a list of text');
  if (!isRecord(counts)) return wrong('counts must be an object');
  for (const row of Object.values(counts)) {
    if (!isRecord(row)) return wrong('each folder in counts must be an object');
    for (const [kind, n] of Object.entries(row)) {
      if (!(FINDING_KINDS as readonly string[]).includes(kind) || typeof n !== 'number') return wrong(`counts holds "${kind}", which is not a kind with a number`);
    }
  }
  return { version: 1, groupBy, counts: counts as Baseline['counts'], keys: keys as string[] };
}

/** Strict: new drift is any key the baseline does not hold, or any folder and kind count that went up. */
export function compare(baseline: Baseline, findings: readonly KeyedFinding[]): Comparison {
  const known = new Set(baseline.keys);
  const newFindings = findings.filter(finding => !known.has(finding.key));
  const now = countsOf(findings);
  const risen: Rise[] = [];
  for (const folder of Object.keys(now).sort()) {
    for (const kind of FINDING_KINDS) {
      const count = now[folder]?.[kind] ?? 0;
      const was = baseline.counts[folder]?.[kind] ?? 0;
      if (count > was) risen.push({ folder, kind, was, now: count });
    }
  }
  const before = Object.values(baseline.counts).reduce((sum, row) => sum + Object.values(row).reduce((a, n) => a + (n ?? 0), 0), 0);
  const fewer = Math.max(0, before - findings.length);
  return { newFindings, risen, fewer, passed: newFindings.length === 0 && risen.length === 0 };
}
