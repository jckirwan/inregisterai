/** The scanner's findings.json, read as a contract. The only thing this package knows of the scanner. */

import { redact } from './address.ts';

export const SUPPORTED_FORMAT_VERSION = 1;

export type FindingKind =
  | 'hand-rolled-control'
  | 'typed-in-colour'
  | 'typed-in-words'
  | 'hand-written-call'
  | 'likely-copy'
  | 'accessibility-gap'
  | 'overrides'
  | 'hand-rolled-overlay'
  | 'hand-rolled-behaviour'
  | 'local-ui-state'
  | 'hand-formatted-value';

export interface FindingRow {
  readonly kind: FindingKind;
  readonly file: string;
  readonly line: number;
  readonly what: string;
  readonly instead: string;
  /** Stable key, present when the scan wrote one. */
  readonly key?: string;
}

export interface FindingsFile {
  /** The scanned folder, as the scan was given it. */
  readonly folder: string;
  readonly findings: readonly FindingRow[];
}

export class FindingsError extends Error {}

const KINDS: readonly string[] = [
  'hand-rolled-control',
  'typed-in-colour',
  'typed-in-words',
  'hand-written-call',
  'likely-copy',
  'accessibility-gap',
  'overrides',
  'hand-rolled-overlay',
  'hand-rolled-behaviour',
  'local-ui-state',
  'hand-formatted-value',
];

/** Reads the text of a findings.json. Refuses, in plain words, anything it cannot trust. */
export function parseFindings(text: string): FindingsFile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new FindingsError('This is not JSON. Give the findings.json that a scan wrote.');
  }
  if (typeof data !== 'object' || data === null) throw new FindingsError('This is not a findings file.');
  const file = data as Record<string, unknown>;
  if (file.formatVersion !== SUPPORTED_FORMAT_VERSION) {
    throw new FindingsError(
      `This findings file has format version ${String(file.formatVersion)}. This tool reads version ${SUPPORTED_FORMAT_VERSION}.`,
    );
  }
  if (!Array.isArray(file.findings)) throw new FindingsError('The findings file has no list of findings.');
  const findings: FindingRow[] = [];
  for (const row of file.findings as unknown[]) {
    const r = row as Record<string, unknown> | null;
    const ok =
      typeof r === 'object' &&
      r !== null &&
      typeof r.kind === 'string' &&
      KINDS.includes(r.kind) &&
      typeof r.file === 'string' &&
      typeof r.line === 'number' &&
      typeof r.what === 'string' &&
      typeof r.instead === 'string';
    if (!ok) throw new FindingsError('A finding is missing its kind, file, line, what or instead.');
    const found = r as unknown as FindingRow;
    // An address with a password or a key in it is never carried into what is written, even from an older scan.
    findings.push(found.kind === 'hand-written-call' ? { ...found, what: redact(found.what) } : found);
  }
  return { folder: typeof file.folder === 'string' ? file.folder : '', findings };
}
