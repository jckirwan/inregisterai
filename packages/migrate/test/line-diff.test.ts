/** `plan.diff` and the diffs of a dry run are real unified diffs: git applies them and gets exactly the text the run would write. */
import { afterAll, describe, expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { unifiedDiff } from '../src/line-diff.ts';

const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function applied(before: string, after: string): string {
  const root = mkdtempSync(join(tmpdir(), 'migrate-diff-'));
  made.push(root);
  writeFileSync(join(root, 'a.ts'), before);
  writeFileSync(join(root, 'plan.diff'), unifiedDiff('a.ts', before, after));
  execFileSync('git', ['apply', 'plan.diff'], { cwd: root, stdio: 'pipe', env: { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir() } });
  return readFileSync(join(root, 'a.ts'), 'utf8');
}

const LINES = 'one\ntwo\nthree\nfour\nfive\nsix\n';

describe('the diff git can apply', () => {
  for (const [what, before, after] of [
    ['a change near the end of a file', LINES, LINES.replace('five', 'FIVE')],
    ['a change to the first line', LINES, LINES.replace('one', 'ONE')],
    ['a line added at the end', LINES, `${LINES}seven\n`],
    ['the last line taken out', LINES, LINES.replace('six\n', '')],
    ['a file with no newline at its end', LINES.slice(0, -1), LINES.slice(0, -1).replace('six', 'SIX')],
    ['a file with no newline at its end, changed higher up', LINES.slice(0, -1), LINES.slice(0, -1).replace('five', 'FIVE')],
    ['a newline added at the end', LINES.slice(0, -1), LINES],
    ['lines that end in CR and LF', LINES.replaceAll('\n', '\r\n'), LINES.replace('five', 'FIVE').replaceAll('\n', '\r\n')],
  ] as const) {
    test(what, () => expect(applied(before, after)).toBe(after));
  }
});
