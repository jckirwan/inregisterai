import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { readTokens } from './brand.ts';
import { colourOf, fullWords, screenOf, wordsOf } from './draft.ts';
import { colourCodemod, importLineFor, controlCodemod, readBrandStylesheet, tokenBlockCodemod, wordsCodemod } from './codemods.ts';
import type { Edit, Outcome } from './codemods.ts';
import type { FindingRow, FindingsFile } from './findings.ts';
import { isInside, ProjectError, projectFile, readProjectConfig, tokenFiles } from './project.ts';
import { writeInside } from './safe.ts';

export { projectFile } from './project.ts';

export interface FixOptions {
  readonly project: string;
  /**
   * Token CSS files or folders. Without them, the files `tokens.css` names in the project's `drift-scan.config.json` are read.
   * Colours are changed only when there are token files to read.
   */
  readonly tokens?: readonly string[];
  /** A words file. Words are changed only when this and `wordCall` are given. */
  readonly words?: string;
  /** The function the project reads words with, such as `word`. */
  readonly wordCall?: string;
  /** The module to import the word call from when a file does not import it yet, such as the generated `web/words.ts`. */
  readonly wordFrom?: string;
  /**
   * The generated brand stylesheet (`web/brands.css`). With it, a `:root` token block in the token files whose every setting
   * the stylesheet sets to the same value is replaced by an import of the stylesheet. The token files are read directly, so
   * this needs no finding: the scanner does not report a colour that defines a setting in a token file.
   */
  readonly brandCss?: string;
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
  /** The same, by kind of finding, so a person can see which switch would bring each in. */
  readonly untouchedKinds: Readonly<Record<string, number>>;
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
  const tokenPaths = tokenFiles(project, options.tokens ?? [], readProjectConfig(project));
  // The settings come from the files named, or else from the token files the project's scan config names.
  const tokens = tokenPaths.length === 0 ? undefined : readTokens(tokenPaths);
  const words = options.words === undefined ? undefined : (JSON.parse(readFileSync(resolve(options.words), 'utf8')) as Record<string, unknown>);
  const wordImport = options.wordCall === undefined || options.wordFrom === undefined ? undefined : importLineFor(options.wordCall, options.wordFrom);
  // Each file is read once. Codemods read the lines as earlier changes left them, so two findings on one line both apply.
  const original = new Map<string, readonly string[]>();
  const working = new Map<string, string[]>();
  const lines = (file: string): string[] | undefined => {
    if (!working.has(file)) {
      const path = projectFile(project, file);
      if (path === undefined) return undefined;
      const text = readFileSync(path, 'utf8').split('\n');
      original.set(file, text);
      working.set(file, [...text]);
    }
    return working.get(file);
  };
  type Entry = { edits: Map<number, string | null>; imports: Set<string>; findings: FindingRow[] };
  const byFile = new Map<string, Entry>();
  const leftAlone: { finding: FindingRow; reason: string }[] = [];
  let untouched = 0;
  const untouchedKinds: Record<string, number> = {};
  const apply = (file: string, outcome: { edits: readonly Edit[]; imports?: readonly string[] }, finding?: FindingRow): void => {
    const entry: Entry = byFile.get(file) ?? { edits: new Map(), imports: new Set(), findings: [] };
    const now = working.get(file) ?? [];
    for (const e of outcome.edits) {
      entry.edits.set(e.line, e.after);
      now[e.line - 1] = e.after ?? '';
    }
    for (const i of outcome.imports ?? []) entry.imports.add(i);
    if (finding !== undefined) entry.findings.push(finding);
    byFile.set(file, entry);
  };

