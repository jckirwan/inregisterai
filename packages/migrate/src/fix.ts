import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { readTokens } from './brand.ts';
import { colourOf, wordsOf } from './draft.ts';
import { colourCodemod, controlCodemod, wordsCodemod } from './codemods.ts';
import type { Edit, Outcome } from './codemods.ts';
import type { FindingRow, FindingsFile } from './findings.ts';
import { filesUnder, isCss, isInside, ProjectError } from './project.ts';

/** The real path of a project file, or undefined when it is missing or its real path is outside the project. A findings file names files by path, so a `..` or a link out is never followed. */
export function projectFile(project: string, file: string): string | undefined {
  const path = join(project, file);
  if (!existsSync(path)) return undefined;
  const real = realpathSync(path);
  return isInside(realpathSync(project), real) && real !== realpathSync(project) ? real : undefined;
}

export interface FixOptions {
  readonly project: string;
  /** Token CSS files or folders. Colours are changed only when one is given. */
  readonly tokens?: readonly string[];
  /** A words file. Words are changed only when this and `wordCall` are given. */
  readonly words?: string;
  /** The function the project reads words with, such as `word`. */
  readonly wordCall?: string;
  /** The shared button and text field tags. A control is changed only when its tag is given. */
  readonly button?: { readonly tag: string; readonly importLine?: string };
  readonly textField?: { readonly tag: string; readonly importLine?: string };
}

export interface FileChange {
  readonly file: string;
  readonly edits: readonly (Edit & { readonly before: string })[];
  readonly addedImports: readonly string[];
  /** The findings these edits clear. */
  readonly findings: readonly FindingRow[];
}

export interface FixResult {
  readonly changes: readonly FileChange[];
  /** Findings no codemod looked at: there was no codemod for them, or none was switched on. */
  readonly untouched: number;
  /** Findings a codemod looked at and left alone, with the reason. */
  readonly left: readonly { readonly finding: FindingRow; readonly reason: string }[];
  /** The keys the changes should clear. A re-scan confirms them. */
  readonly expected: readonly string[];
}

const BUTTON = /^A button built by hand: <button>\.$/;
const INPUT = /^A text input built by hand\.$/;

/** Works out every change, without writing anything. */
export function planFixes(findings: FindingsFile, options: FixOptions): FixResult {
  const project = resolve(options.project);
  if (!existsSync(project)) throw new ProjectError(`There is no project folder at ${project}.`);
  const tokens = options.tokens === undefined ? undefined : readTokens(options.tokens.flatMap(p => filesUnder(resolve(p), isCss)));
  const words = options.words === undefined ? undefined : (JSON.parse(readFileSync(resolve(options.words), 'utf8')) as Record<string, unknown>);
  const sources = new Map<string, string[]>();
  const lines = (file: string): string[] | undefined => {
    if (!sources.has(file)) {
      const path = projectFile(project, file);
      if (path === undefined) return undefined;
      sources.set(file, readFileSync(path, 'utf8').split('\n'));
    }
    return sources.get(file);
  };
  type Entry = { edits: Map<number, string>; before: Map<number, string>; imports: Set<string>; findings: FindingRow[] };
  const byFile = new Map<string, Entry>();
  const leftAlone: { finding: FindingRow; reason: string }[] = [];
  let untouched = 0;

  // Findings are handled in file and line order, and each codemod reads the lines as they are on disk.
  const ordered = [...findings.findings].sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
  for (const finding of ordered) {
    const source = lines(finding.file);
    let outcome: Outcome | undefined;
    if (finding.kind === 'typed-in-colour' && tokens !== undefined) {
      const colour = colourOf(finding);
      if (colour !== undefined && source !== undefined) outcome = colourCodemod(finding.file, source, finding.line, colour, tokens);
    } else if (finding.kind === 'typed-in-words' && words !== undefined && options.wordCall !== undefined) {
      const text = wordsOf(finding);
      if (text !== undefined && source !== undefined) outcome = wordsCodemod(source, finding.line, text, words, options.wordCall);
    } else if (finding.kind === 'hand-rolled-control' && source !== undefined) {
      const button = BUTTON.test(finding.what) ? options.button : undefined;
      const field = INPUT.test(finding.what) ? options.textField : undefined;
      const which = button ?? field;
      if (which !== undefined) outcome = controlCodemod(source, finding.line, button === undefined ? 'input' : 'button', { tag: which.tag, importLine: which.importLine });
    }
    if (outcome === undefined) {
      untouched++;
      continue;
    }
    if ('left' in outcome) {
      leftAlone.push({ finding, reason: outcome.left });
      continue;
    }
    const entry: Entry = byFile.get(finding.file) ?? { edits: new Map(), before: new Map(), imports: new Set(), findings: [] };
    // Two findings may touch one line. The second reads the original line, so it is left alone rather than risk a clash.
    // The same colour twice on a line gives the same edit, which is not a clash.
    if (outcome.edits.some(e => entry.edits.has(e.line) && entry.edits.get(e.line) !== e.after)) {
      leftAlone.push({ finding, reason: 'Another change already touches this line. Run again after writing.' });
      continue;
    }
    for (const e of outcome.edits) {
      entry.edits.set(e.line, e.after);
      entry.before.set(e.line, source?.[e.line - 1] ?? '');
    }
    for (const i of outcome.imports ?? []) entry.imports.add(i);
    entry.findings.push(finding);
    byFile.set(finding.file, entry);
  }

  const changes: FileChange[] = [...byFile].map(([file, entry]) => ({
    file,
    edits: [...entry.edits].sort((a, b) => a[0] - b[0]).map(([line, after]) => ({ line, after, before: entry.before.get(line) ?? '' })),
    addedImports: [...entry.imports],
    findings: entry.findings,
  }));
  const expected = changes.flatMap(c => c.findings.flatMap(f => (f.key === undefined ? [] : [f.key])));
  return { changes, untouched, left: leftAlone, expected };
}

