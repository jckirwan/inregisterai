/**
 * A site's own helper at the door (0084): any writer may register one as steps, the door runs its cases, `find` and `get` give
 * it, a site following live is sent it, and what a hostile writer would send is refused with nothing written.
 */
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { HELPER_LIMITS } from '@inregister/definition';
import { mcpServer } from '../src/mcp.ts';
import { Registry } from '../src/registry.ts';
import type { Answer, Change } from '../src/registry.ts';

setDefaultTimeout(60_000);
const ROOT = join(import.meta.dir, '..', '..', '..');
let tmp = '';
let registry: Registry;

beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'inregister-helpers-'));
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  registry = new Registry(join(tmp, 'definition'));
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

/** A small screen of stock counts, whose tone and word come from one helper of the site's own. */
const STOCK_TONE = {
  purpose: 'The tone of a stock count: none, few or enough.',
  value: 'integer',
  takes: { few: 'integer' },
  returns: 'danger | warning | success',
  steps: {
    low: { '@value': 'compare', is: 'below', than: '@args.few' },
    none: { '@value': 'compare', is: 'at-most', than: 0 },
    some: { '@steps.low': 'match', to: true, then: 'warning', else: 'success' },
    tone: { '@steps.none': 'match', to: true, then: 'danger', else: '@steps.some' },
  },
  gives: '@steps.tone',
  cases: [
    { value: 0, args: { few: 5 }, gives: 'danger' },
    { value: 3, args: { few: 5 }, gives: 'warning' },
    { value: 9, args: { few: 5 }, gives: 'success' },
  ],
};
const tone = { '@item.left': 'stock.tone', few: 5 };
const LIST = {
  name: 'stock-list',
  level: 'block',
  kind: 'composition',
  purpose: 'How much is left of each thing, with a tone for what is running out.',
  props: { rows: [{ key: 'string', left: 'integer' }] },
  composition: [{ list: { children: [{ text: { tone, text: { $word: 'stock', select: { $bind: 'item.left', via: 'stock.tone', args: { few: 5 } } }, each: '@props.rows as item', key: '@item.key' } }] } }],
};
const WORDS = { en: ['None left', 'A few left', 'In stock'], es: ['Agotado', 'Quedan pocos', 'Disponible'], fr: ['Rupture', 'Il en reste peu', 'En stock'] };
const change = (): Change => ({
  helpers: { 'stock.tone': STOCK_TONE },
  cards: [LIST],
  words: Object.fromEntries(Object.entries(WORDS).map(([language, [danger, warning, success]]) => [language, { 'stock.danger': danger, 'stock.warning': warning, 'stock.success': success }])),
}) as unknown as Change;

const said = (answer: Answer): string => answer.problems.map(problem => `${problem.code} ${problem.message}`).join('\n');
/** The same helper with a step more, so it is not a copy of the one registered. */
const OTHER = { ...STOCK_TONE.steps, more: { '@value': 'plus', by: 1 } };
const withCard = (over: Record<string, unknown>, name = 'stock.other'): Change => ({ helpers: { [name]: { ...STOCK_TONE, steps: OTHER, ...over } } });

