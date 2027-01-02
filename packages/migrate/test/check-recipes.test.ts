import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { checkRecipes, readBlocks } from '../src/check-recipes.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});
function put(files: Record<string, unknown>): string {
  const root = mkdtempSync(join(tmpdir(), 'migrate-check-'));
  made.push(root);
  for (const [name, value] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), typeof value === 'string' ? value : JSON.stringify(value));
  }
  return root;
}
const blocks = readBlocks(join(ROOT, 'definition'));
const ok = { library: 'acme', component: 'Button', importFrom: '@acme/ui', parity: null };
const why = (match: object): string[] => checkRecipes(put({ 'acme/one/recipe.json': { name: 'one', matches: [{ ...ok, ...match }] } }), blocks).problems.map(p => p.why);
const swap = (rule: object): string[] => why({ swap: { tag: 'ir-button', attributes: {}, ...rule } });

describe('a recipes folder is held to what the tool reads', () => {
  test("the repository's own recipes pass", () => {
    const result = checkRecipes(join(ROOT, 'recipes'), blocks);
    expect(result.problems).toEqual([]);
    expect(result.rules).toBeGreaterThan(30);
  });
  test("a key is one prop, or one prop of a part, and other holds what is none", () => {
    expect(why({ props: { kind: 'x', 'size=big': 'x', 'aria-label': 'x', 'DialogContent.size': 'x', 'Tabs.List.variant': 'x', 'DialogContent.size=small': 'x' }, events: { onPress: 'x', 'MenuItem.onSelect': 'x' }, other: { 'the look of a part': 'gap' } })).toEqual([]);
  });
  test('a plain rule passes', () => {
    expect(swap({ text: 'label', attributes: { kind: { to: 'emphasis', values: { a: 'quiet' } }, go: { to: 'onpress', handler: 'press' }, off: { to: 'disabled', flag: true } } })).toEqual([]);
  });
  test.each<[object, string]>([
    [{ library: undefined }, 'The match is ignored: it has no "library".'],
    [{ component: undefined }, 'The match is ignored: it has no "component".'],
    [{ importFrom: undefined }, 'The match is ignored: it has no "importFrom" and no "tag".'],
    [{ tag: 'x-button' }, 'it has both'],
    [{ importFrom: '@/ui/button' }, 'a file of a site'],
    [{ props: { 'open/close': 'x' } }, '"props" has the key "open/close"'],
    [{ props: { 'content.size': 'x' } }, '"props" has the key "content.size"'],
    [{ events: { 'Item onSelect': 'x' } }, '"events" has the key "Item onSelect"'],
    [{ importFrom: undefined, tag: 'x-button', swap: { tag: 'ir-button', attributes: {} } }, 'its "swap" is never used'],
  ])('%j is said', (match, said) => {
    const found = why(match);
    expect(found).toHaveLength(1);
    expect(found[0]).toContain(said);
  });
  test.each<[object, string]>([
    [{ tag: 'ir button' }, 'The swap rule is ignored: swap.tag is "ir button"'],
    [{ attributes: { a: { to: 'on click' } } }, 'swap.attributes.a.to is "on click"'],
    [{ attributes: { a: { to: 'label', values: { b: 'c d' } } } }, 'swap.attributes.a.values.b is "c d"'],
    [{ parts: { 'Tabs.list': { tag: 'div', attributes: {} } } }, 'swap.parts key is "Tabs.list"'],
    [{ only: ['Tabs.List'] }, 'swap.only names "Tabs.List"'],
    [{ tag: 'ir-nothing' }, 'swap.tag is "ir-nothing", which is no block'],
    [{ set: { colour: 'red' } }, 'swap.set writes "colour", which ir-button does not have'],
    [{ attributes: { a: { to: 'emphasis', values: { b: 'loudest' } } } }, 'writes emphasis="loudest", a value ir-button does not have'],
    [{ attributes: { a: { to: 'onwave', handler: 'press' } } }, 'ir-button has no such event'],
    [{ attributes: { a: { to: 'density', scale: 'spacing' } } }, "reads the site's MUI theme"],
  ])('a swap with %j is said, with the key', (rule, said) => expect(swap(rule).join('\n')).toContain(said));
  test('a recipe of code names packages and no component, and is not for this tool', () => {
    expect(checkRecipes(put({ 'api-x/recipe.json': { name: 'api-x', kind: 'api', matches: [{ library: 'x', importFrom: 'x' }] } })).problems).toEqual([]);
  });
});

test('a blocks that is no folder, and a recipe that is a link, are said', () => {
  const root = put({ 'a/recipe.json': { name: 'a', matches: [ok] }, 'a/blocks': 'x' });
  symlinkSync(put({ 'recipe.json': { name: 'b', matches: [] } }), join(root, 'b'));
  expect(checkRecipes(root).problems).toEqual([
    { recipe: 'a', why: 'Its "blocks" is not a real folder, so it has no card.' },
    { recipe: 'b', why: 'The recipe is ignored: its folder is a link.' },
  ]);
});

test('a name with an underscore is one component, one part and one prop of a part', () => {
  const swap = { tag: 'ir-card', keep: true, attributes: {}, parts: { UNSTABLE_ToastTitle: { tag: 'ir-text', text: 'text', attributes: {} } } };
  const root = put({ 'a/recipe.json': { name: 'a', matches: [{ ...ok, component: 'UNSTABLE_Toast', swap, props: { 'UNSTABLE_ToastTitle.size': 'size' } }, { ...ok, component: 'UNSAFE_PortalProvider' }] } });
  expect(checkRecipes(root)).toMatchObject({ matches: 2, rules: 1, problems: [] });
});

describe('the command', () => {
  const run = (...args: string[]): { code: number; out: string } => {
    const done = Bun.spawnSync(['bun', join(ROOT, 'packages/migrate/src/cli.ts'), 'recipes', ...args], { cwd: put({}) });
    return { code: done.exitCode, out: `${done.stdout}${done.stderr}` };
  };
  test('exits with 1 when any is found, and reads a release', () => {
    const release = put({ 'library/library.json': { name: 'L', version: '1.0.0', package: 'l' }, 'library/atoms/button.json': { name: 'button', level: 'atom', kind: 'coded', purpose: 'A button.', targets: { web: '../../web/index.js' }, text: ['label'], props: { 'kind?': 'a | b' } } });
    const folder = put({ 'acme/one/recipe.json': { name: 'one', matches: [{ ...ok, swap: { tag: 'ir-button', text: 'label', attributes: { k: { to: 'kind', values: { x: 'c' } } } } }] } });
    const found = run(folder, '--library', release);
    expect(found.out).toContain('acme/one, match 1 (acme Button): swap.attributes.k writes kind="c", a value ir-button does not have.');
    expect(found.code).toBe(1);
    const without = run(folder);
    expect(without.out).toContain('Give --library');
    expect(without.code).toBe(0);
  });
  test('a folder with no recipes, or none at all, is a setup problem', () => {
    expect(run(put({ 'a/b.txt': '' })).code).toBe(2);
    expect(run('/no/such/folder').code).toBe(2);
  });
});
