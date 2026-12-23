import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { draftDefinition } from '../src/draft-definition.ts';
import { parseFindings } from '../src/findings.ts';
import { libraryUsesIn, matchUses, readMatches, swapTodo } from '../src/libraries.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});
function put(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'migrate-lib-'));
  made.push(root);
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
  return root;
}

const SOURCE = [
  "import { Button } from '@/components/ui/button';",
  "import { Dialog, DialogContent, type DialogProps } from '~/components/ui/dialog';",
  "import { Tabs, TabsList } from 'src/components/ui/tabs';",
  "import { Alert, Snackbar as Toast } from '@mui/material';",
  "import Chip from '@mui/material/Chip';",
  "import { DialogTitle } from '@mui/material';",
  "import { useState } from 'react';",
].join('\n');

describe('library uses', () => {
  const recipes = put({
    'dialog/recipe.json': JSON.stringify({ name: 'dialog', matches: [{ library: 'shadcn', component: 'Dialog', importFrom: '@/components/ui/dialog', parity: { visual: 27 } }, { library: 'mui', component: 'Dialog', importFrom: '@mui/material', parity: { visual: 58 } }] }),
    'tabs/recipe.json': JSON.stringify({ name: 'tabs', matches: [{ library: 'shadcn', component: 'Tabs', importFrom: '@/components/ui/tabs', parity: null }] }),
    'alert/recipe.json': JSON.stringify({ name: 'alert', matches: [{ library: 'mui', component: 'Alert', importFrom: '@mui/material/Alert', parity: null }] }),
    'mui-chip-variants/recipe.json': JSON.stringify({ name: 'mui-chip-variants', matches: [{ library: 'mui', component: 'Chip', importFrom: '@mui/material/Chip', parity: { visual: 1 } }] }),
    'none/recipe.json': JSON.stringify({ name: 'none' }),
  });
  for (const name of ['dialog', 'tabs', 'alert', 'mui-chip-variants']) {
    mkdirSync(join(recipes, name, 'blocks'), { recursive: true });
    writeFileSync(join(recipes, name, 'blocks', `${name}.json`), '{}');
  }
  const uses = libraryUsesIn('src/App.tsx', SOURCE);
  const swaps = matchUses(uses, readMatches(recipes));
  test('reads the matches of every recipe, and skips a recipe with none', () => {
    expect(readMatches(recipes).map(m => `${m.recipe}:${m.library}:${m.component}`).sort()).toEqual(['alert:mui:Alert', 'dialog:mui:Dialog', 'dialog:shadcn:Dialog', 'mui-chip-variants:mui:Chip', 'tabs:shadcn:Tabs']);
  });
  test('reads named, aliased, type and default imports, with any alias before components/ui', () => {
    expect(uses.map(u => `${u.library}:${u.name}`).sort()).toEqual(['mui:Alert', 'mui:Chip', 'mui:DialogTitle', 'mui:Snackbar', 'shadcn:Button', 'shadcn:Dialog', 'shadcn:DialogContent', 'shadcn:DialogProps', 'shadcn:Tabs', 'shadcn:TabsList']);
  });
  test('matches by module, by name, and a part goes with its whole', () => {
    const by = Object.fromEntries(swaps.map(s => [`${s.use.library}:${s.use.name}`, s.recipe]));
    expect(by['shadcn:Dialog']).toBe('dialog');
    expect(by['shadcn:DialogContent']).toBe('dialog');
    expect(by['mui:DialogTitle']).toBe('dialog');
    expect(by['mui:Chip']).toBe('mui-chip-variants');
    expect(by['mui:Alert']).toBe('alert');
    expect(by['shadcn:Button']).toBeUndefined();
    expect(by['mui:Snackbar']).toBeUndefined();
  });
  test('to-do items name the recipe, or say there is none, most uses first', () => {
    const items = swapTodo(swaps);
    expect(items[0]?.message).toMatch(/can be swapped for the recipe "dialog"/);
    expect(items.find(i => i.message.includes('no recipe yet'))?.message).toMatch(/Button \(shadcn\/ui\)/);
    expect(items.every(i => i.code === 'swap')).toBe(true);
  });
  test('a match with no card and no rule that rewrites is a use no recipe covers', () => {
    const real = readMatches(join(ROOT, 'recipes'));
    const of = (module: string, name: string) => swapTodo(matchUses(libraryUsesIn('a.tsx', `import { ${name} } from '${module}';`), real))[0];
    const skeleton = of('@/components/ui/skeleton', 'Skeleton');
    expect(skeleton?.message).toContain('no recipe yet');
    expect(skeleton?.fix).toContain('Not rewritten by the swap');
    expect(of('@/components/ui/textarea', 'Textarea')?.fix).toContain('Run migrate swap');
    expect(of('@/components/ui/dialog', 'Dialog')?.message).toContain('the recipe "dialog"');
  });
  test('draft puts them on the to-do list when given the recipes', () => {
    const project = put({ 'src/App.tsx': SOURCE });
    const out = join(put({}), 'draft');
    const result = draftDefinition(parseFindings(JSON.stringify({ formatVersion: 1, folder: 'x', findings: [] })), { project, out, recipes });
    expect(result.swaps).toBe(uses.length);
    expect(result.todo.some(t => t.code === 'swap' && t.message.includes('"dialog"'))).toBe(true);
    expect(readFileSync(join(out, 'TODO.md'), 'utf8')).toContain('Swap: ');
    const without = draftDefinition(parseFindings(JSON.stringify({ formatVersion: 1, folder: 'x', findings: [] })), { project, out: join(put({}), 'd2') });
    expect(without.swaps).toBe(0);
  });
  test('the real recipes map the common components', () => {
    const real = matchUses(libraryUsesIn('a.tsx', "import { Dialog } from '@/components/ui/dialog';\nimport { Select } from '@mui/material';"), readMatches(join(ROOT, 'recipes')));
    expect(real.map(r => r.recipe)).toEqual(['dialog', 'listbox-select']);
  });
});
