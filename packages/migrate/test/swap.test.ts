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
    expect(after).toBe(['export const A = () => (', '  <div>', '    <ir-button emphasis="secondary" leading="normal" density="compact" disabled="true" submits="true" label={"Save"} />', '  </div>', ');', ''].join('\n'));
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
    expect(after.split('\n').filter(l => l.trim() !== '')).toEqual(['export const A = () => (', '  <ir-button emphasis="quiet" leading="normal" submits="true" label={"Go"} />', ');']);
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

describe('layout: MUI Stack becomes stack or row, with the gap from the site\'s own theme', () => {
  const THEME = "import { createTheme } from '@mui/material/styles';\nexport const theme = createTheme({ spacing: 8 });\n";
  const BRAND = ['--space-1: 4px;', '--space-2: 8px;', '--space-3: 12px;', '--space-4: 16px;', '--space-5: 24px;'].join('\n');
  const layout = (files: Record<string, string>, brand: string | undefined = BRAND) => {
    const project = put({ ...files });
    const css = put({ 'brand.css': brand ?? '' });
    const plan = planSwaps(project, matches, brand === undefined ? undefined : { brand: [join(css, 'brand.css')] });
    writeFixes(project, plan);
    return { plan, read: (f: string) => readFileSync(join(project, f), 'utf8') };
  };
  const STACK = (props: string, inner = '<span>a</span>') => ["import { Stack } from '@mui/material';", `export const A = () => <Stack${props}>${inner}</Stack>;`, ''].join('\n');

  test('a row with spacing reads the site\'s theme spacing and finds the brand step of that size', () => {
    const { read } = layout({ 'src/theme.ts': THEME, 'src/A.tsx': STACK(' direction="row" spacing={2} alignItems="center" justifyContent="space-between"') });
    expect(read('src/A.tsx')).toContain('<ir-row gap="4" align="center" spread="apart"><span>a</span></ir-row>');
    expect(read('src/A.tsx')).not.toContain('@mui/material');
  });
  test('a stack with no spacing has no gap, and the atom has a gap of its own, so it needs a brand step of 0px', () => {
    const none = layout({ 'src/theme.ts': THEME, 'src/A.tsx': STACK('') });
    expect(none.read('src/A.tsx')).toContain('<Stack>');
    expect(none.plan.leftUses[0]?.reason).toContain('0px');
    const zero = layout({ 'src/theme.ts': THEME, 'src/A.tsx': STACK('') }, `${BRAND}\n--space-0: 0px;`);
    expect(zero.read('src/A.tsx')).toContain('<ir-stack gap="0"><span>a</span></ir-stack>');
  });
  test('without the site writing its own spacing, nothing is guessed from MUI\'s default', () => {
    const { plan, read } = layout({ 'src/A.tsx': STACK(' spacing={2}') });
    expect(read('src/A.tsx')).toContain('<Stack spacing={2}>');
    expect(plan.leftUses[0]?.reason).toContain('spacing');
  });
  test('a spacing with no brand step of that size is left alone', () => {
    const { plan } = layout({ 'src/theme.ts': THEME, 'src/A.tsx': STACK(' spacing={7}') });
    expect(plan.changes).toEqual([]);
    expect(plan.leftUses[0]?.reason).toContain('56px');
  });
  test('a reversed direction, a responsive value, sx and a divider are left alone', () => {
    for (const props of [' direction="row-reverse"', ' spacing={{ xs: 1, sm: 2 }}', ' sx={{ p: 1 }}', ' divider={<hr />}', ' useFlexGap']) {
      const { plan } = layout({ 'src/theme.ts': THEME, 'src/A.tsx': STACK(props) });
      expect(plan.changes).toEqual([]);
      expect(plan.leftUses.length).toBe(1);
    }
  });
  test('Box and Grid are left alone with the reason, never rewritten', () => {
    const src = ["import { Box, Grid } from '@mui/material';", 'export const A = () => <Box><Grid container>x</Grid></Box>;', ''].join('\n');
    const { plan, read } = layout({ 'src/theme.ts': THEME, 'src/A.tsx': src });
    expect(read('src/A.tsx')).toBe(src);
    expect(plan.leftUses.map(l => l.name)).toEqual(['Box', 'Grid']);
    expect(plan.leftUses[0]?.reason).toContain('no atom');
  });
  test('only plain step names are written: a brand setting with odd characters gives no step', () => {
    const { plan } = layout({ 'src/theme.ts': THEME, 'src/A.tsx': STACK(' spacing={1}') }, '--space-1": 8px;\n--space-x: 8px;\n--space-9"><script>: 8px;');
    expect(plan.changes).toEqual([]);
  });
});

describe('a layout rule is read only when every name in it is plain', () => {
  const body = { tag: 'ir-row', attributes: {} };
  const good = { tag: 'ir-stack', attributes: {}, choose: { prop: 'direction', whenAbsent: 'column', values: { row: body, column: { tag: 'ir-stack', attributes: {} } } } };
  test('a choice reads', () => expect(readSwapRule(good)?.choose?.values['row']?.tag).toBe('ir-row'));
  test.each([
    { ...good, choose: { ...good.choose, prop: 'dir ection' } },
    { ...good, choose: { ...good.choose, values: { row: { tag: 'ir-row"><x', attributes: {} } } } },
    { ...good, choose: { ...good.choose, whenAbsent: 'a b' } },
    { ...good, attributes: { spacing: { to: 'gap', scale: 'px per step"' } } },
  ])('a rule with %j is dropped', rule => expect(readSwapRule(rule)).toBeUndefined());
  test('a leave-alone reason is words, not markup', () => {
    expect(readSwapRule({ leave: 'Plain words.' })?.leave).toBe('Plain words.');
    expect(readSwapRule({ leave: 'x'.repeat(400) })).toBeUndefined();
  });
});
