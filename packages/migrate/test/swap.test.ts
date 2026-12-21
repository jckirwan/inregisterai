import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { formatDiff, writeFixes } from '../src/fix.ts';
import { readMatches, readSwapRule } from '../src/libraries.ts';
import { planSwaps } from '../src/swap.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});
function put(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'migrate-swap-'));
  made.push(root);
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
  return root;
}

const matches = readMatches(join(ROOT, 'recipes'));
const run = (source: string) => {
  const project = put({ 'src/App.tsx': source });
  const plan = planSwaps(project, matches);
  writeFixes(project, plan);
  return { plan, after: readFileSync(join(project, 'src/App.tsx'), 'utf8') };
};

describe('swap codemod', () => {
  test('reads the rule from the recipes, as data', () => {
    expect(matches.find(m => m.library === 'shadcn' && m.component === 'Button')?.swap?.tag).toBe('ir-button');
    expect(matches.find(m => m.library === 'mui' && m.component === 'Button')?.swap?.attributes['variant']?.whenAbsent).toBe('text');
    // A bare element does not read a variant by name, so the variant's own settings are what is written.
    expect(matches.find(m => m.library === 'shadcn' && m.component === 'Button')?.swap?.attributes['variant']?.looks?.['outline']).toEqual({ emphasis: 'secondary', leading: 'normal' });
  });
  test('a shadcn button whose every prop maps becomes the atom, and its import goes', () => {
    const { after, plan } = run(["import { Button } from '@/components/ui/button';", 'export const A = () => (', '  <div>', '    <Button variant="outline" size="sm" disabled>Save</Button>', '  </div>', ');', ''].join('\n'));
    expect(after).toBe(['export const A = () => (', '  <div>', '    <ir-button emphasis="secondary" leading="normal" density="compact" disabled label={"Save"} />', '  </div>', ');', ''].join('\n'));
    expect(plan.leftUses).toEqual([]);
    expect(formatDiff(plan)).toContain('<ir-button emphasis="secondary"');
  });
  test('a word from a call stays the call, and a MUI button with no variant takes the text look', () => {
    const { after } = run(["import { Button } from '@mui/material';", "import { word } from './words';", 'export const A = () => <Button>{word("save")}</Button>;', ''].join('\n'));
    expect(after).toContain('<ir-button emphasis="quiet" shadow="none" leading="loose" label={word("save")} />');
    expect(after).not.toContain("from '@mui/material'");
  });
  test('a multi-line element keeps the lines around it', () => {
    const { after } = run(["import { Button } from '@/components/ui/button';", 'export const A = () => (', '  <Button', '    variant="ghost"', '  >', '    Go', '  </Button>', ');', ''].join('\n'));
    expect(after.split('\n').filter(l => l.trim() !== '')).toEqual(['export const A = () => (', '  <ir-button emphasis="quiet" leading="normal" label={"Go"} />', ');']);
  });
  test('classes, sx, handlers and spreads stay: nothing is written, and each says why', () => {
    const source = ["import { Button } from '@/components/ui/button';", 'export const A = () => (', '  <>', '    <Button className={cn("a")}>A</Button>', '    <Button onClick={go}>B</Button>', '    <Button {...rest}>C</Button>', '    <Button variant="weird">D</Button>', '  </>', ');', ''].join('\n');
    const { after, plan } = run(source);
    expect(after).toBe(source);
    expect(plan.changes).toEqual([]);
    expect(plan.leftUses.map(l => l.reason)).toEqual([
      expect.stringContaining('Classes and sx stay'),
      expect.stringContaining('onClick'),
      expect.stringContaining('could not be read'),
      expect.stringContaining('variant'),
    ]);
  });
  test('a button handed props by an asChild parent is left alone', () => {
    const source = ["import { Button } from '@/components/ui/button';", 'export const A = () => <DialogTrigger asChild><Button variant="outline">Open</Button></DialogTrigger>;', ''].join('\n');
    const { after, plan } = run(source);
    expect(after).toBe(source);
    expect(plan.leftUses[0]?.reason).toContain('asChild');
  });
  test('the import stays while the name is still used', () => {
    const { after } = run(["import { Button, buttonVariants } from '@/components/ui/button';", 'const c = buttonVariants();', 'export const A = () => <Button>Go</Button>;', ''].join('\n'));
    expect(after).toContain("import { buttonVariants } from '@/components/ui/button';");
  });
  test('words with quotes are written as a JSON string, never raw', () => {
    const { after } = run(["import { Button } from '@/components/ui/button';", 'export const A = () => <Button>Say "hi" now</Button>;', ''].join('\n'));
    expect(after).toContain('label={"Say \\"hi\\" now"}');
  });
});

describe('a rule in recipe.json is read only when every name in it is plain', () => {
  const good = { tag: 'ir-button', text: 'label', attributes: { variant: { to: 'variant', values: { a: 'b' } } } };
  test('plain names pass', () => expect(readSwapRule(good)?.tag).toBe('ir-button'));
  test.each([
    { ...good, tag: 'ir-button"><script' },
    { ...good, text: 'la bel' },
    { ...good, attributes: { 'x y': { to: 'variant' } } },
    { ...good, attributes: { variant: { to: 'v"x' } } },
    { ...good, attributes: { variant: { to: 'v', values: { a: 'b" onload="x' } } } },
    { ...good, attributes: { variant: { to: 'v', whenAbsent: 'a b' } } },
    { ...good, attributes: { variant: { to: 'variant', values: { a: 'b' }, variant: true } } },
  ])('a rule with %j is dropped', rule => expect(readSwapRule(rule)).toBeUndefined());
});

describe('local state beside a library component is drafted as a state key', () => {
  test('an open value gets a draft key, a plain counter does not, and a file with no library component is skipped', async () => {
    const { localValuesIn, stateTodo } = await import('../src/libraries.ts');
    const src = ["import { Dialog } from '@/components/ui/dialog';", 'const [open, setOpen] = useState(false);', 'const [count, setCount] = useState(0);', 'const [selectedTab, setSelectedTab] = React.useState("a");'].join('\n');
    const found = localValuesIn('src/ui/Settings Panel.tsx', src);
    expect(found.map(v => `${v.name}:${v.key}`)).toEqual(['open:settings-panel.open', 'selectedTab:settings-panel.selected-tab']);
    expect(localValuesIn('src/Plain.tsx', 'const [open, setOpen] = useState(false);')).toEqual([]);
    const item = stateTodo(found)[0];
    expect(item?.code).toBe('state');
    expect(item?.message).toContain('"settings-panel.open"');
  });
});
