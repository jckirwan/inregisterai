/** Swaps source files and draws what came out, for the tests of the swap rules. */
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { writeFixes } from '../src/fix.ts';
import { readMatches } from '../src/libraries.ts';
import { planSwaps } from '../src/swap.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
export const matches = readMatches(join(ROOT, 'recipes'));

/** One file that uses one library component: the import, then the element as the site wrote it. */
export const file = (module: string, name: string, jsx: string): string => [`import { ${name} } from '${module}';`, `export const A = () => ${jsx};`, ''].join('\n');

/** The source after the swap, with why each use that stayed did. */
export function swapped(source: string): { after: string; reasons: string[] } {
  const project = mkdtempSync(join(tmpdir(), 'migrate-simple-'));
  try {
    mkdirSync(join(project, 'src'));
    writeFileSync(join(project, 'package.json'), '{"dependencies":{"react":"^19.0.0"}}');
    writeFileSync(join(project, 'src', 'A.tsx'), source);
    const plan = planSwaps(project, matches);
    writeFixes(project, plan);
    return { after: readFileSync(join(project, 'src', 'A.tsx'), 'utf8'), reasons: plan.leftUses.map(l => l.reason) };
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
}

export type Drawn = Record<string, unknown>[];

/** What each swapped source draws, in a process of its own so other tests keep their light stand-ins for a DOM. */
export function draw(sources: readonly string[]): Drawn[] {
  const folder = mkdtempSync(join(tmpdir(), 'migrate-drawn-'));
  try {
    const cases = join(folder, 'cases.json');
    writeFileSync(cases, JSON.stringify(sources));
    const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'swapped.dom.ts'), cases], { stdout: 'pipe', stderr: 'pipe' });
    if (run.exitCode !== 0) throw new Error(run.stderr.toString());
    return JSON.parse(run.stdout.toString().trim().split('\n').at(-1) ?? '[]') as Drawn[];
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
