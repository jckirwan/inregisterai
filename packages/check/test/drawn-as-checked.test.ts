import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { namedShape } from '@inregister/definition';
import type { BlockCard, CompositionNode, Definition } from '@inregister/definition';
import { addComposite, addPage, checkWith, codes, entry, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** What the check says and the page draws must be the same thing. Each of these passed once, and drew something else. */

type Card = Omit<BlockCard, 'file' | 'kind' | 'purpose'>;

const card = (name: string, extra: Partial<Card>): Card => ({ name, level: 'block', ...extra }) as Card;

/** A card placed by a page that hands it `props`, with the page's content of the shape and words given. */
function placed(one: Card, props: Readonly<Record<string, unknown>>, content?: { shape: object; value: object }) {
  return (d: Mutable<Definition>): void => {
    addComposite(d, one);
    addPage(d, [{ use: one.name, props }], content === undefined ? {} : { content: { key: 'drawn', shape: content.shape as never } });
    if (content !== undefined) (d.content as Record<string, unknown>)['drawn'] = Object.fromEntries(d.manifest.languages.map(language => [language, content.value]));
  };
}

const words = (text: unknown): CompositionNode => ({ use: 'text', text: { text: text as never } });

const rowsOf = (n: number): CompositionNode[] => [{ use: 'stack', slots: { items: Array.from({ length: n }, () => words({ $bind: 'text.a' })) } }];
const one = { a: { shape: 'plain', required: true, purpose: 'A.' } } as const;
/** Two cards that arrange their blocks nearly the same way. */
const near = (first: Partial<Card>, second: Partial<Card> = {}) =>
  checkWith(d => {
    addComposite(d, card('near-one', { composition: rowsOf(6), text: one, ...first }));
    addComposite(d, card('near-two', { composition: rowsOf(7), text: one, ...second }));
  });

describe('distinctFrom that is not a list', () => {
  for (const written of [{ name: 'near-two', reason: 'x' }, 5, ['near-two'], [{ reason: 'no name' }]]) {
    test(`${JSON.stringify(written)} is refused, not a crash`, () => {
      expect(codes(near({ distinctFrom: written as never }))).toContain('IR404');
    });
  }
});

describe("cards marked as a site's own", () => {
  const twins = (first: Partial<Card>, second: Partial<Card>) => near(first, second).filter(problem => problem.code === 'IR403');
  test('are warned about, not refused', () => {
    expect(twins({ own: true }, {}).map(problem => problem.severity)).toEqual(['warning']);
    expect(twins({}, { own: true }).map(problem => problem.severity)).toEqual(['warning']);
  });
  test('unmarked cards are still refused', () => {
    expect(twins({}, {}).map(problem => problem.severity)).toEqual(['error']);
  });
  test('the mark is true or false', () => {
    expect(codes(near({ own: 'yes' as never }))).toContain('IR404');
  });
});

describe('a local value that starts with a bind', () => {
  const picker = (start: unknown, shape: object): Card =>
    card('seeded-words', { props: { type: 'object', properties: { start: { type: 'string' } } }, local: { v: { shape: shape as never, start } }, composition: [words({ $bind: 'local.v' })] });
  for (const [start, shape] of [['@props.start', { type: 'string' }], ['@props.start', {}], [{ from: '@content.title' }, {}]] as const) {
    test(`${JSON.stringify(start)} is refused`, () => {
      expect(codes(checkWith(d => addComposite(d, picker(start, shape))))).toContain('IR358');
    });
  }
  test('words that only hold an @ are plain data', () => {
    expect(codes(checkWith(d => addComposite(d, picker('@someone', { type: 'string' }))))).not.toContain('IR358');
  });
});

const photo = namedShape('picture') as object;
const blank = { src: '/a.jpg', alt: ' ' };

describe('a picture from content, through a card that takes it', () => {
  const frame = card('framed', { props: { type: 'object', properties: { photo } as never }, composition: [{ use: 'image', props: { picture: { $bind: 'props.photo' } } }] });
  const strip = card('strip', {
    props: { type: 'object', properties: { photos: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, photo } } } } as never },
    composition: [{ use: 'image', each: { $bind: 'props.photos' }, as: 'one', key: { $bind: 'one.key' }, props: { picture: { $bind: 'one.photo' } } }],
  });
  const list = { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, photo } } };

  test('handed straight on, a blank alt is refused', () => {
    const found = checkWith(placed(frame, { photo: { $bind: 'content.photo' } }, { shape: { type: 'object', properties: { photo } }, value: { photo: blank } }));
    expect(codes(found)).toContain('IR828');
  });
  test('inside a list the page repeats over', () => {
    const found = checkWith(d => {
      placed(frame, {}, { shape: { type: 'object', properties: { list } }, value: { list: [{ key: 'a', photo: blank }] } })(d);
      const page = Object.values(d.entries).find(one => one.level === 'page' && (one as { content?: { key: string } }).content?.key === 'drawn') as Mutable<BlockCard>;
      page.composition = [{ use: 'framed', each: { $bind: 'content.list' }, as: 'item', key: { $bind: 'item.key' }, props: { photo: { $bind: 'item.photo' } } }] as never;
    });
    expect(codes(found)).toContain('IR828');
  });
  test('as a list setting the card repeats over, through two cards', () => {
    const found = checkWith(d => {
      addComposite(d, strip);
      placed(card('outer', { props: strip.props as never, composition: [{ use: 'strip', props: { photos: { $bind: 'props.photos' } } }] }), { photos: { $bind: 'content.list' } }, { shape: { type: 'object', properties: { list } }, value: { list: [{ key: 'a', photo: blank }] } })(d);
    });
    expect(codes(found)).toContain('IR828');
  });
  test('with alt words it passes', () => {
    const found = checkWith(placed(frame, { photo: { $bind: 'content.photo' } }, { shape: { type: 'object', properties: { photo } }, value: { photo: { src: '/a.jpg', alt: 'A cat' } } }));
    expect(codes(found).filter(code => code.startsWith('IR82'))).toEqual([]);
  });
});