  // The token blocks first, read from the token files themselves. A block swapped for the brand stylesheet clears any
  // finding still reported on its lines.
  const swapped = new Map<string, { from: number; to: number }[]>();
  const stylesheet = options.brandCss === undefined ? undefined : resolve(options.brandCss);
  if (stylesheet !== undefined && !existsSync(stylesheet)) throw new ProjectError(`There is no brand stylesheet at ${stylesheet}. Run generate on the definition first.`);
  if (stylesheet !== undefined && tokenPaths.length === 0) {
    throw new ProjectError('--brand-css needs the token files: give --tokens, or name them in "tokens.css" of drift-scan.config.json.');
  }
  const brand = stylesheet === undefined ? undefined : readBrandStylesheet(readFileSync(stylesheet, 'utf8'));
  const root = realpathSync(project);
  for (const path of tokenPaths) {
    const real = realpathSync(path);
    if (!isInside(root, real)) continue;
    const file = relative(root, real);
    const source = lines(file);
    if (source === undefined) continue;
    if (stylesheet === undefined || brand === undefined) {
      // Without the stylesheet nothing is swapped, but each token block says how it could be.
      source.forEach((line, i) => {
        if (/^\s*:root\s*\{/.test(line)) {
          leftAlone.push({ finding: { kind: 'typed-in-colour', file, line: i + 1, what: 'A token block.', instead: '' }, reason: 'A token block. To swap it for the generated brand stylesheet, give --brand-css.' });
        }
      });
      continue;
    }
    let from = relative(dirname(real), realpathSync(stylesheet));
    if (!from.startsWith('.')) from = `./${from}`;
    for (const block of tokenBlockCodemod(source, brand, from)) {
      if ('left' in block.outcome) {
        leftAlone.push({ finding: { kind: 'typed-in-colour', file, line: block.from, what: 'A token block.', instead: '' }, reason: block.outcome.left });
        continue;
      }
      apply(file, block.outcome);
      swapped.set(file, [...(swapped.get(file) ?? []), block]);
    }
  }

  // Findings are handled in file and line order.
  const ordered = [...findings.findings].sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
  for (const finding of ordered) {
    const source = lines(finding.file);
    if (swapped.get(finding.file)?.some(b => finding.line >= b.from && finding.line <= b.to) === true) {
      byFile.get(finding.file)?.findings.push(finding);
      continue;
    }
    let outcome: Outcome | undefined;
    if (finding.kind === 'typed-in-colour' && tokens !== undefined) {
      const colour = colourOf(finding);
      if (colour !== undefined && source !== undefined) outcome = colourCodemod(finding.file, source, finding.line, colour, tokens);
    } else if (finding.kind === 'typed-in-words' && words !== undefined && options.wordCall !== undefined) {
      const said = wordsOf(finding);
      if (said !== undefined && source !== undefined) {
        const text = fullWords(original.get(finding.file) ?? source, finding.line, said) ?? said;
        outcome = wordsCodemod(source, finding.line, text, words, { call: options.wordCall, importLine: wordImport, screen: screenOf(finding.file) });
      }
    } else if (finding.kind === 'hand-rolled-control' && source !== undefined) {
      const button = BUTTON.test(finding.what) ? options.button : undefined;
      const field = INPUT.test(finding.what) ? options.textField : undefined;
      const which = button ?? field;
      if (which !== undefined) outcome = controlCodemod(source, finding.line, button === undefined ? 'input' : 'button', { tag: which.tag, importLine: which.importLine });
    }
    if (outcome === undefined) {
      untouched++;
      untouchedKinds[finding.kind] = (untouchedKinds[finding.kind] ?? 0) + 1;
      continue;
    }
    if ('left' in outcome) {
      leftAlone.push({ finding, reason: outcome.left });
      continue;
    }
    apply(finding.file, outcome, finding);
  }

  const changes: FileChange[] = [...byFile].map(([file, entry]) => ({
    file,
    edits: [...entry.edits].sort((a, b) => a[0] - b[0]).map(([line, after]) => ({ line, after, before: original.get(file)?.[line - 1] ?? '' })),
    addedImports: [...entry.imports],
    findings: entry.findings,
  }));
  const expected = changes.flatMap(c => c.findings.flatMap(f => (f.key === undefined ? [] : [f.key])));
  return { changes, untouched, untouchedKinds, left: leftAlone, expected };
}

/** Writes the changes into the project. */
export function writeFixes(project: string, result: FixResult): void {
  for (const change of result.changes) {
    const path = projectFile(resolve(project), change.file);
    if (path === undefined) throw new ProjectError(`${change.file} is not a file inside the project, so nothing was written to it.`);
    const read = readFileSync(path, 'utf8').split('\n');
    const gone = new Set<number>();
    for (const e of change.edits) {
      if (e.after === null) gone.add(e.line - 1);
      else read[e.line - 1] = e.after;
    }
    const lines = read.filter((_, i) => !gone.has(i));
    if (change.addedImports.length > 0) {
      let last = -1;
      lines.forEach((l, i) => {
        if (/^\s*import\b/.test(l)) last = i;
      });
      // The last line of a multi-line import ends with `from '...'`; an import line is whole when it has a quote and a semicolon or `from`.
      while (last + 1 < lines.length && last >= 0 && !/['"];?\s*$/.test(lines[last] ?? '')) last++;
      lines.splice(last + 1, 0, ...change.addedImports);
    }
    // Written by the name the finding gave, so a link there is refused and not followed.
    writeInside(project, join(resolve(project), change.file), lines.join('\n'));
  }
}

/** The changes as a diff a person can read. */
export function formatDiff(result: FixResult): string {
  const out: string[] = [];
  for (const change of result.changes) {
    out.push(`--- ${change.file}`, `+++ ${change.file}`);
    for (const i of change.addedImports) out.push(`+ ${i}`);
    for (const e of change.edits) out.push(`@@ line ${e.line}`, `- ${e.before}`, ...(e.after === null ? [] : [`+ ${e.after}`]));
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
