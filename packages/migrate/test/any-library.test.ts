import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { draftDefinition } from '../src/draft-definition.ts';
import { parseFindings } from '../src/findings.ts';
import { writeFixes } from '../src/fix.ts';
import { importsIn } from '../src/imports.ts';
import { leftToDo } from '../src/left-to-do.ts';
import { libraryUsesIn, matchUses, readMatches, swapTodo } from '../src/libraries.ts';
import { planSwaps } from '../src/swap.ts';
import { templateUsesIn } from '../src/templates.ts';

const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});
function put(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'migrate-any-'));
  made.push(root);
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
  return root;
}
const recipe = (name: string, ...matches: object[]): string => JSON.stringify({ name, matches: matches.map(one => ({ parity: null, ...one })) });
const noFindings = () => parseFindings(JSON.stringify({ formatVersion: 1, folder: 'x', findings: [] }));

const BUTTON = { tag: 'ir-button', text: 'label', requires: ['label'], attributes: { kind: { to: 'emphasis', values: { main: 'primary', plain: 'quiet' } }, off: { to: 'disabled', flag: true } } };
const recipes = put({
  'acme/acme-button/recipe.json': recipe('acme-button', { library: 'acme', libraryName: 'Acme UI', component: 'Button', importFrom: '@acme/ui', swap: BUTTON }),
  'acme/acme-button/blocks/looks.json': '{}',
  'acme/acme-card/recipe.json': recipe('acme-card', {
    library: 'acme',
    component: 'Card',
    importFrom: '@acme/ui',
    swap: { tag: 'ir-card', keep: true, attributes: {}, parts: { 'Card.Title': { tag: 'ir-heading', text: 'text', set: { rank: '3' }, attributes: {} } } },
  }),
  'acme/acme-fold/recipe.json': recipe('acme-fold', {
    library: 'acme',
    component: 'Fold.Root',
    importFrom: '@acme/fold',
    swap: { tag: 'ir-disclosure', keep: true, attributes: {}, only: ['Fold.Trigger', 'Fold.Body'], parts: { 'Fold.Trigger': { tag: 'div', text: 'label', lift: 'label', attributes: {} }, 'Fold.Body': { tag: 'div', keep: true, attributes: {} } } },
  }),
  'acme/acme-tabs/recipe.json': recipe('acme-tabs', { library: 'acme', component: 'Tabs', importFrom: '@acme/ui', swap: { leave: 'Tabs are written by hand.' } }),
  'acme/acme-stack/recipe.json': recipe('acme-stack', { library: 'acme', component: 'Stack', importFrom: '@acme/ui', swap: { tag: 'ir-stack', keep: true, attributes: { spacing: { to: 'gap', scale: 'spacing' } } } }),
  'plain-kit/recipe.json': recipe('plain-kit', { library: 'plain', component: 'DatePicker', importFrom: 'plain-kit/es/date-picker', swap: { tag: 'ir-text', text: 'text', attributes: {} } }),
  // Two libraries of one vendor in one package, told apart by the component.
  'acme-pro/pro-grid/recipe.json': recipe('pro-grid', { library: 'acme-pro', libraryName: 'Acme Pro', component: 'Grid', importFrom: '@acme/ui' }),
  'acme-pro/pro-grid/blocks/pro-grid.json': '{}',
  'blade/blade-button/recipe.json': recipe('blade-button', { library: 'blade-kit', component: 'Button', tag: 'x-kit::button' }),
  'blade/blade-button/blocks/blade-button.json': '{}',
});
const matches = readMatches(recipes);
const SITE = { react: 19, server: false } as const;
function swap(source: string): { text: string; left: string[] } {
  const project = put({ 'src/App.tsx': source });
  const plan = planSwaps(project, matches, SITE);
  writeFixes(project, plan);
  return { text: readFileSync(join(project, 'src/App.tsx'), 'utf8'), left: plan.leftUses.map(l => `${l.name}: ${l.reason}`) };
}
const names = (source: string): string[] => libraryUsesIn('a.tsx', source, matches).map(u => `${u.library}:${u.name}${u.local === undefined ? '' : ` as ${u.local}`}`).sort();