describe('a count of columns handed to a card as words', () => {
  const grid = card('any-grid', { props: { type: 'object', properties: { cols: { type: 'string' } } }, composition: [{ use: 'columns', props: { columns: { $bind: 'props.cols' } }, slots: { items: [words({ $bind: 'text.a' })] } }], text: { a: { shape: 'plain', required: true, purpose: 'A.' } } });
  const wide = (cols: string) => checkWith(d => addPage(d, [{ use: (addComposite(d, grid), 'any-grid'), props: { cols }, text: { a: { $word: 'plans.choose' } } }]));
  test('one that cannot be read is refused at the use', () => {
    expect(codes(wide('8:4:4:8'))).toContain('IR122');
  });
  test('one that can be read passes', () => {
    expect(codes(wide('1 md:2'))).not.toContain('IR122');
  });
});

describe('a data colour bound into the tone of words', () => {
  const failing = (d: Mutable<Definition>, one: Card) => addComposite(d, one);
  const toned = (tone: unknown, props?: Card['props']): Card =>
    card('toned', { ...(props === undefined ? {} : { props }), composition: [{ use: 'text', props: { tone: tone as never }, text: { text: { $bind: 'text.a' } } }], text: { a: { shape: 'plain', required: true, purpose: 'A.' } } });
  const said = (one: Card) => codes(checkWith(d => failing(d, one)));
  test('through a setting of the card that lists data colours', () => {
    expect(said(toned({ $bind: 'props.t' }, { type: 'object', properties: { t: { enum: ['data-1', 'data-2', 'data-3', 'data-4', 'data-5', 'data-6', 'data-7', 'data-8'] } } }))).toContain('IR513');
  });
  test('through match', () => {
    expect(said(toned({ $bind: 'props.on', via: 'match', args: { to: true, then: 'data-3', else: 'text' } }, { type: 'object', properties: { on: { type: 'boolean' } } }))).toContain('IR513');
  });
  test('a match of plain tones passes', () => {
    expect(said(toned({ $bind: 'props.on', via: 'match', args: { to: true, then: 'action', else: 'text' } }, { type: 'object', properties: { on: { type: 'boolean' } } }))).not.toContain('IR513');
  });
});

describe('equals against a value that is another kind', () => {
  const coded = (enumOf: readonly (string | number)[], to: unknown): Card =>
    card('status-words', { props: { type: 'object', properties: { code: { enum: [...enumOf] } } }, composition: [{ ...words({ $bind: 'text.a' }), when: { $bind: 'props.code', via: 'equals', args: { to } } } as CompositionNode], text: { a: { shape: 'plain', required: true, purpose: 'A.' } } });
  test('the word "404" never equals the number 404', () => {
    expect(codes(checkWith(d => addComposite(d, coded([200, 404], '404'))))).toContain('IR360');
  });
  test('the number passes, and so does a word in a list of words', () => {
    expect(codes(checkWith(d => addComposite(d, coded([200, 404], 404))))).not.toContain('IR360');
    expect(codes(checkWith(d => addComposite(d, coded(['ok', 'missing'], 'missing'))))).not.toContain('IR360');
  });
});

describe('roving-focus over controls it does not reach', () => {
  const press: CompositionNode = { use: 'button', text: { label: { $bind: 'text.a' } as never } };
  const set = (items: readonly CompositionNode[]) =>
    codes(checkWith(d => addComposite(d, card('a-set', { composition: [{ use: 'stack', behaviours: [{ use: 'roving-focus' }], slots: { items } }], text: { a: { shape: 'plain', required: true, purpose: 'A.' } } }))));
  const row = (...items: CompositionNode[]): CompositionNode => ({ use: 'row', slots: { items } });
  test('buttons inside rows are warned about', () => {
    expect(set([row(press), row(press)])).toContain('IR361');
    expect(set([{ use: 'card', slots: { body: [row(press)] } }])).toContain('IR361');
  });
  test('buttons straight in the set, or in an option-group, are reached', () => {
    expect(set([press, press])).not.toContain('IR361');
    expect(set([{ use: 'option-group', slots: { options: [press] } }, press])).not.toContain('IR361');
  });
  test('a part with its own roving-focus looks after itself', () => {
    expect(set([{ use: 'row', behaviours: [{ use: 'roving-focus' }], slots: { items: [press] } }, press])).not.toContain('IR361');
  });
});
