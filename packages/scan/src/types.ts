import type { ColourGroup } from './colour.ts';
import type { ResolvedConfig } from './config.ts';
import type { CopyPair } from './copies.ts';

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

export const FINDING_KINDS: readonly FindingKind[] = [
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

/** A host rule that restyles a shared piece or sets a brand setting, kept on purpose and written down. */
export interface AllowedOverride {
  readonly file: string;
  readonly line: number;
  /** The selector, tag or class it was found under. */
  readonly selector: string;
  /** The reason given in the settings file. */
  readonly reason: string;
}

/** One thing the scanner found. */
export interface Finding {
  readonly kind: FindingKind;
  /** Relative to the scanned folder. */
  readonly file: string;
  readonly line: number;
  /** One plain sentence saying what was found. */
  readonly what: string;
  /** One plain sentence saying what to use instead, naming the block or call where possible. */
  readonly instead: string;
}

/** A file the scan could not fully use, with the plain reason. */
export interface CoverageNote {
  readonly file: string;
  /** The ecosystem the file was taken to be, such as `Angular` or `Blade (Laravel)`. */
  readonly ecosystem: string;
  readonly reason: string;
}

/**
 * What the scan understood. A scan that read nothing, or read a file badly, says so here and does not leave a bare zero.
 */
export interface Coverage {
  /** Files read, by ecosystem. */
  readonly read: readonly { readonly ecosystem: string; readonly files: number }[];
  /** Files that were read, but where something was not understood, so a count of zero or low there may be wrong. */
  readonly lowConfidence: readonly CoverageNote[];
  /** Files that were found and not read at all. */
  readonly skipped: readonly CoverageNote[];
}

export interface ScanResult {
  readonly folder: string;
  readonly filesRead: number;
  /** What was read, what was read with doubt, and what was not read. */
  readonly coverage: Coverage;
  readonly findings: readonly Finding[];
  readonly counts: Readonly<Record<Finding['kind'], number>>;
  /** Of all the controls and sections found on screen, the share that come from the shared list (0 to 1). */
  readonly fromSharedList: number;
  /** Distinct colours typed in, and how many groups of near-identical ones there are. */
  readonly colours: { readonly distinct: number; readonly nearIdenticalGroups: number };
  /** Host rules the settings keep on purpose. They are not findings. Left out when there are none. */
  readonly allowedOverrides?: readonly AllowedOverride[];
  /** The tools seen reaching a backend, such as `axios`. Left out when none is seen. */
  readonly apiTools?: readonly string[];
}

/** One entry of the shared list. */
export interface SharedEntry {
  readonly name: string;
  readonly purpose: string;
  readonly level: string;
  /** Where to import it from, for example `@acme/ui`. Advice names it when it is there. */
  readonly importPath?: string;
  /** The composites it places, when the shared list says so. A composite that holds another is the larger one. */
  readonly holds?: readonly string[];
}

/** One call from the contract, so a hand-written call can be matched to it. */
export interface KnownCall {
  readonly name: string;
  readonly method: string;
  readonly path: string;
  /** The hook or function that makes the call, for example `useGetPlansQuery`. */
  readonly hook?: string;
}

/** Extra knowledge that makes the advice more exact. All of it is optional. */
export interface ScanOptions {
  /** Brand settings by name, for example `{ "--color-action": "#2447F9" }`. */
  readonly settings?: Readonly<Record<string, string>>;
  /** Settings among them that hold only a default the brand files do not set. On a tie, a setting the brand files set wins. */
  readonly defaults?: readonly string[];
  readonly calls?: readonly KnownCall[];
  /** Every rule of the scan. With none, the default preset rules are used with the list, settings and calls given. */
  readonly config?: ResolvedConfig;
  /** The definition folder, as an absolute path, when the scan reads one. Its brand files and registered blocks are left out of the colour and copy findings. */
  readonly definition?: string;
}

/** A button built by hand, with enough about it to draw it in the report. */
export interface ButtonSeen {
  readonly file: string;
  readonly line: number;
  /** How it was made, for example `<div> with a click handler`. */
  readonly how: string;
  readonly label: string;
  readonly classes: readonly string[];
  /** The styles the scanner could read for it, as CSS property and value. */
  readonly style: Readonly<Record<string, string>>;
}

/** Everything `scan` returns, plus the detail the health report draws. */
export interface ScanDetail extends ScanResult {
  /** How many uses of the shared list were found on screen. */
  readonly sharedUses: number;
  /** How many controls and sections were built by hand. */
  readonly builtByHand: number;
  readonly buttons: readonly ButtonSeen[];
  readonly colourGroups: readonly ColourGroup[];
  readonly copies: readonly CopyPair[];
}