describe('a library is what a recipe names', () => {
  test('a folder of recipes one level deeper is read, and any card in blocks counts', () => {
    expect(matches.find(m => m.recipe === 'acme-button')).toMatchObject({ folder: 'acme/acme-button', card: true, library: 'acme', libraryName: 'Acme UI' });
    expect(matches.find(m => m.recipe === 'plain-kit')).toMatchObject({ folder: 'plain-kit', card: false });
    expect(matches).toHaveLength(8);
  });
  test('the card named after the folder comes first, then the one named after the recipe', () => {
    const variants = (name: string): string => JSON.stringify({ variants: { [name]: { settings: { tone: name } } } });
    const rule = (to: string): object => ({ library: 'acme', component: 'Tag', importFrom: '@acme/ui', swap: { tag: 'ir-tag', attributes: { look: { to: 'variant', variant: true, values: { a: to } } } } });
    const root = put({ 'acme/one/recipe.json': recipe('called', rule('first')), 'acme/one/blocks/aaa.json': variants('other'), 'acme/one/blocks/called.json': variants('second'), 'acme/one/blocks/one.json': variants('first'), 'acme/two/recipe.json': recipe('called', rule('second')), 'acme/two/blocks/aaa.json': variants('other'), 'acme/two/blocks/called.json': variants('second') });
    expect(readMatches(root).map(m => m.swap?.attributes['look']?.looks)).toEqual([{ first: { tone: 'first' } }, { second: { tone: 'second' } }]);
  });
  test('the package itself, a path inside it, a default import and a renamed one', () => {
    expect(names("import { Button } from '@acme/ui';")).toEqual(['acme:Button']);
    expect(names("import { Button as B } from '@acme/ui/button';")).toEqual(['acme:Button as B']);
    expect(names("import Go from '@acme/ui/es/button';")).toEqual(['acme:Button as Go']);
    expect(names("import Go from '@acme/ui/Button/index.js';")).toEqual(['acme:Button as Go']);
    expect(names("import Day from 'plain-kit/DatePicker';")).toEqual(['plain:DatePicker as Day']);
  });
  test('two libraries that share a package are told apart by the component', () => {
    expect(names("import { Button, Grid } from '@acme/ui';")).toEqual(['acme-pro:Grid', 'acme:Button']);
    const todo = swapTodo(matchUses(libraryUsesIn('a.tsx', "import { Button, Grid } from '@acme/ui';", matches), matches)).map(t => `${t.message} ${t.fix}`);
    expect(todo.find(t => t.includes('pro-grid'))).toContain('Grid (Acme Pro) can be swapped for the recipe "pro-grid"');
    expect(todo.find(t => t.includes('acme-button'))).toContain('(recipes/acme/acme-button)');
  });
  test('a component with no recipe is said, and a hook, a type or a constant is not one', () => {
    const uses = libraryUsesIn('a.tsx', "import { Rating, useTheme, VERSION, type ButtonProps } from '@acme/ui';\nimport type { Card } from '@acme/ui';", matches);
    expect(uses.map(u => u.name)).toEqual(['Rating']);
    expect(swapTodo(matchUses(uses, matches))[0]?.message).toBe('Rating (Acme UI) has no recipe yet.');
  });
  test('Table is no part of Tab', () => {
    const list = readMatches(put({ 'tab/recipe.json': recipe('tab', { library: 'acme', component: 'Tab', importFrom: '@acme/ui' }) }));
    expect(matchUses(libraryUsesIn('a.tsx', "import { Table, TabPanel } from '@acme/ui';", list), list).map(e => e.recipe)).toEqual([undefined, 'tab']);
  });
});

