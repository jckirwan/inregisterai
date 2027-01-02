import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { existsSync, cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  expandCardComposition,
  expandCardShapes,
  expandItems,
  expandNode,
  expandSchema,
  expandValue,
  formatDefinition,
  loadDefinition,
  NAMED_SHAPES,
  namedShape,
  print,
  provides,
  sameData,
  schemaAt,
  shortenCard,
  shortenItems,
  shortenNode,
  shortenSchema,
  shortenValue,
  toTypeScript,
  validate,
} from '../src/index.ts';
import type { CardIndex, CompositionNode, Schema, WrittenCard } from '../src/index.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));

/** A few cards, enough to say which of a block's names are settings, words and slots. */
const CARDS: CardIndex = {
  heading: { props: { type: 'object', properties: { rank: { type: 'integer' } }, required: [] }, text: { text: { shape: 'plain', required: true } } },
  stack: { props: { type: 'object', properties: { gap: { enum: ['small', 'regular'] } }, required: [] }, slots: ['items'] },
  button: { props: { type: 'object', properties: { look: { type: 'string' } }, required: [] }, text: { label: { shape: 'plain', required: true } } },
  layout: { slots: ['header', 'main'] },
  odd: { props: { type: 'object', properties: { each: { type: 'string' }, label: { type: 'string' } }, required: [] }, text: { label: { shape: 'plain', required: true } } },
};

describe('values', () => {
  const pairs: readonly (readonly [string, unknown, unknown])[] = [
    ['a bind', '@plan.name', { $bind: 'plan.name' }],
    ['a word', '#bio.title', { $word: 'bio.title' }],
    ['a bind through a helper', { '@plan.id': 'equals', to: '@props.chosen' }, { $bind: 'plan.id', via: 'equals', args: { to: { $bind: 'props.chosen' } } }],
    ['a helper with a plain argument', { '@show.link': 'equals', to: '' }, { $bind: 'show.link', via: 'equals', args: { to: '' } }],
    ['a value shown by a formatter', '@order.total as money', { $bind: 'order.total', as: 'money' }],
    ['a formatter handed an arg', { '@order.total as money': { currency: '@order.currency' } }, { $bind: 'order.total', as: 'money', args: { currency: { $bind: 'order.currency' } } }],
    ['a word with blanks', { '#team.count': { count: '@people.length' } }, { $word: 'team.count', values: { count: { $bind: 'people.length' } } }],
    ['a word picked by data', { '#role': {}, select: '@person.role' }, { $word: 'role', select: { $bind: 'person.role' } }],
    ['plain text that starts with a sign', '\\#336699', '#336699'],
    ['plain text that starts with a backslash', '\\\\n', '\\n'],
    ['plain text', 'regular', 'regular'],
    ['a number', 3, 3],
    ['a list', ['@a', 'b'], [{ $bind: 'a' }, 'b']],
    ['a plain object', { size: 2, from: '@x' }, { size: 2, from: { $bind: 'x' } }],
  ];
  for (const [name, short, long] of pairs) {
    test(`${name} is read`, () => expect(expandValue(short)).toEqual(long));
    test(`${name} is written`, () => expect(shortenValue(long)).toEqual(short));
  }

  test('the long form is read as it is', () => {
    const long = { $bind: 'a', via: 'equals', args: { to: '@not-a-bind' } };
    expect(expandValue(long)).toEqual(long);
  });

  test('a bind with something extra stays long', () => {
    const long = { $bind: 'a', extra: true };
    expect(shortenValue(long)).toEqual(long);
  });

  test('a bind with both a helper and a formatter stays long', () => {
    const long = { $bind: 'a', via: 'or', as: 'money', args: { else: 0 } };
    expect(shortenValue(long)).toEqual(long);
  });

  test('a helper with no arguments stays exact', () => {
    const empty = { $bind: 'a', via: 'upper', args: {} };
    expect(expandValue(shortenValue(empty))).toEqual(empty);
    expect(shortenValue({ $bind: 'a', via: 'upper' })).toEqual({ '@a': 'upper' });
  });
});

