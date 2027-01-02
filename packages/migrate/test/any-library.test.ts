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
  test('a look takes every value a set of looks may hold: a step that is a number, a yes or no, and a step for each screen', () => {
    const set = { variants: { snug: { settings: { paddingblock: 1, bare: true, gap: '1 md:2' } } } };
    const look = { library: 'acme', component: 'Box', importFrom: '@acme/ui', swap: { tag: 'ir-card', set: { padding: 0 }, attributes: { size: { to: 'variant', variant: true, values: { small: 'snug' } } } } };
    const one = readMatches(put({ 'acme/box/recipe.json': recipe('box', look), 'acme/box/blocks/box.json': JSON.stringify(set) }));
    expect(one[0]?.swap?.attributes['size']?.looks).toEqual({ snug: { paddingblock: '1', bare: 'true', gap: '1 md:2' } });
    expect(one[0]?.swap?.set).toEqual({ padding: '0' });
    const project = put({ 'src/App.tsx': "import { Box } from '@acme/ui';\nexport const A = () => <Box size=\"small\" />;\n" });
    writeFixes(project, planSwaps(project, one, SITE));
    expect(readFileSync(join(project, 'src/App.tsx'), 'utf8')).toContain('paddingblock="1" bare="true" gap="1 md:2"');
    for (const value of [null, ['1'], { a: 1 }, '1"', 'url(x)', Number.NaN]) {
      const bad = readMatches(put({ 'acme/box/recipe.json': recipe('box', look), 'acme/box/blocks/box.json': JSON.stringify({ variants: { snug: { settings: { gap: value } } } }) }));
      expect(bad[0]?.swap).toBeUndefined();
    }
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
    expect(swap(source).left[0]).toContain('Form.Item is around it');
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

const KIT = {
  badge: { library: 'kit', component: 'Tag', importFrom: '@kit/react', swap: { tag: 'ir-badge', text: 'text', attributes: {} } },
  menu: { library: 'kit', component: 'Menu', importFrom: 'kit', swap: { tag: 'ir-card', keep: true, attributes: {} } },
};
function swapWith(source: string, ...list: object[]): { text: string; left: string[]; todo: string[] } {
  const own = readMatches(put(Object.fromEntries(list.map((one, i) => [`r${i}/recipe.json`, recipe(`r${i}`, one)]))));
  const project = put({ 'src/App.tsx': source });
  const plan = planSwaps(project, own, SITE);
  writeFixes(project, plan);
  return { text: readFileSync(join(project, 'src/App.tsx'), 'utf8'), left: plan.leftUses.map(l => `${l.name}: ${l.reason}`), todo: swapTodo(matchUses(libraryUsesIn('a.tsx', source, own), own)).map(t => `${t.message} ${t.fix}`) };
}

describe('a component from another path of the same package', () => {
  test.each([
    ["import { Tag } from '@kit/react/icons';", '<Tag>a</Tag>'],
    ["import * as Icons from '@kit/react/icons';", '<Icons.Tag>a</Icons.Tag>'],
    ["import Menu from 'kit/icons/Menu';", '<Menu>a</Menu>'],
    ["import { Menu } from 'kit/unstyled';", '<Menu>a</Menu>'],
  ])('%s stays, and is a to-do item that names the recipe', (from, element) => {
    const source = `${from}\nexport const A = () => ${element};\n`;
    const { text, todo } = swapWith(source, KIT.badge, KIT.menu);
    expect(text).toBe(source);
    expect(todo).toHaveLength(1);
    expect(todo[0]).toContain('has no recipe yet');
    expect(todo[0]).toContain('Use it only if this is the same component.');
  });
  test('beside the real one in one file, only the real one is rewritten', () => {
    const { text } = swapWith("import { Tag } from '@kit/react';\nimport { Tag as TagIcon } from '@kit/react/icons';\nexport const A = () => <p><Tag>a</Tag><TagIcon /></p>;\n", KIT.badge);
    expect(text).toBe("import { Tag as TagIcon } from '@kit/react/icons';\nexport const A = () => <p><ir-badge text={\"a\"} /><TagIcon /></p>;\n");
  });
  test('a match that names the path itself is the one used, with a rule or without', () => {
    const source = "import { Tag } from '@kit/react/icons';\nexport const A = () => <Tag />;\n";
    expect(swapWith(source, KIT.badge, { ...KIT.badge, importFrom: '@kit/react/icons', swap: undefined }).text).toBe(source);
    expect(swapWith(source, KIT.badge, { ...KIT.badge, importFrom: '@kit/react/icons', swap: { tag: 'ir-icon', attributes: {} } }).text).toContain('<ir-icon />');
  });
  test.each([['@kit/react/Tag'], ['@kit/react/es/tag'], ['@kit/react/lib/components/Tag/index.js']])('%s is surely the same component', module => {
    expect(swapWith(`import Tag from '${module}';\nexport const A = () => <Tag>a</Tag>;\n`, KIT.badge).text).toBe('export const A = () => <ir-badge text={"a"} />;\n');
  });
  test('the package itself still finds the recipe of a path inside it, with no swap', () => {
    const match = { ...KIT.badge, importFrom: '@kit/react/Tag' };
    const source = "import { Tag } from '@kit/react';\nexport const A = () => <Tag>a</Tag>;\n";
    expect(swapWith(source, match).text).toBe(source);
    const own = readMatches(put({ 'badge/recipe.json': recipe('badge', match), 'badge/blocks/badge.json': '{}' }));
    expect(matchUses(libraryUsesIn('a.tsx', source, own), own)[0]).toMatchObject({ recipe: 'badge' });
  });
  test('a part from another path is not the part of the whole', () => {
    const source = "import { Box } from 'kit';\nimport { BoxTitle } from 'kit/icons';\nexport const A = () => <Box><BoxTitle>a</BoxTitle></Box>;\n";
    expect(swapWith(source, { library: 'kit', component: 'Box', importFrom: 'kit', swap: { tag: 'ir-card', keep: true, attributes: {}, parts: { BoxTitle: { tag: 'ir-text', text: 'text', attributes: {} } } } }).text).toBe(source);
  });
});

describe('what stands around a use, at any depth', () => {
  test.each([
    ['a component of the library', "import { Button, ComboBox } from '@acme/ui';", '<ComboBox><div><Button>Go</Button></div></ComboBox>'],
    ['a wrapper under a local name', "import { Button, Form } from '@acme/ui';\nconst FormItem = Form.Item;", '<FormItem><Button>Go</Button></FormItem>'],
    ['a member taken out of it', "import { Button, Form } from '@acme/ui';\nconst { Item } = Form;", '<Item><div><Button>Go</Button></div></Item>'],
    ['a component of the site', "import { Button } from '@acme/ui';\nimport { Field } from './field';", '<Field><Button>Go</Button></Field>'],
  ])('%s may hand it something, so it stays', (_name, from, element) => {
    const source = `${from}\nexport const A = () => ${element};\n`;
    const { text, left } = swap(source);
    expect(text).toBe(source);
    expect(left[0]).toContain('is around it');
  });
  test('one that is itself swapped, or a fragment, does not count', () => {
    const { text, left } = swap("import { Button } from '@acme/ui';\nimport { Fold } from '@acme/fold';\nexport const A = () => <><Fold.Root><Fold.Trigger>More</Fold.Trigger><Fold.Body><div><Button>Go</Button></div></Fold.Body></Fold.Root></>;\n");
    expect(left).toEqual([]);
    expect(text).toContain('<div><div><ir-button label={"Go"} /></div></div></ir-disclosure>');
  });
  test('MUI: a radio reads its group through other elements, and a button is not touched by one', () => {
    const rule = (component: string, tag: string) => ({ library: 'mui', component, importFrom: `@mui/material/${component}`, swap: { tag, attributes: {}, text: 'label' } });
    const source = (inside: string): string => `import { Button, Radio, RadioGroup } from '@mui/material';\nexport const A = () => <RadioGroup><div>${inside}</div></RadioGroup>;\n`;
    expect(swapWith(source('<Radio />'), rule('Radio', 'ir-radio')).text).toBe(source('<Radio />'));
    expect(swapWith(source('<Button>Go</Button>'), rule('Button', 'ir-button')).text).toContain('<ir-button');
  });
});

describe('what may be handed on out of sight', () => {
  const from = "import { Button, Form } from '@acme/ui';\n";
  test.each([
    ['a typed component around it', '', '<Form<V>><Form.Item<V> name="a"><Button>Go</Button></Form.Item></Form>', 'Form.Item is around it'],
    ['createElement', '', "React.createElement(Form.Item, { name: 'a' }, <Button>Go</Button>)", 'handed to a call'],
    ['cloneElement', '', '<div>{React.cloneElement(<Button>Go</Button>, { kind: v })}</div>', 'handed to a call'],
    ['a call of a call', '', '<div>{getFieldDecorator("email")(<Button>Go</Button>)}</div>', 'handed to a call'],
    ['a variable', 'const field = <Button>Go</Button>;\n', '<Form.Item>{field}</Form.Item>', 'held in a value'],
    ['a list in a variable', 'const all = [{ cell: <Button>Go</Button> }];\n', '<Form.Item>{all[0].cell}</Form.Item>', 'held in a value'],
    ['a local function', 'const field = () => <Button>Go</Button>;\n', '<Form.Item>{field()}</Form.Item>', 'a function that is no component'],
    ['a function that returns it', 'function field() { if (x) { return <Button>Go</Button>; } return null; }\n', '<Form.Item>{field()}</Form.Item>', 'a function that is no component'],
    ['a memo of a value', 'const field = useMemo(() => <Button>Go</Button>, []);\n', '<Form.Item>{field}</Form.Item>', 'handed to a call'],
    ['a member called Fragment', 'const { Item: Fragment } = Form;\n', '<Fragment><Button>Go</Button></Fragment>', 'Fragment is around it'],
  ])('%s', (_name, before, element, why) => {
    const source = `${from}${before}export const A = () => ${element};\n`;
    const { text, left } = swap(source);
    expect(text).toBe(source);
    expect(left.join()).toContain(why);
  });
  test.each([
    ['a list drawn by map', 'export const A = () => <ul>{all.map(one => <li key={one}><Button>Go</Button></li>)}</ul>;'],
    ['a component wrapped by a call', 'export const A = memo(forwardRef((p, ref) => <Button>Go</Button>));'],
    ['a component with a name inside a call', 'export const a = memo(function A() { return <Button>Go</Button>; });'],
    ['a default export', 'export default () => <Button>Go</Button>;'],
    ['a class', 'class A extends Component { render() { return <Button>Go</Button>; } }'],
    ['a render call', 'createRoot(root).render(<Button>Go</Button>);'],
    ['Fragment and Suspense of React', "import React, { Fragment as F, Suspense } from 'react';\nexport const A = () => <F><React.StrictMode><Suspense fallback={null}><Button>Go</Button></Suspense></React.StrictMode></F>;"],
  ])('%s hands nothing on', (_name, code) => {
    expect(swap(`${from}${code}\n`).text).toContain('<ir-button label={"Go"} />');
  });
  test('MUI: a typed group around a radio', () => {
    const source = "import { Radio, RadioGroup } from '@mui/material';\nexport const A = () => <RadioGroup<string> value={v}><div><Radio /></div></RadioGroup>;\n";
    expect(swapWith(source, { library: 'mui', component: 'Radio', importFrom: '@mui/material/Radio', swap: { tag: 'ir-radio', attributes: {} } }).text).toBe(source);
  });
  test('a component whose rule names its group stays where no group stands', () => {
    const rule = { library: 'kit', component: 'UNSTABLE_Radio', importFrom: 'kit', swap: { tag: 'ir-radio', attributes: {}, group: ['Radio_Group'] } };
    const { left } = swapWith("import { UNSTABLE_Radio } from 'kit';\nexport const Choice = () => <UNSTABLE_Radio />;\n", rule);
    expect(left).toEqual(['UNSTABLE_Radio: It reads the Radio_Group around it, and none stands around it in this file, so the use is left alone.']);
  });
});

describe('what is a use, and of what', () => {
  const line = "import { Button } from '@acme/ui';\n";
  test.each([
    ['a line comment', '// <Button>Go</Button>\n', 0],
    ['a block comment', 'export const A = () => <p>{/* <Button>Go</Button> */}</p>;\n', 0],
    ['a template string', 'const a = `<Button>Go</Button>`;\n', 0],
    ['a parameter', 'const A = ({ Button }: P) => <Button>Go</Button>;\n', 1],
    ['a plain parameter', 'function A(Button: P) { return <Button>Go</Button>; }\n', 1],
    ['a value inside a function', 'function A() { const { Button } = kit; return <Button>Go</Button>; }\n', 1],
    ['a method', 'export const c = { cell({ Button }) { return <Button>Go</Button>; } };\n', 1],
    ['a method of a class', 'class X { render(Button) { return <Button>Go</Button>; } }\n', 1],
    ['the second of two', 'export function A() { let a, Button = X; return <Button>Go</Button>; }\n', 1],
    ['the last of many', `export function A({ ${'someLongName, '.repeat(40)}Button }) { return <Button>Go</Button>; }\n`, 1],
    ['one behind a default with a bracket', "export const A = ({ title = 'a) b', Button = X }) => <Button>Go</Button>;\n", 1],
    ['a var further down', 'export function A() { if (x) { var Button = X; } return <Button>Go</Button>; }\n', 1],
    ['a catch', 'export function A() { try { go(); } catch (Button) { return <Button>Go</Button>; } }\n', 1],
  ])('%s is none of the library', (_name, code, said) => {
    const { text, left } = swap(line + code);
    expect(text).toBe(line + code);
    expect(left).toHaveLength(said);
    for (const one of left) expect(one).toContain("something of the file's own here");
  });
  test.each([
    ['a pattern with a comment mark', 'const g = /[/*]/;\nexport const A = () => <div><Button>Go</Button></div>;\n/** end */\n'],
    ['globs in the words', 'export const A = () => <div><code>src /**</code><Button>Go</Button><code>x **/ y</code></div>;\n'],
    ['a line of words that starts as a comment', 'export const A = () => <div>\n  // <Button>Go</Button>\n</div>;\n'],
    ['a closing tag in a comment', 'export const A = () => <div>{/* </div> </Button> */}<Button>Go</Button></div>;\n'],
    ['the name given away elsewhere in the file', 'const B = ({ Button }) => <i />;\nexport const A = () => <div><Button>Go</Button></div>;\n'],
    ['an import under a comment with a glob', "// src/**\nexport const A = () => <div><Button>Go</Button></div>;\n"],
  ])('%s does not hide a real one', (_name, code) => {
    expect(swap(line + code)).toMatchObject({ text: expect.stringContaining('<ir-button label={"Go"} />'), left: [] });
  });
  test('a closing tag in a comment or in quotes is not where a use ends', () => {
    const { text } = swap("import { Card } from '@acme/ui';\nexport const A = () => <Card>{/* </Card> */}<div title=\"</Card>\">a</div></Card>;\n");
    expect(text).toBe("export const A = () => <ir-card>{/* </Card> */}<div title=\"</Card>\">a</div></ir-card>;\n");
  });
  test('an import written in a sample stays', () => {
    const { text } = swap(`${line}const s = \`\n${line}\`;\nexport const A = () => <div><Button>Go</Button></div>;\n`);
    expect(text).toContain(`const s = \`\n${line}\``);
  });
});

describe('a file that cannot be read for certain', () => {
  const line = "import { Button } from '@acme/ui';\n";
  const took = (source: string): { ms: number; left: string[]; same: boolean } => {
    const start = performance.now();
    const { text, left } = swap(line + source);
    return { ms: performance.now() - start, left, same: text === line + source };
  };
  test('a syntax error', () => {
    const { left, same } = took('export const A = () => <div><Button>Go</Button>;\n');
    expect(same).toBe(true);
    expect(left).toHaveLength(1);
    expect(left[0]).toMatch(/^Button: The file has a syntax error at line \d+, so nothing in it is swapped\.$/);
  });
  test('a very long one', () => {
    expect(took(`export const A = () => <div><Button>Go</Button></div>;\n//${'x'.repeat(1_000_000)}`).left[0]).toContain('longer than');
  });
  test('a very deep one', () => {
    expect(took(`export const A = () => ${'<b>'.repeat(60_000)}<Button>Go</Button>${'</b>'.repeat(60_000)};\n`).left[0]).toContain('nested too deep');
  });
  test.each([
    ['many escaped quotes', '\\"'.repeat(50_000)],
    ['many escaped quotes in a string', `const a = "${'\\"'.repeat(50_000)}";\nexport const A = () => <div><Button>Go</Button></div>;\n`],
    ['many comments', '/**/<Button/>'.repeat(25_000)],
    ['many comments in an element', `export const A = () => <div>${'{/**/}<Button/>'.repeat(3000)}</div>;\n`],
  ])('%s', (_name, source) => {
    expect(took(source).ms).toBeLessThan(3000);
  });
});

describe('an import goes only when nothing stands for it', () => {
  const line = "import { Button } from '@acme/ui';";
  const use = 'export const A = () => <div><Button>Go</Button></div>;\n';
  test.each([
    ['after a U+2028 in a comment', `${line}\n/* \u2028 */\nimport y from 'y';\nexport const B = Button;\n${use}`],
    ['after a lone carriage return', `${line}\n/* \r */\nimport y from 'y';\nexport const B = Button;\n${use}`],
    ['after another import on one line', `${line}\nimport y from 'y'; export const B = Button;\n${use}`],
    ['the name as a type', `${line}\ntype P = ComponentProps<typeof Button>;\n${use}`],
    ['the name handed out again', `${line}\nexport { Button };\n${use}`],
  ])('%s: it is used and stays', (_name, source) => {
    const { text } = swap(source);
    expect(text).toContain('<ir-button');
    expect(text).toContain(line);
  });
  test.each([
    ['only its own text goes, and not the code beside it', `${line} const b = 1;\n${use}`, 'const b = 1;\nexport'],
    ['beside U+2028', `${line}\u2028const b = 1;\n${use}`, '\u2028const b = 1;\nexport'],
    ['the name in a comment, a string and another scope', `${line}\n// Button\nconst b = 'Button';\nconst C = ({ Button }) => <Button />;\n${use}`, "// Button\nconst b = 'Button';"],
    ['a name beside it, in a file with CRLF', `import { Button, Form } from '@acme/ui';\r\nconst F = Form;\r\n${use}`, "import { Form } from '@acme/ui';\r\nconst F = Form;\r\n"],
    ['the whole line, in a file with CRLF', `${line}\r\nconst b = 1;\r\n${use}`, 'const b = 1;\r\n'],
    ['one of many on lines of their own', `import {\n  Button,\n  Form,\n} from '@acme/ui';\nconst F = Form;\n${use}`, "import {\n  Form,\n} from '@acme/ui';\n"],
    ['all of many on lines of their own', `import {\n  Button,\n} from '@acme/ui';\nconst b = 1;\n${use}`, 'const b = 1;\n'],
  ])('%s', (_name, source, start) => {
    expect(swap(source).text).toStartWith(start);
  });
  test('a use over several lines keeps the line ends of its file', () => {
    const { text } = swap(`${line}\r\nexport const A = () => (\r\n  <div>\r\n    <Button\r\n      kind="main"\r\n    >\r\n      Go\r\n    </Button>\r\n  </div>\r\n);\r\n`);
    expect(text).toContain('<ir-button emphasis="primary" label={"Go"} />\r\n');
    expect(text.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
  });
});

describe('a value is what its name stands for there', () => {
  const field = { library: 'kit', component: 'Field', importFrom: 'kit', swap: { tag: 'ir-text-field', text: 'label', attributes: { title: { to: 'label', copy: true }, size: { to: 'size', number: true }, value: { to: 'value', state: 'onChange' }, onChange: { to: 'oninput', handler: 'input' } } } };
  const from = "import { useState } from 'react';\nimport { Field } from 'kit';\n";
  const held = "export const A = () => { const [title, setTitle] = useState('a'); const [size] = useState(1); return <div><Field title={title} /></div>; };\n";
  test.each([
    ['a prop of another component', 'export const B = ({ title }) => <div><Field title={title} /></div>;\n'],
    ['its words', 'export const B = ({ title }) => <div><Field>{title}</Field></div>;\n'],
    ['a number', 'export const B = ({ size }) => <div><Field size={size} /></div>;\n'],
    ['a value and its setter', 'export const B = ({ title, setTitle }) => <div><Field value={title} onChange={e => setTitle(e.target.value)} /></div>;\n'],
    ['a setter that is not the one', "export const B = ({ setTitle }) => { const [title] = useState('a'); return <div><Field value={title} onChange={e => setTitle(e.target.value)} /></div>; };\n"],
  ])('%s with the name of a state elsewhere stays', (_name, code) => {
    const { text, left } = swapWith(from + held + code, field);
    expect(text).toContain(code);
    expect(text).toContain('<ir-text-field label={title} />');
    expect(left).toHaveLength(1);
  });
  test('two components that each hold a state of one name both move', () => {
    const own = "{ const [title, setTitle] = useState(''); return <div><Field value={title} onChange={e => setTitle(e.target.value)} /></div>; }";
    expect(swapWith(`${from}export const A = () => ${own};\nexport const B = () => ${own};\n`, field).left).toEqual([]);
  });
});

describe('what only looks like a component, or like a holder', () => {
  const from = "import { Button, Card, Form } from '@acme/ui';\n";
  test.each([
    ['called by the file', 'function Field() { return <Button>Go</Button>; }\nexport const A = () => <Form.Item>{Field()}</Form.Item>;\n', 'a function that is no component'],
    ['called by the file, as an arrow', 'const Field = () => <Button>Go</Button>;\nexport const A = () => <Form.Item>{Field()}</Form.Item>;\n', 'a function that is no component'],
    ['gives back an object', 'function Columns() { return { cell: <Button>Go</Button> }; }\n', 'held in a value'],
    ['gives back an object, as an arrow', 'export const Columns = () => ({ cell: <div><Button>Go</Button></div> });\n', 'held in a value'],
  ])('a capitalised function that %s', (_name, code, why) => {
    const { text, left } = swap(from + code);
    expect(text).toBe(from + code);
    expect(left.join()).toContain(why);
  });
  test('an object in a prop is no answer, and a call of another function of that name is no call of it', () => {
    expect(swap(`${from}export const A = () => <div style={{ a: 1 }}><Button>Go</Button></div>;\nconst b = ({ A }) => A();\n`).text).toContain('<ir-button');
  });
  test.each(['as={Form.Item}', 'component={Form.Item}', 'render={<Form.Item />}', 'asChild', '{...rest}'])('a holder with %s is not trusted', attribute => {
    const source = `${from}export const A = () => <Card ${attribute}><div><Button>Go</Button></div></Card>;\n`;
    const { text, left } = swap(source);
    expect(text).toBe(source);
    expect(left.join()).toContain('Button: Card is around it');
  });
});

describe('the words keep their room', () => {
  const line = "import { Button } from '@acme/ui';\n";
  const a = (inside: string): string => swap(`${line}export const A = () => <p>${inside}</p>;\n`).text;
  test('a no-break space is a character, and spaces, tabs and line breaks are one space', () => {
    expect(a('<Button>10\u00a0000 \t\n   left</Button>')).toContain('label={"10\u00a0000 left"}');
    expect(a('<Button>\u00a0Go\u00a0</Button>')).toContain('label={"\u00a0Go\u00a0"}');
  });
  test('the space after a use of several lines is written out, as JSX drops it at the start of a line', () => {
    expect(a('See <Button>\n  Go\n</Button> and more')).toContain('See <ir-button label={"Go"} />{\' \'}\n');
    expect(a('<Button>\n  Go\n</Button>, and more')).toContain('<ir-button label={"Go"} />\n');
    expect(a('<Button>\n  Go\n</Button> \n and more')).not.toContain("{' '}");
    expect(a('<Button>Go</Button> and more')).toContain('<ir-button label={"Go"} /> and more');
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

describe('an odd recipes folder stops nothing', () => {
  test('a null entry in matches, when the work list is written', () => {
    const root = put({ 'x/recipe.json': JSON.stringify({ name: 'x', matches: [null, { library: 'acme', component: 'Button', importFrom: '@acme/ui', props: null, other: ['gap'] }] }), 'x/blocks/x.json': '{}' });
    const page = leftToDo({ findings: noFindings(), swapLeft: [], noRule: [{ file: 'a.tsx', name: 'Button', recipe: 'x', library: 'acme' }], fixLeft: [], held: new Map(), draft: undefined, scanned: '', recipes: root });
    expect(page).toContain('the recipe `x`');
  });
  test('a file named blocks, and a blocks folder that is a link', () => {
    const match = { library: 'acme', component: 'Button', importFrom: '@acme/ui' };
    const root = put({ 'a/recipe.json': recipe('a', match), 'a/blocks': 'x', 'b/recipe.json': recipe('b', match) });
    symlinkSync(put({ 'b.json': '{}' }), join(root, 'b', 'blocks'));
    expect(readMatches(root).map(m => m.card)).toEqual([false, false]);
    expect(readMatches(join(root, 'a', 'blocks'))).toEqual([]);
  });
  test('a reason with a character that steers a terminal is refused', () => {
    for (const odd of ['\u061c', '\u009b', '\u202e', '\u0085', '\u2066', '\u200f']) expect(readMatches(put({ 'x/recipe.json': recipe('x', { library: 'acme', component: 'Button', importFrom: '@acme/ui', swap: { leave: `a${odd}b` } }) }))[0]?.swap).toBeUndefined();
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
  test.each([['(Button, '], ['{ Button '], ['// <Button '], ['/* <Button '], ['` <Button />'], ['${{'], ['const '], ['Button =']])('a source of %s', unit => {
    const project = put({ 'a.tsx': `import { Button } from '@acme/ui';\n${unit.repeat(3000)}` });
    expect(took(() => planSwaps(project, matches, SITE))).toBeLessThan(5000);
  });
  test.each([['<!--'], ['{{--'], ['<x-kit::button '], ['<x-'], ['<a.']])('a template of %s', unit => expect(took(() => templateUsesIn('a.html', fill(unit), matches))).toBeLessThan(2000));
  test('long names in a recipe', () => {
    const long = (unit: string): object => ({ library: fill(unit), component: fill(unit), importFrom: fill(unit) });
    const root = put({ 'a/recipe.json': recipe('a', long('a.'), long('a/'), long('-'), { library: 'a', component: 'A', importFrom: fill('a/') }, { library: 'a', component: 'A', importFrom: 'a', swap: { tag: `ir${fill('-a')}!`, attributes: {} } }) });
    expect(took(() => readMatches(root))).toBeLessThan(2000);
  });
});