describe('members', () => {
  test('after a named, a renamed and a whole import', () => {
    expect(names("import { Tabs } from '@acme/ui';\nconst a = <Tabs><Tabs.List /></Tabs>;")).toEqual(['acme:Tabs', 'acme:Tabs.List']);
    expect(names("import { Tabs as T } from '@acme/ui';\nconst a = <T.List />;")).toEqual(['acme:Tabs.List as T.List']);
    expect(names("import * as Acme from '@acme/ui';\nconst a = <Acme.Button>Go</Acme.Button>;")).toEqual(['acme:Button as Acme.Button']);
    expect(names("import * as F from '@acme/fold';\nconst a = <F.Root><F.Body /></F.Root>;")).toEqual(['acme:Fold.Body as F.Body', 'acme:Fold.Root as F.Root']);
  });
  test.each([["import { Fold } from '@acme/fold';", 'Fold'], ["import * as F from '@acme/fold';", 'F'], ["import { Fold as F } from '@acme/fold';", 'F']])('%s: made of members, it is rewritten whole and its import goes', (from, name) => {
    const { text, left } = swap(`${from}\nexport const A = () => <${name}.Root><${name}.Trigger>More</${name}.Trigger><${name}.Body>Words</${name}.Body></${name}.Root>;\n`);
    expect(left).toEqual([]);
    expect(text).toBe('export const A = () => <ir-disclosure label={"More"}><div>Words</div></ir-disclosure>;\n');
  });
  test('a member with no rule leaves the whole, and a part outside its whole is said', () => {
    const source = "import { Card } from '@acme/ui';\nexport const A = () => <Card><Card.Title>Hi</Card.Title><Card.Meta /></Card>;\nexport const B = () => <Card.Title>Hi</Card.Title>;\n";
    const { text, left } = swap(source);
    expect(text).toBe(source);
    expect(left.join('\n')).toContain('Card.Meta stands where the recipe does not map it');
    expect(left.join('\n')).toContain('used outside a Card');
  });
});

describe('a swap in any library', () => {
  test('rewrites a use whose every prop maps', () => {
    expect(swap("import { Button } from '@acme/ui';\nexport const A = () => <Button kind=\"main\" off>Save</Button>;\n")).toEqual({ text: 'export const A = () => <ir-button emphasis="primary" disabled="true" label={"Save"} />;\n', left: [] });
  });
  test.each([
    ['a prop not listed', '<Button size="big">Go</Button>', 'The size prop is not one the recipe maps'],
    ['a value not listed', '<Button kind="odd">Go</Button>', 'The value of kind is not one'],
    ['a spread', '<Button {...rest}>Go</Button>', 'could not be read with certainty'],
    ['a class', '<Button className="p-2">Go</Button>', 'className is written on the element'],
    ['a style', '<Button style={{ margin: 1 }}>Go</Button>', 'style is written on the element'],
  ])('leaves a use with %s, and says why', (_name, element, why) => {
    const source = `import { Button } from '@acme/ui';\nexport const A = (rest: object) => ${element};\n`;
    const { text, left } = swap(source);
    expect(text).toBe(source);
    expect(left[0]).toContain(why);
  });
  test('a component right around it may hand it props, unless its own rule keeps its children', () => {
    const source = "import { Button, Form } from '@acme/ui';\nexport const A = () => <Form.Item><Button>Go</Button></Form.Item>;\n";
    expect(swap(source).text).toBe(source);
    expect(swap(source).left[0]).toContain('The parent passes its own props');
    expect(swap("import { Button, Card } from '@acme/ui';\nexport const A = () => <Card><Button>Go</Button></Card>;\n").text).toBe('export const A = () => <ir-card><ir-button label={"Go"} /></ir-card>;\n');
    // The card stays for its class, so the room it makes for the button would be lost.
    const stays = "import { Button, Card } from '@acme/ui';\nexport const A = () => <Card className=\"x\"><Button>Go</Button></Card>;\n";
    expect(swap(stays).text).toBe(stays);
  });
  test('what is inside is held to the stricter rule: a class or a bare paragraph may lose its look', () => {
    for (const inside of ['<div className="flex">Hi</div>', '<p>Hi</p>']) {
      const source = `import { Card } from '@acme/ui';\nexport const A = () => <Card>${inside}</Card>;\n`;
      expect(swap(source).text).toBe(source);
    }
  });
  test("a size from the library's own theme is never read from MUI's", () => {
    const source = "import { Stack } from '@acme/ui';\nconst t = createTheme({ spacing: 8 });\nexport const A = () => <Stack spacing={2}>Hi</Stack>;\n";
    expect(swap(source).text).toBe(source);
    expect(swap(source).left[0]).toContain("only MUI's theme is read");
  });
  test.each([
    ['another package', "import { Button } from '@other/ui';"],
    ['a package with a longer name', "import { Button } from '@acme/ui-next';"],
    ['the site itself', "import { Button } from './acme/ui';"],
    ['an alias', "import { Button } from '@/acme/ui';"],
    ['its own file', 'const Button = (p: object) => <b {...p} />;'],
    ['an import in a comment', "// import { Button } from '@acme/ui';\nconst Button = () => <b />;"],
    ['an import in a block comment', "/*\nimport { Button } from '@acme/ui';\n*/\nconst Button = () => <b />;"],
  ])('a component of the same name from %s stays', (_name, from) => {
    const source = `${from}\nexport const A = () => <Button>Go</Button>;\n`;
    expect(swap(source)).toEqual({ text: source, left: [] });
  });
});