describe('shapes', () => {
  const pairs: readonly (readonly [string, unknown, Schema])[] = [
    ['text', 'string', { type: 'string' }],
    ['a whole number', 'integer', { type: 'integer' }],
    ['text that names a route', 'string:route', { type: 'string', format: 'route' }],
    ['one of some words', 'small | regular | large', { enum: ['small', 'regular', 'large'] }],
    ['one of some numbers', '1 | 2 | 3', { enum: [1, 2, 3] }],
    ['a list', ['string'], { type: 'array', items: { type: 'string' } }],
    [
      'an object',
      { title: 'string', 'coverWidth?': 'number' },
      { type: 'object', properties: { title: { type: 'string' }, coverWidth: { type: 'number' } }, required: ['title'] },
    ],
    [
      'a list of objects',
      [{ key: 'string', 'tags?': ['string'] }],
      { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, tags: { type: 'array', items: { type: 'string' } } }, required: ['key'] } },
    ],
    ['a map', { '[key]': 'number' }, { type: 'object', values: { type: 'number' } }],
    [
      'a map of objects',
      { '[key]': { label: 'string' } },
      { type: 'object', values: { type: 'object', properties: { label: { type: 'string' } }, required: ['label'] } },
    ],
    [
      'an object with a map beside its fields',
      { id: 'string', '[key]': 'string' },
      { type: 'object', properties: { id: { type: 'string' } }, required: ['id'], values: { type: 'string' } },
    ],
    [
      'fields named like the long form',
      { 'type!': 'string', 'required?': 'boolean', description: 'string' },
      { type: 'object', properties: { type: { type: 'string' }, required: { type: 'boolean' }, description: { type: 'string' } }, required: ['type', 'description'] },
    ],
  ];
  for (const [name, short, long] of pairs) {
    test(`${name} is read`, () => expect(expandSchema(short)).toEqual(long));
    test(`${name} is written`, () => expect(shortenSchema(long)).toEqual(short));
  }

  test('the long form is read as it is', () => {
    const long: Schema = { type: 'string', description: 'The name.' };
    expect(expandSchema(long)).toBe(long);
    expect(expandSchema({})).toEqual({});
  });

  test('a shape with a description stays long, inside a short object', () => {
    const long: Schema = { type: 'object', properties: { gap: { enum: ['a', 'b'], description: 'How far apart.' }, wide: { type: 'boolean' } }, required: [] };
    expect(shortenSchema(long)).toEqual({ 'gap?': { enum: ['a', 'b'], description: 'How far apart.' }, 'wide?': 'boolean' });
  });

  test('what cannot be written short stays long', () => {
    for (const long of [{ enum: ['only'] }, { enum: ['1', '2'] }, { enum: ['a | b', 'c'] }, { type: 'object', properties: { a: { type: 'string' } } }] as Schema[]) {
      expect(expandSchema(shortenSchema(long))).toEqual(long);
    }
    // No list of required fields is not the same as an empty one, so it is kept as it was.
    const noRequired: Schema = { type: 'object', properties: { a: { type: 'string' } } };
    expect(shortenSchema(noRequired)).toBe(noRequired);
  });

  test('a shape that cannot be read is said, and read as anything', () => {
    const problems: string[] = [];
    expect(expandSchema({ title: 'text' }, problems, 'page: content.shape')).toEqual({ type: 'object', properties: { title: {} }, required: ['title'] });
    expect(problems).toEqual(['page: content.shape.title: "text" is not a shape. Use string, number, integer, boolean, object, array, file, a named shape (rich-text, picture), or a list of values such as "small | large"']);
  });

  test('a field called type, among other fields, is a field (#375)', () => {
    const problems: string[] = [];
    expect(expandSchema({ search: 'string', type: 'string', items: ['string'] }, problems)).toEqual({
      type: 'object',
      properties: { search: { type: 'string' }, type: { type: 'string' }, items: { type: 'array', items: { type: 'string' } } },
      required: ['search', 'type', 'items'],
    });
    expect(problems).toEqual([]);
    // With only the long form's own keys it is the long form, as it always was.
    expect(expandSchema({ type: 'string', description: 'The name.' })).toEqual({ type: 'string', description: 'The name.' });
  });

  test('a bare field called type is caught', () => {
    const problems: string[] = [];
    expandSchema({ type: 'submit | button', description: 'string' }, problems, 'button: props');
    expect(problems[0]).toContain('write "type!" or "type?"');
  });
});

