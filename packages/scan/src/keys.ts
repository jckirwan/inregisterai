import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { folderOf } from './folders.ts';
import type { Finding } from './types.ts';

/** A finding with a key that survives unrelated edits, and the folder it counts under. */
export interface KeyedFinding extends Finding {
  /** 16 hex characters. Does not change when the code moves, only when the finding's own line or scope changes. */
  readonly key: string;
  readonly folder: string;
}

/** Only top-level declarations (no indent) are scopes, so a local `const x =` inside a component is not one. */
const DECLARATIONS: readonly RegExp[] = [
  /^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/,
  /^(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)/,
  /^(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=\n]+)?=/,
];

/** The name of the nearest function, component or class declared on or above the line, or `(file)` when none. */
export function scopeAt(lines: readonly string[], index: number): string {
  for (let i = Math.min(index, lines.length - 1); i >= 0; i--) {
    const line = lines[i] ?? '';
    for (const pattern of DECLARATIONS) {
      const name = pattern.exec(line)?.[1];
      if (name !== undefined) return name;
    }
  }
  return '(file)';
}

function snippetOf(line: string): string {
  return line.trim().replace(/\s+/g, ' ');
}

/**
 * Gives each finding a key: a hash of its kind, file, scope, the finding's own line with whitespace collapsed,
 * and an index that tells repeats of the same four apart by order. No line number goes in, so moving code
 * changes nothing. Throws an Error naming the file when a file cannot be read.
 */
export function withKeys(folder: string, findings: readonly Finding[], groupBy: string): KeyedFinding[] {
  const files = new Map<string, readonly string[]>();
  const seen = new Map<string, number>();
  return findings.map(finding => {
    let lines = files.get(finding.file);
    if (lines === undefined) {
      try {
        lines = readFileSync(join(folder, finding.file), 'utf8').split(/\r?\n/);
      } catch (problem) {
        throw new Error(`${finding.file} could not be read to make finding keys: ${problem instanceof Error ? problem.message : String(problem)}`);
      }
      files.set(finding.file, lines);
    }
    const at = finding.line - 1;
    const scope = scopeAt(lines, at);
    const snippet = snippetOf(lines[at] ?? '');
    const same = [finding.kind, finding.file, scope, snippet].join('\n');
    const index = seen.get(same) ?? 0;
    seen.set(same, index + 1);
    const key = createHash('sha256').update([same, String(index)].join('\n')).digest('hex').slice(0, 16);
    return { ...finding, key, folder: folderOf(finding.file, groupBy) };
  });
}
