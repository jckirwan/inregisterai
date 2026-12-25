/** A repository is not trusted: it must not choose what the run writes, or what it runs. */
import { afterAll, describe, expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { writeFixes } from '../src/fix.ts';
import type { FixResult } from '../src/fix.ts';
import { runGuided } from '../src/guided.ts';
import { findProgram, writeInside } from '../src/safe.ts';
import { uncommitted } from '../src/site.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const made: string[] = [];
const temp = (): string => {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'hostile ')));
  made.push(folder);
  return folder;
};
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function put(root: string, files: Record<string, string>): void {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
}
const program = (path: string, marker: string): void => {
  put(dirname(path), { [path.slice(dirname(path).length + 1)]: `#!/bin/sh\necho ran >> '${marker}'\ncat\n` });
  chmodSync(path, 0o755);
};
const git = (root: string, ...args: string[]): void => void execFileSync('git', ['-c', 'user.name=a', '-c', 'user.email=a@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: root, stdio: 'ignore' });

function repo(files: Record<string, string>): string {
  const root = temp();
  put(root, files);
  git(root, 'init', '-q');
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'start');
  return root;
}

describe('writing', () => {
  test('a new file and a changed file are written whole, with no temporary file left', () => {
    const root = temp();
    writeInside(root, join(root, 'a', 'b', 'c.txt'), 'one');
    writeInside(root, join(root, 'a', 'b', 'c.txt'), 'two');
    expect(readFileSync(join(root, 'a', 'b', 'c.txt'), 'utf8')).toBe('two');
    expect(readdirSync(join(root, 'a', 'b'))).toEqual(['c.txt']);
  });

  test('keeps the mode of the file it replaces', () => {
    const root = temp();
    put(root, { 'run.sh': 'a' });
    chmodSync(join(root, 'run.sh'), 0o755);
    writeInside(root, join(root, 'run.sh'), 'b');
    expect(statSync(join(root, 'run.sh')).mode & 0o777).toBe(0o755);
  });

  test('a linked file, a linked folder that leads out, and a path outside are refused', () => {
    const root = temp();
    const outside = temp();
    put(outside, { 'mine.txt': 'mine' });
    put(root, { 'kept.txt': 'kept' });
    symlinkSync(join(outside, 'mine.txt'), join(root, 'linked.txt'));
    symlinkSync(join(root, 'kept.txt'), join(root, 'within.txt'));
    symlinkSync(join(outside, 'not-there.txt'), join(root, 'dangling.txt'));
    symlinkSync(outside, join(root, 'folder'));
    for (const name of ['linked.txt', 'within.txt', 'dangling.txt', 'folder/mine.txt', 'folder/new/x.txt', '../x.txt'])
      expect(() => writeInside(root, join(root, name), 'theirs')).toThrow();
    expect(readFileSync(join(outside, 'mine.txt'), 'utf8')).toBe('mine');
    expect(readFileSync(join(root, 'kept.txt'), 'utf8')).toBe('kept');
    expect(readdirSync(outside)).toEqual(['mine.txt']);
  });

  test('writeFixes writes through no link', () => {
    const root = temp();
    put(root, { 'real.ts': 'a\n' });
    symlinkSync(join(root, 'real.ts'), join(root, 'link.ts'));
    const result: FixResult = { changes: [{ file: 'link.ts', edits: [{ line: 1, after: 'b', before: 'a' }], addedImports: [], findings: [] }], untouched: 0, untouchedKinds: {}, left: [], expected: [] };
    expect(() => writeFixes(root, result)).toThrow();
    expect(readFileSync(join(root, 'real.ts'), 'utf8')).toBe('a\n');
  });
});

/** A scanned site with one finding the run would fix, so it writes its reports. */
function scanned(extra: Record<string, string> = {}): string {
  const root = repo({ '.gitignore': 'node_modules\ndrift-scan\n', 'package.json': '{}\n', 'src/index.css': ':root {\n  --primary: #1d4ed8;\n}\n', 'src/a.tsx': "export const A = () => <main style={{ color: '#1d4ed8' }} />;\n", ...extra });
  put(root, { 'drift-scan/findings.json': JSON.stringify({ formatVersion: 1, folder: 'src', findings: [] }) });
  const later = new Date(Date.now() + 5000);
  utimesSync(join(root, 'drift-scan', 'findings.json'), later, later);
  return root;
}
const run = (root: string, extra: Partial<Parameters<typeof runGuided>[0]> = {}) => runGuided({ root, recipes: join(ROOT, 'recipes'), say: () => {}, ...extra });

describe('the run', () => {
  for (const name of ['plan.diff', 'left-to-do.md']) {
    test(`does not write ${name} through a link`, async () => {
      const root = scanned();
      const outside = temp();
      put(outside, { 'mine.txt': 'mine' });
      symlinkSync(join(outside, 'mine.txt'), join(root, 'drift-scan', name));
      await expect(run(root)).rejects.toThrow(/link/);
      expect(readFileSync(join(outside, 'mine.txt'), 'utf8')).toBe('mine');
    });
  }

  test('does not write through a linked drift-scan folder', async () => {
    const root = scanned();
    const outside = temp();
    put(outside, { 'findings.json': readFileSync(join(root, 'drift-scan', 'findings.json'), 'utf8') });
    const later = new Date(Date.now() + 5000);
    utimesSync(join(outside, 'findings.json'), later, later);
    rmSync(join(root, 'drift-scan'), { recursive: true });
    symlinkSync(outside, join(root, 'drift-scan'));
    await expect(run(root)).rejects.toThrow(/outside/);
    expect(readdirSync(outside)).toEqual(['findings.json']);
  });

  test("runs nothing of the site's before the yes", async () => {
    const root = scanned({ 'vendor/inregister/library/library.json': '{}\n', 'src/main.tsx': "import '@inregister/release/web/ir-atoms.css';\nimport './inregister/web/brands.css';\nimport { registeredBlocks, blockTag } from '@inregister/release';\nfor (const [name, element] of registeredBlocks()) customElements.define(blockTag(name), element);\n", 'src/b.tsx': "import { Button } from '@/components/ui/button';\n\nexport const B = () => <Button>Go</Button>;\n" });
    const marker = join(temp(), 'ran');
    put(root, { 'node_modules/@inregisterai/scan/dist/cli.js': `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'ran');\n` });
    program(join(root, 'node_modules', '.bin', 'git'), marker);
    program(join(root, 'git'), marker);
    const path = process.env['PATH'];
    process.env['PATH'] = ['.', '', join(root, 'node_modules', '.bin'), root, path].join(delimiter);
    try {
      // A change to make, so git is asked about it and the question is asked.
      let asked = 0;
      await run(root, { swap: true });
      await run(root, { swap: true, ask: async () => (asked++, 'n') });
      expect(asked).toBe(1);
    } finally {
      process.env['PATH'] = path;
    }
    expect(existsSync(marker)).toBe(false);
  });
});

describe('programs and git', () => {
  test('a program is found on absolute PATH entries only, and never inside the project', () => {
    const root = temp();
    const bin = temp();
    program(join(root, 'bin', 'tool'), join(root, 'ran'));
    symlinkSync(join(root, 'bin'), join(bin, 'linked'));
    const path = process.env['PATH'];
    process.env['PATH'] = ['.', 'bin', join(root, 'bin'), join(bin, 'linked')].join(delimiter);
    try {
      expect(findProgram('tool', root)).toBeUndefined();
      program(join(bin, 'tool'), join(root, 'ran'));
      process.env['PATH'] = [join(root, 'bin'), bin].join(delimiter);
      expect(findProgram('tool', root)).toBe(join(bin, 'tool'));
    } finally {
      process.env['PATH'] = path;
    }
  });

  test("the repository's own git config runs nothing on status", () => {
    const marker = join(temp(), 'ran');
    const root = repo({ 'a.tsx': 'a\n', 'b.tsx': 'b\n', '.gitattributes': 'a.tsx filter=clean\nb.tsx filter=proc.ess\n' });
    const evil = join(temp(), 'evil');
    program(evil, marker);
    for (const [key, value] of [['core.fsmonitor', evil], ['filter.clean.clean', evil], ['filter.clean.required', 'true'], ['filter.proc.ess.process', evil]]) git(root, 'config', key!, value!);
    program(join(root, '.git', 'hooks', 'post-index-change'), marker);
    // Same size, new time: git must read the file to know whether it changed.
    const later = new Date(Date.now() + 5000);
    for (const file of ['a.tsx', 'b.tsx']) utimesSync(join(root, file), later, later);
    expect(uncommitted(root, ['a.tsx', 'b.tsx'])).toEqual([]);
    expect(existsSync(marker)).toBe(false);
    writeFileSync(join(root, 'a.tsx'), 'changed\n');
    expect(uncommitted(root, ['a.tsx', 'b.tsx'])).toEqual(['a.tsx']);
  });
});