describe('placed blocks', () => {
  test('a name that is a slot and a setting is the setting when no list is written', () => {
    const cards: CardIndex = { span: { props: { type: 'object', properties: { end: { type: 'string' } } }, slots: ['start', 'end'] } };
    expect(expandNode({ span: { end: '17:00' } }, cards)).toEqual({ use: 'span', props: { end: '17:00' } });
    expect(expandNode({ span: { end: [] } }, cards)).toEqual({ use: 'span', slots: { end: [] } });
  });

  const pairs: readonly (readonly [string, unknown, CompositionNode])[] = [
    ['settings and words side by side', { heading: { rank: 2, text: '#bio.title' } }, { use: 'heading', props: { rank: 2 }, text: { text: { $word: 'bio.title' } } }],
    [
      'children given directly',
      { stack: [{ heading: { text: '@title' } }, { outlet: 'body' }] },
      { use: 'stack', slots: { items: [{ use: 'heading', text: { text: { $bind: 'title' } } }, { outlet: 'body' }] } },
    ],
    [
      'children beside settings',
      { stack: { gap: 'small', children: [{ heading: { text: '@title' } }] } },
      { use: 'stack', props: { gap: 'small' }, slots: { items: [{ use: 'heading', text: { text: { $bind: 'title' } } }] } },
    ],
    [
      'named slots',
      { layout: { header: [{ heading: { text: '#a' } }], main: [] } },
      { use: 'layout', slots: { header: [{ use: 'heading', text: { text: { $word: 'a' } } }], main: [] } },
    ],
    [
      'a repeat, a condition and a container',
      { stack: { each: '@content.shows as show', when: { '@show.link': 'equals', to: '' }, container: 'page', children: [] } },
      { use: 'stack', each: { $bind: 'content.shows' }, as: 'show', when: { $bind: 'show.link', via: 'equals', args: { to: '' } }, container: 'page', slots: { items: [] } },
    ],
    [
      'how a block arrives and goes',
      { stack: { when: '@state.flag.on', enter: 'rise', leave: 'fade', children: [] } },
      { use: 'stack', when: { $bind: 'state.flag.on' }, enter: 'rise', leave: 'fade', slots: { items: [] } },
    ],
    [
      'a handle and a pointer at it (0053)',
      { stack: [{ heading: { handle: 'title', text: '#a' } }, { stack: { gap: '@handle.title', children: [] } }] },
      { use: 'stack', slots: { items: [{ use: 'heading', text: { text: { $word: 'a' } }, handle: 'title' }, { use: 'stack', props: { gap: { $bind: 'handle.title' } }, slots: { items: [] } }] } },
    ],
    [
      'settings on the handles of a composition (0053)',
      { button: { label: '#go', 'close.tap': 'roomy', 'close.look': '@props.look', 'title.rank': 3 } },
      { use: 'button', text: { label: { $word: 'go' } }, reach: { close: { tap: 'roomy', look: { $bind: 'props.look' } }, title: { rank: 3 } } },
    ],
    [
      'events',
      { button: { label: '#go', 'on press': 'signup.start', 'on hold': { 'plans.choose': { plan: '@plan.id' } } } },
      { use: 'button', text: { label: { $word: 'go' } }, on: { press: { action: 'signup.start' }, hold: { action: 'plans.choose', args: { plan: { $bind: 'plan.id' } } } } },
    ],
    [
      'several steps for one event',
      { button: { label: '#go', 'on press': ['signup.start', { set: { 'local.saved': true } }, { raise: { saved: { plan: '@plan.id' } } }, { close: 'edit' }] } },
      {
        use: 'button',
        text: { label: { $word: 'go' } },
        on: { press: [{ action: 'signup.start' }, { set: { 'local.saved': true } }, { raise: 'saved', args: { plan: { $bind: 'plan.id' } } }, { close: 'edit' }] },
      },
    ],
  ];
  for (const [name, short, long] of pairs) {
    test(`${name} are read`, () => expect(expandNode(short, CARDS)).toEqual(long));
    test(`${name} are written`, () => expect(shortenNode(long, CARDS)).toEqual(short));
  }

  test('a long block is read as it is, and its children are still turned', () => {
    const mixed = { use: 'stack', props: { gap: '@not-a-bind' }, slots: { items: [{ heading: { text: '#a' } }] } };
    expect(expandNode(mixed, CARDS)).toEqual({ use: 'stack', props: { gap: '@not-a-bind' }, slots: { items: [{ use: 'heading', text: { text: { $word: 'a' } } }] } });
  });

  test('a block whose names would clash stays long', () => {
    const clash: CompositionNode = { use: 'odd', props: { each: 'x' }, text: { label: { $word: 'a' } } };
    expect(shortenNode(clash, CARDS)).toEqual(clash);
    const twice: CompositionNode = { use: 'odd', props: { label: 'x' }, text: { label: { $word: 'a' } } };
    expect(shortenNode(twice, CARDS)).toEqual(twice);
  });

  test('a name with a dot that is not a handle and a setting stays a setting, so the check can name it', () => {
    expect(expandNode({ button: { label: '#go', 'Close.tap': 'roomy', 'close.tap.more': 'x' } }, CARDS)).toEqual({ use: 'button', text: { label: { $word: 'go' } }, props: { 'Close.tap': 'roomy', 'close.tap.more': 'x' } });
  });

  test('a block with no card keeps every name as a setting, so the check can name it', () => {
    expect(expandNode({ buton: { label: '#go' } }, CARDS)).toEqual({ use: 'buton', props: { label: { $word: 'go' } } });
  });

  test('mistakes in the writing are said', () => {
    const problems: string[] = [];
    expandNode({ layout: [{ heading: { text: '#a' } }] }, CARDS, problems, 'home: composition[0]');
    expandNode({ heading: {}, stack: [] }, CARDS, problems, 'home: composition[1]');
    expandNode({ heading: 'big' }, CARDS, problems, 'home: composition[2]');
    expect(problems).toEqual([
      'home: composition[0].layout: "children" is for a block with one slot. "layout" has header, main. Name the slot',
      'home: composition[1]: a placed block has one name, as { "name": { ... } }. This one has heading, stack',
      'home: composition[2]: after "heading" comes its settings as an object, or its children as a list',
    ]);
  });

  test('a list of steps that is empty, or holds a list, is said', () => {
    const problems: string[] = [];
    expandNode({ button: { label: '#go', 'on press': [] } }, CARDS, problems, 'home: composition[0]');
    expandNode({ button: { label: '#go', 'on press': ['signup.start', ['plans.choose']] } }, CARDS, problems, 'home: composition[1]');
    expect(problems).toEqual([
      'home: composition[0].button.on press: a list of steps has at least one step, as ["plans.choose", { "close": "edit" }]',
      'home: composition[1].button.on press[1]: a step is one action, set, raise, open or close, never a list',
    ]);
  });
});