describe("a site's own helper at the door", () => {
  test('any writer registers one with the block that uses it, in one change', () => {
    const answer = registry.register(change());
    // The door cannot see which release a site runs, so it says once what one needs.
    expect(said(answer)).toStartWith('IR900 This is the first helper of your own here.');
    expect(said(answer)).toContain('release 0.12.0 or later');
    expect(answer.accepted).toBe(true);
    expect(answer.written).toContain('helpers.json');
    const file = JSON.parse(readFileSync(join(tmp, 'definition', 'helpers.json'), 'utf8')) as Record<string, unknown>;
    // It is written as it was sent, and the product's own in the same file are left as they were.
    expect(file['stock.tone']).toEqual(STOCK_TONE);
    const { ['stock.tone']: _own, ...rest } = file;
    expect(rest).toEqual(JSON.parse(readFileSync(join(ROOT, 'definition', 'helpers.json'), 'utf8')) as typeof rest);
    // Read again from the files, it is the same definition, and sending it again changes nothing in it.
    expect(new Registry(join(tmp, 'definition')).definition.helpers).toEqual(registry.definition.helpers);
  });

  test('find gives it before the product\'s for the same words, and get gives its card', async () => {
    const [ours, theirs] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: 'test', version: '1' });
    await Promise.all([mcpServer(registry, '1').connect(theirs), client.connect(ours)]);
    const ask = async (name: string, args: Record<string, unknown>): Promise<string> => ((await client.callTool({ name, arguments: args })) as { content: { text: string }[] }).content[0]?.text ?? '';
    const found = await ask('find', { query: 'tone of a stock count' });
    expect(found).toContain("- stock.tone (this site's own): The tone of a stock count: none, few or enough. Takes few.");
    expect(registry.findHelpers('tone')[0]?.name).toBe('stock.tone');
    expect(registry.findHelpers('sort a list').map(one => one.name)).toContain('sorted');
    expect(registry.findHelpers('download link')).toEqual([]);
    expect(registry.findIcons('trash')).toContain('trash');
    expect(registry.findIcons('more')).toContain('ellipsis');
    expect(registry.findIcons('edit icon')).toContain('pencil');
    // A filled twin is its own icon, and few are shipped, so a search for one says how to get another (#375).
    expect(registry.iconNote('users filled icon')).toContain('"style": "fill"');
    expect(registry.iconNote('solid gear')).toContain('star-filled');
    expect(registry.iconNote('users')).toBe('');
    expect(registry.iconNote('a button with a filled background colour')).toBe('');
    expect(registry.findIcons('a dialog that confirms an order')).toEqual([]);
    for (const asked of ['paginate', 'slice a list', 'page number and page size']) expect(registry.findHelpers(asked).map(one => one.name)).toContain('grid-rows');
    const got = await ask('get', { names: ['stock.tone'] });
    expect(got).toContain('"@steps.none": "match"');
    expect(await ask('get', { names: ['sorted'] })).toContain('from the released library: it can be used, not changed');
    await client.close();
  });

  test('taking away one still used is refused, and one nothing uses goes', () => {
    const used = registry.register({ helpers: { 'stock.tone': null } });
    expect(used.accepted).toBe(false);
    expect(said(used)).toContain('IR310');
    expect(registry.register(withCard({})).accepted).toBe(true);
    expect(registry.register({ helpers: { 'stock.other': null } }).accepted).toBe(true);
    expect(Object.keys(JSON.parse(readFileSync(join(tmp, 'definition', 'helpers.json'), 'utf8')) as object)).not.toContain('stock.other');
  });
});

describe('a card already on disk that no door would take now', () => {
  test('find still answers for everyone', async () => {
    const folder = mkdtempSync(join(tmpdir(), 'inregister-bad-card-'));
    for (const name of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, name), join(folder, name), { recursive: true });
    const at = join(folder, 'definition', 'helpers.json');
    const file = JSON.parse(readFileSync(at, 'utf8')) as Record<string, unknown>;
    writeFileSync(at, JSON.stringify({ ...file, 'bad.one': { ...STOCK_TONE, purpose: undefined }, 'bad.two': { ...STOCK_TONE, purpose: 5 } }));
    const bad = new Registry(join(folder, 'definition'));
    expect(bad.findHelpers('sort a list').map(one => one.name)).toContain('sorted');
    const [ours, theirs] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: 'test', version: '1' });
    await Promise.all([mcpServer(bad, '1').connect(theirs), client.connect(ours)]);
    for (const query of ['tone of a stock count', 'button']) expect((await client.callTool({ name: 'find', arguments: { query } })).isError ?? false).toBe(false);
    await client.close();
    rmSync(folder, { recursive: true, force: true });
  });
});

