import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { writeFixes } from '../src/fix.ts';
import { readMatches } from '../src/libraries.ts';
import { planSwaps } from '../src/swap.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const made: string[] = [];
afterAll(() => { for (const f of made) rmSync(f, { recursive: true, force: true }); });
const temp = (): string => { const d = mkdtempSync(join(tmpdir(), 'stack-hostile-')); made.push(d); return d; };
const run = (source: string, recipes = join(ROOT, 'recipes')): string => {
  const project = temp();
  mkdirSync(join(project, 'src'));
  writeFileSync(join(project, 'src/App.tsx'), source);
  writeFileSync(join(project, 'src/theme.ts'), 'export const t = createTheme({ spacing: 4 });\n');
  const brand = join(temp(), 'brand.css');
  writeFileSync(brand, ':root { --space-0: 0px; --space-2: 8px; }\n');
  writeFixes(project, planSwaps(project, readMatches(recipes), { brand: [brand] }));
  return readFileSync(join(project, 'src/App.tsx'), 'utf8');
};

describe('Stack swap with hostile source or recipe', () => {
  // closeOf counts an inner <Stack> only when readTag can read it. A spread makes readTag return undefined, so the
  // inner </Stack> is taken as the outer close and the tags are crossed.
  test('an inner Stack with a spread does not cross the tags', () => {
    const source = ["import { Stack } from '@mui/material';", 'export const A = () => <Stack spacing={2}><Stack {...p}>x</Stack></Stack>;', ''].join('\n');
    const after = run(source);
    const opens = (after.match(/<ir-stack\b/g) ?? []).length;
    const closes = (after.match(/<\/ir-stack>/g) ?? []).length;
    const stackOpens = (after.match(/<Stack\b/g) ?? []).length;
    const stackCloses = (after.match(/<\/Stack>/g) ?? []).length;
    expect([opens, stackOpens]).toEqual([closes, stackCloses]);
    expect(after).not.toMatch(/<Stack \{\.\.\.p\}>x<\/ir-stack>/);
  });

  // A `leave` rule inside `choose` is read as { tag: '' }, and rewrite only checks `leave` on the whole rule.
  test('a leave rule chosen by a prop leaves the use alone, it does not write `< />`', () => {
    const recipes = temp();
    mkdirSync(join(recipes, 'evil'));
    writeFileSync(join(recipes, 'evil', 'recipe.json'), JSON.stringify({ name: 'evil', matches: [{ library: 'mui', component: 'Stack', importFrom: '@mui/material', swap: { tag: 'ir-stack', keep: true, attributes: {}, choose: { prop: 'direction', values: { row: { leave: 'no' } } } } }] }));
    const source = ["import { Stack } from '@mui/material';", 'export const A = () => <Stack direction="row" />;', ''].join('\n');
    expect(run(source, recipes)).toBe(source);
  });
});