describe('when a step acts (0134)', () => {
  test('is written beside the step in the short form, and comes back as it was', () => {
    const written = {
      button: {
        label: '#go',
        'on value': [
          { debounce: 300, 'books.search': { words: '@event.value' } },
          { once: true, 'books.opened': {} },
          { throttle: 200, set: { 'local.words': '@event.value' } },
          { delay: 500, raise: 'typed' },
        ],
      },
    };
    const long = expandNode(written, CARDS);
    expect(long.on).toEqual({
      value: [
        { action: 'books.search', args: { words: { $bind: 'event.value' } }, debounce: 300 },
        { action: 'books.opened', once: true },
        { set: { 'local.words': { $bind: 'event.value' } }, throttle: 200 },
        { raise: 'typed', delay: 500 },
      ],
    });
    expect(shortenNode(long, CARDS)).toEqual(written);
    // The long form reads as it is written.
    expect(expandNode(long as never, CARDS)).toEqual(long);
  });

  test('a wait with nothing to do is said', () => {
    const problems: string[] = [];
    expandNode({ button: { label: '#go', 'on value': { debounce: 300 } } }, CARDS, problems, 'home: composition[0]');
    expect(problems).toHaveLength(1);
  });
});

describe('every card in the sample', () => {
  const folders = ['atoms', 'compositions', 'pages'].map(folder => join(ROOT, 'definition', folder)).concat(join(ROOT, 'registered'), ...readdirSync(join(ROOT, 'recipes')).map(name => join(ROOT, 'recipes', name, 'blocks')).filter(folder => existsSync(folder)));
  const files = folders.flatMap(folder => readdirSync(folder).filter(name => name.endsWith('.json')).map(name => join(folder, name)));

  test('turns into the shorthand and back without changing', () => {
    expect(files.length).toBeGreaterThan(80);
    for (const file of files) {
      const written = JSON.parse(readFileSync(file, 'utf8')) as WrittenCard;
      const long = expandCardComposition(expandCardShapes(written), SAMPLE.entries);
      const short = JSON.parse(print(shortenCard(long, SAMPLE.entries))) as WrittenCard;
      const problems: string[] = [];
      expect(expandCardComposition(expandCardShapes(short, problems), SAMPLE.entries, problems)).toEqual(long);
      expect(problems).toEqual([]);
    }
  });
});