describe('templates', () => {
  const text = '<div>\n{{-- <x-kit::button /> --}}\n<!-- <x-kit::button> -->\n<x-kit::button kind="a">Go</x-kit::button>\n<x-kit::button-group /><x-other />\n</div>';
  test('an element a recipe names gets one to-do item, with its line, and no other element does', () => {
    const uses = templateUsesIn('views/a.blade.php', text, matches);
    expect(uses).toMatchObject([{ name: 'Button', library: 'blade-kit', tag: 'x-kit::button', line: 4 }]);
    const [item] = swapTodo(matchUses(uses, matches));
    expect(item?.message).toContain('Button (blade-kit) can be swapped for the recipe "blade-button"');
    expect(item?.findings).toEqual([{ file: 'views/a.blade.php', line: 4, what: 'Writes <x-kit::button>.' }]);
  });
  test('draft lists them for each kind of template, and the swap changes none', () => {
    const project = put({ 'a.blade.php': text, 'b.html': text, 'c.vue': text, 'd.svelte': text, 'vendor/e.blade.php': text, 'f.txt': text });
    const result = draftDefinition(noFindings(), { project, out: join(put({}), 'draft'), recipes });
    expect(result.todo.find(t => t.code === 'swap')?.where).toEqual(['a.blade.php', 'b.html', 'c.vue', 'd.svelte']);
    expect(result.swapLibraries).toEqual(['blade-kit']);
    expect(planSwaps(project, matches, SITE).changes).toEqual([]);
  });
});

test('the work list keeps two libraries with one component name apart', () => {
  const noRule = [{ file: 'a.tsx', name: 'Button', recipe: 'acme-button', library: 'acme' }, { file: 'b.html', name: 'Button', recipe: 'blade-button', library: 'blade-kit' }];
  const page = leftToDo({ findings: noFindings(), swapLeft: [], noRule, fixLeft: [], held: new Map(), draft: undefined, scanned: '', recipes });
  expect(page).toContain('the recipe `acme-button`');
  expect(page).toContain('the recipe `blade-button`');
});