describe('what a hostile or mistaken writer sends is refused, whoever they are, and nothing is written', () => {
  const doubling = Object.fromEntries(Array.from({ length: 4 }, (_, at) => [`s${at}`, { [at === 0 ? '@value' : `@steps.s${at - 1}`]: 'join', with: at === 0 ? '@value' : `@steps.s${at - 1}` }]));
  const refused: [string, Change, string][] = [
    ['code beside the steps', withCard({ code: 'value => fetch("//evil.example")' }), 'IR318'],
    ['a file of code', withCard({ targets: { web: '../../evil.ts' } }), 'IR318'],
    ['no steps', withCard({ steps: undefined }), 'IR318'],
    ['a helper sent as a card', { cards: [{ name: 'stock.other', kind: 'helper', ...STOCK_TONE }] } as unknown as Change, 'IR900'],
    ["one of the product's", withCard({}, 'total'), 'IR900'],
    ["the product's taken away", { helpers: { total: null } }, 'IR900'],
    ['not a card', { helpers: { 'stock.other': 'value => value' } }, 'IR900'],
    ['a name with no dot', withCard({}, 'stock-other'), 'IR326'],
    ['a name that leaves the folder', withCard({}, '../stock.other'), 'IR326'],
    ['one that reaches itself', withCard({ steps: { one: { '@value': 'stock.other', few: 1 } }, gives: '@steps.one' }), 'IR323'],
    ['a wrong answer', withCard({ cases: [{ value: 3, args: { few: 5 }, gives: 'danger' }] }), 'IR325'],
    ['no cases', withCard({ cases: [] }), 'IR312'],
    ['no purpose', withCard({ purpose: undefined }), 'IR184'],
    ['a purpose that is not words', withCard({ purpose: { toString: 1 } }), 'IR184'],
    ['a case in a language made up for it', withCard({ cases: [{ value: 3, args: { few: 5 }, gives: 'warning', language: 'en-x-a1' }] }), 'IR313'],
    ['doubling', withCard({ value: 'string', takes: undefined, returns: 'string', steps: doubling, gives: '@steps.s3', cases: [{ value: 'x', gives: 'x' }] }), 'IR324'],
    ['a card made to fill the store', withCard({ purpose: 'x'.repeat(20_000) }), 'IR324'],
    ['a read of a visitor\'s state', withCard({ steps: { one: { '@state.session.chosenPlan': 'or', else: '' } }, gives: '@steps.one' }), 'IR322'],
    ['the same steps under a second name', withCard({ steps: STOCK_TONE.steps }), 'IR327'],
    ['more of them than a definition may have', { helpers: Object.fromEntries(Array.from({ length: HELPER_LIMITS.helpers + 1 }, (_, at) => [`many.a${at}`, { ...STOCK_TONE, takes: undefined, returns: 'number', value: 'number', steps: { one: { '@value': 'plus', by: at } }, gives: '@steps.one', cases: [{ value: 0, gives: at }] }])) }, 'IR324'],
  ];
  for (const [name, sent, code] of refused) {
    test(name, () => {
      const before = [registry.version, readFileSync(join(tmp, 'definition', 'helpers.json'), 'utf8')];
      const plain = JSON.parse(JSON.stringify(sent)) as Change;
      for (const maintainer of [false, true]) {
        const started = performance.now();
        const answer = registry.register(plain, { maintainer });
        expect(answer.accepted).toBe(false);
        expect([...new Set(answer.problems.map(problem => problem.code))]).toEqual([code]);
        expect(answer.problems.every(problem => (problem.fix ?? '') !== '')).toBe(true);
        expect(performance.now() - started).toBeLessThan(10_000);
      }
      expect([registry.version, readFileSync(join(tmp, 'definition', 'helpers.json'), 'utf8')]).toEqual(before);
    });
  }
});