describe('formatting a whole definition', () => {
  let dir = '';
  const sizeOf = (root: string): number =>
    ['compositions', 'pages'].flatMap(folder => readdirSync(join(root, folder)).map(name => readFileSync(join(root, folder, name), 'utf8').split('\n').length)).reduce((sum, lines) => sum + lines, 0);

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'inregister-format-'));
    cpSync(join(ROOT, 'definition'), join(dir, 'definition'), { recursive: true });
    cpSync(join(ROOT, 'registered'), join(dir, 'registered'), { recursive: true });
    cpSync(join(ROOT, 'recipes'), join(dir, 'recipes'), { recursive: true });
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  test('the shorthand means the same, is shorter, and formatting twice changes nothing', () => {
    const root = join(dir, 'definition');
    const before = loadDefinition(root);
    const longLines = sizeOf(root);
    formatDefinition(root, { long: true });
    const longFormLines = sizeOf(root);

    const first = formatDefinition(root);
    expect(first.problems).toEqual([]);
    expect(first.changed.length).toBeGreaterThan(50);
    const after = loadDefinition(root);
    expect(after.loadProblems).toEqual(before.loadProblems);
    expect(after.entries).toEqual(before.entries);
    expect(after.contract).toEqual(before.contract);
    expect(after.helpers).toEqual(before.helpers);
    // Each repeated list's key (0053) is one more line in either form, so the short form is a little over two thirds (a little over 0.70 since the atoms page lists every recipe, 0062).
    expect(sizeOf(root)).toBeLessThan(longFormLines * 0.71);
    expect(longLines).toBeGreaterThan(0);

    expect(formatDefinition(root).changed).toEqual([]);
    expect(formatDefinition(root, { dryRun: true, long: true }).changed.length).toBeGreaterThan(50);
  });

  test('the long form means the same too', () => {
    const root = join(dir, 'definition');
    const before = loadDefinition(root);
    formatDefinition(root, { long: true });
    expect(loadDefinition(root).entries).toEqual(before.entries);
    expect(formatDefinition(root, { long: true }).changed).toEqual([]);
  });

  test('a definition with a mistake in its shorthand is not rewritten', () => {
    const root = join(dir, 'definition');
    const file = join(root, 'compositions', readdirSync(join(root, 'compositions'))[0] ?? '');
    const card = JSON.parse(readFileSync(file, 'utf8')) as WrittenCard;
    const broken = `${JSON.stringify({ ...card, composition: [{ heading: {}, stack: [] }] })}\n`;
    writeFileSync(file, broken);
    const result = formatDefinition(root);
    expect(result.problems.length).toBeGreaterThan(0);
    expect(readFileSync(file, 'utf8')).toBe(broken);
  });
});