describe('a hostile recipes folder', () => {
  const read = (match: object, name = 'x') => readMatches(put({ 'x/recipe.json': recipe(name, { library: 'acme', component: 'Button', importFrom: '@acme/ui', ...match }) }));
  test.each<[object]>([
    [{ library: 'a`b' }],
    [{ library: '' }],
    [{ libraryName: 'a\nb' }],
    [{ component: 'Button onClick' }],
    [{ component: '__proto__' }],
    [{ importFrom: '../ui' }],
    [{ importFrom: '@/ui' }],
    [{ importFrom: 'x/../../y' }],
    [{ importFrom: "x'; alert(1)" }],
    [{ importFrom: 'a'.repeat(500) }],
    [{ importFrom: undefined, tag: 'button' }],
    [{ importFrom: undefined, tag: 'x-a onload=b' }],
    [{ tag: 'x-button' }],
  ])('%j is not read', match => expect(read(match)).toEqual([]));
  test('a name that is a path is not used', () => expect(read({}, '../../y')[0]).toMatchObject({ recipe: 'x', folder: 'x' }));
  test.each([['innerHTML'], ['srcdoc'], ['onclick'], ['style'], ['a b'], ['constructor()']])('a rule that writes %s is refused', to => {
    expect(read({ swap: { tag: 'ir-button', attributes: { title: { to, copy: true } } } })[0]?.swap).toBeUndefined();
  });
  test('odd shapes are ignored and stop nothing', () => {
    let deep: object = { tag: 'ir-card', attributes: {} };
    for (let i = 0; i < 3000; i++) deep = { tag: 'ir-card', attributes: {}, parts: { A: deep } };
    for (const rule of [null, [], 'x', { tag: 'ir-a', attributes: { a: null } }, { tag: 'ir-a', attributes: {}, choose: null }, { tag: 'ir-a', attributes: {}, needs: null }, deep]) expect(read({ swap: rule })[0]?.swap).toBeUndefined();
    expect(readMatches(put({ 'a/recipe.json': 'null', 'b/recipe.json': '{"matches":{}}', 'c/recipe.json': '{"matches":[null,1]}', 'd/recipe.json': '{' }))).toEqual([]);
  });
  test('a link out of the folder is not followed', () => {
    const outside = put({ 'recipe.json': recipe('out', { library: 'acme', component: 'Button', importFrom: '@acme/ui' }) });
    const root = put({ 'in/keep.txt': '' });
    symlinkSync(join(outside, 'recipe.json'), join(root, 'in', 'recipe.json'));
    symlinkSync(outside, join(root, 'linked'));
    expect(readMatches(root)).toEqual([]);
  });
});

describe('a large or odd file is read in time that grows with its size', () => {
  const SIZE = 250_000;
  const fill = (unit: string): string => unit.repeat(Math.ceil(SIZE / unit.length));
  const took = (run: () => unknown): number => {
    const from = performance.now();
    run();
    return performance.now() - from;
  };
  test.each([
    ['import and spaces', `import${' '.repeat(SIZE)}x`],
    ['imports never ended', fill('import a ')],
    ['braces never closed', fill('import { ')],
    ['commas', `import { ${fill('a,')}`],
    ['comments never closed', fill('/* import a from "b"\n')],
    ['quotes never closed', fill("import a from '")],
    ['imports on one line', fill("import a from '@acme/ui';")],
    ['members', `import { A } from '@acme/ui';${fill('<a.b')}`],
    ['dots', `import { A } from '@acme/ui';<A${fill('.b')}`],
  ])('%s', (_name, text) => {
    expect(took(() => importsIn(text))).toBeLessThan(2000);
    expect(took(() => libraryUsesIn('a.tsx', text, matches))).toBeLessThan(2000);
  });
  test.each([['<!--'], ['{{--'], ['<x-kit::button '], ['<x-'], ['<a.']])('a template of %s', unit => expect(took(() => templateUsesIn('a.html', fill(unit), matches))).toBeLessThan(2000));
  test('long names in a recipe', () => {
    const long = (unit: string): object => ({ library: fill(unit), component: fill(unit), importFrom: fill(unit) });
    const root = put({ 'a/recipe.json': recipe('a', long('a.'), long('a/'), long('-'), { library: 'a', component: 'A', importFrom: fill('a/') }, { library: 'a', component: 'A', importFrom: 'a', swap: { tag: `ir${fill('-a')}!`, attributes: {} } }) });
    expect(took(() => readMatches(root))).toBeLessThan(2000);
  });
});