/** Writes the changes into the project. */
export function writeFixes(project: string, result: FixResult): void {
  for (const change of result.changes) {
    const path = projectFile(resolve(project), change.file);
    if (path === undefined) throw new ProjectError(`${change.file} is not a file inside the project, so nothing was written to it.`);
    const lines = readFileSync(path, 'utf8').split('\n');
    for (const e of change.edits) lines[e.line - 1] = e.after;
    if (change.addedImports.length > 0) {
      let last = -1;
      lines.forEach((l, i) => {
        if (/^\s*import\b/.test(l)) last = i;
      });
      // The last line of a multi-line import ends with `from '...'`; an import line is whole when it has a quote and a semicolon or `from`.
      while (last + 1 < lines.length && last >= 0 && !/['"];?\s*$/.test(lines[last] ?? '')) last++;
      lines.splice(last + 1, 0, ...change.addedImports);
    }
    writeFileSync(path, lines.join('\n'));
  }
}

/** The changes as a diff a person can read. */
export function formatDiff(result: FixResult): string {
  const out: string[] = [];
  for (const change of result.changes) {
    out.push(`--- ${change.file}`, `+++ ${change.file}`);
    for (const i of change.addedImports) out.push(`+ ${i}`);
    for (const e of change.edits) out.push(`@@ line ${e.line}`, `- ${e.before}`, `+ ${e.after}`);
    out.push('');
  }
  return out.join('\n');
}

/** Compares a scan before and after. A finding is cleared when its key is gone. */
export function verifyCleared(before: FindingsFile, after: FindingsFile, expected: readonly string[]): { cleared: string[]; stillThere: string[]; unexpected: number; keyless: boolean } {
  const keysAfter = new Set(after.findings.flatMap(f => (f.key === undefined ? [] : [f.key])));
  const keysBefore = new Set(before.findings.flatMap(f => (f.key === undefined ? [] : [f.key])));
  return {
    cleared: expected.filter(k => !keysAfter.has(k)),
    stillThere: expected.filter(k => keysAfter.has(k)),
    unexpected: [...keysBefore].filter(k => !keysAfter.has(k) && !expected.includes(k)).length,
    keyless: before.findings.length > 0 && keysBefore.size === 0,
  };
}