describe('a map shape', () => {
  const map: Schema = { type: 'object', values: { type: 'number' } };

  test('validate checks every value and allows any name', () => {
    expect(validate({ a: 1, b: 2 }, map)).toEqual([]);
    expect(validate({ a: 'x' }, map)).toEqual(['a must be number, but is string']);
  });

  test('provides compares the values of a map', () => {
    expect(provides({ type: 'object', properties: { a: { type: 'number' } }, required: ['a'] }, map)).toEqual([]);
    expect(provides({ type: 'object', properties: { a: { type: 'string' } }, required: ['a'] }, map)).toEqual(['"a" should be number, but is string']);
  });

  test('schemaAt follows any name into the values', () => {
    expect(schemaAt(map, ['anything'])).toEqual({ type: 'number' });
  });

  test('it is typed as a record, not as an empty object', () => {
    expect(toTypeScript(map)).toBe('Readonly<Record<string, number>>');
    expect(toTypeScript({ type: 'object' })).toBe('Record<string, never>');
  });
});

describe('named shapes (#133)', () => {
  test('a name reads as its tree spelled out, wherever a short shape may go', () => {
    expect(expandSchema('rich-text')).toEqual(NAMED_SHAPES['rich-text'] as Schema);
    expect(expandSchema('picture')).toEqual(NAMED_SHAPES['picture'] as Schema);
    const problems: string[] = [];
    expect(expandSchema({ title: 'string', 'body?': 'rich-text', gallery: ['picture'] }, problems)).toEqual({
      type: 'object',
      properties: { title: { type: 'string' }, body: NAMED_SHAPES['rich-text'] as Schema, gallery: { type: 'array', items: NAMED_SHAPES['picture'] as Schema } },
      required: ['title', 'gallery'],
    });
    expect(problems).toEqual([]);
  });

  test('each read is its own copy, so changing one changes no other', () => {
    const one = expandSchema('picture') as { required: string[] };
    one.required.push('width');
    expect(namedShape('picture')?.required).toEqual(['src', 'alt']);
    expect(namedShape('not-a-shape')).toBeUndefined();
    expect(namedShape('constructor')).toBeUndefined();
  });

  test('the tree spelled out is written back as its name, and turns back into the same tree', () => {
    for (const [name, tree] of Object.entries(NAMED_SHAPES)) {
      expect(shortenSchema(structuredClone(tree))).toBe(name);
      expect(expandSchema(shortenSchema(tree))).toEqual(tree);
    }
    // Anything that differs from the tree, even by a description, stays as it was written.
    const described = { ...structuredClone(NAMED_SHAPES['picture'] as Schema), description: 'A photo.' };
    expect(shortenSchema(described)).not.toBe('picture');
  });

  test("rich-text gives what the rich-text block's value takes, and picture what the image block's picture takes", () => {
    const richText = SAMPLE.entries['rich-text']?.props?.properties?.['value'];
    const picture = SAMPLE.entries['image']?.props?.properties?.['picture'];
    if (richText === undefined || picture === undefined) throw new Error('the sample has no rich-text value or image picture');
    expect(provides(NAMED_SHAPES['rich-text'] as Schema, richText)).toEqual([]);
    expect(provides(NAMED_SHAPES['picture'] as Schema, picture)).toEqual([]);
    expect(provides(picture, NAMED_SHAPES['picture'] as Schema)).toEqual([]);
  });

  test('a rich text value with a picture from content fits the named shape', () => {
    const value = [
      { heading: 2, parts: [{ text: 'Our story' }] },
      { parts: [{ text: 'We are ' }, { text: 'loud', bold: true }, { break: true }, { text: 'here', link: 'https://example.com' }] },
      { item: 'bullets', depth: 2, parts: [{ text: 'Rye' }] },
      { picture: { src: 'https://images.example/a.jpg', alt: 'A field', width: 800, height: 600 } },
      { leftOut: 'a quote' },
    ];
    expect(validate(value, expandSchema('rich-text'))).toEqual([]);
    expect(validate([{ picture: { src: 'https://images.example/a.jpg' } }], expandSchema('rich-text'))).toEqual(['value[0].picture is missing "alt"']);
  });
});

describe('an action written in the shorthand (#137)', () => {
  const written = {
    'view.open': {
      purpose: 'Opens one item.',
      takes: { id: 'string' },
      sets: { 'view.item': '@args.id', 'view.label': '\\@home', 'view.open': true },
      runs: [{ action: 'log.note', with: { what: '@args.id' } }],
    },
  };

  test('reads "@args.id" in sets and in runs the way a page reads it: as a bind', () => {
    const [action] = Object.values(expandItems(written, 'state/view.json')) as unknown as { sets: Record<string, unknown>; runs: { with: Record<string, unknown> }[] }[];
    expect(action?.sets).toEqual({ 'view.item': { $bind: 'args.id' }, 'view.label': '@home', 'view.open': true });
    expect(action?.runs[0]?.with).toEqual({ what: { $bind: 'args.id' } });
  });

  test('writes the same short form back, so pages and state files read alike', () => {
    const long = expandItems(written, 'state/view.json');
    expect(shortenItems(long)).toEqual(written);
    expect(sameData(expandItems(shortenItems(long), 'x'), long)).toBe(true);
  });
});

describe("a card's props are its settings, whatever they are called (#375)", () => {
  test('a setting called items, enum, required or properties is a setting', () => {
    for (const name of ['items', 'enum', 'required', 'properties']) {
      expect(expandCardShapes({ name: 'x', props: { [name]: ['string'] } })['props']).toEqual({ type: 'object', properties: { [name]: { type: 'array', items: { type: 'string' } } }, required: [name] });
    }
  });

  test('the long form stays as it is written', () => {
    const long = { type: 'object', properties: { a: { type: 'string' } }, required: ['a'] };
    expect(expandCardShapes({ name: 'x', props: long })['props']).toEqual(long);
  });
});

test('a card whose slots are no list is still read, so the check can say what is wrong with it', () => {
  const cards = { box: { slots: { body: {} } } } as unknown as CardIndex;
  expect(() => expandCardComposition({ name: 'page', composition: [{ box: { body: [] } }, { use: 'box', body: [] }] } as unknown as WrittenCard, cards)).not.toThrow();
});

test('a list of values for each screen fits a setting that may change with the screen, and no other', () => {
  const wanted: Schema = { enum: ['along', 'down'], responsive: true };
  expect(provides({ enum: ['down md:along', 'along'] }, wanted)).toEqual([]);
  expect(provides({ enum: ['down md:across'] }, wanted)).toHaveLength(1);
  expect(provides({ enum: ['down md:along'] }, { enum: ['along', 'down'] })).toHaveLength(1);
});
