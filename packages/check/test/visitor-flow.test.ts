/** Every route a visitor's value can take to a slice that is not marked as theirs (0060, IR670). */
import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { checkWith, SAMPLE, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

type Loose = Record<string, any>;

const words = { type: 'string' };
const object = (properties: Loose): Loose => ({ type: 'object', properties, required: Object.keys(properties) });
const bind = (path: string): Loose => ({ $bind: path });
const slice = (more: Loose = {}): Loose => ({ purpose: 'Test.', shape: object({ x: words }), initial: { x: '' }, ...more });
const label: Loose = { use: 'field-label', props: { for: 'word' }, text: { text: bind('content.title') } };
const field = (more: Loose): Loose => ({ use: 'text-field', props: { name: 'word' }, text: { label: bind('content.title') }, ...more });
const button = (on: Loose): Loose => ({ use: 'button', text: { label: bind('content.title') }, on: { press: on } });
const changes = (action: string): Loose => ({ on: { change: { action, args: { x: bind('event.value') } } } });
/** Keeps what it is given in the plain slice. */
const keep: Loose = { purpose: 'Keeps.', takes: object({ x: words }), sets: { 'plain.x': bind('args.x') } };

interface Given {
  readonly actions?: Loose;
  readonly nodes?: Loose[];
  readonly cards?: Loose[];
  /** What the public call that reads is asked with. */
  readonly asked?: Loose;
  readonly marked?: boolean;
}

/** The IR670 problems of a page over a visitor's call, a public call, the visitor's slice `mine` and the unmarked slice `plain`. */
function refused({ actions = {}, nodes = [], cards = [], asked, marked = false }: Given): { where: string; fix: string }[] {
  const problems = checkWith(definition => {
    const d = definition as unknown as Loose;
    const slices: Loose = { mine: slice({ visitor: true }), plain: slice(marked ? { visitor: true } : {}) };
    const all: Loose = { 'plain.keep': keep, ...actions };
    Object.assign(d['contract'].state, slices);
    Object.assign(d['contract'].actions, all);
    for (const owner of new Set([...Object.keys(slices), ...Object.keys(all).map(name => name.split('.')[0] as string)])) {
      d['owners'][owner] = {
        name: owner,
        file: `state/${owner}.json`,
        purpose: 'Test.',
        slices: owner in slices ? { [owner]: slices[owner] } : {},
        actions: Object.fromEntries(Object.entries(all).filter(([name]) => name.startsWith(`${owner}.`))),
        extra: [],
      };
    }
    const returns = object({ x: words });
    const call = (name: string, method: string, path: string, more: Loose = {}): void => {
      d['contract'].calls[name] = { purpose: 'Test.', backend: { method, path }, returns, ...more };
      d['contract'].backend.paths[path] = { [method.toLowerCase()]: { returns } };
    };
    call('me.mine', 'GET', '/mine', { visitor: true, changes: { by: [] } });
    call('public.find', 'POST', '/find', { takes: object({ word: words }) });
    call('public.list', 'GET', '/public', { changes: { by: [] }, ...(asked === undefined ? {} : { takes: object({ x: words }) }) });
    for (const card of cards) d['entries'][card['name']] = card;
    d['entries']['list-page'] = {
      name: 'list-page', level: 'page', kind: 'composition', route: '/list-test', purpose: 'Test.', file: 'pages/list.json',
      content: (SAMPLE.entries['pricing-page'] as unknown as Loose)['content'],
      data: { found: { call: 'public.list', ...(asked === undefined ? {} : { input: asked }) }, mine: { call: 'me.mine' } }, composition: nodes,
    };
  });
  return problems.filter(problem => problem.code === 'IR670').map(problem => ({ where: problem.where, fix: problem.fix ?? '' }));
}

const fromMine: Loose = bind('data.mine.x');

describe('IR670 a visitor\'s value reaches only a slice marked as theirs', () => {
  const loads: Loose = { purpose: 'Loads.', call: 'me.mine', sets: { 'plain.x': bind('result.x') } };
  const cases: [string, Given][] = [
    ['the answer of a visitor\'s call, set straight', { actions: { 'me.load': loads } }],
    ['handed on with runs', { actions: { 'me.load': { purpose: 'Loads.', call: 'me.mine', runs: [{ action: 'plain.keep', with: { x: bind('result.x') } }] } } }],
    ['an argument a page hands from the visitor\'s data', { nodes: [button({ action: 'plain.keep', args: { x: fromMine } })] }],
    ['an argument a page hands from the visitor\'s slice', { nodes: [button({ action: 'plain.keep', args: { x: bind('state.mine.x') } })] }],
    ['typed over in a field filled from their slice', { nodes: [label, field({ props: { name: 'word', value: bind('state.mine.x') }, ...changes('plain.keep') })] }],
    [
      'raised by a composition',
      {
        cards: [
          {
            name: 'raiser', level: 'molecule', kind: 'composition', purpose: 'Test.', file: 'compositions/raiser.json',
            props: object({ word: words }),
            text: { go: { shape: 'plain', required: true, purpose: 'Words.' } },
            events: { picked: object({ x: words }) },
            composition: [{ use: 'button', text: { label: bind('text.go') }, on: { press: { raise: 'picked', args: { x: bind('props.word') } } } }],
          },
        ],
        nodes: [{ use: 'raiser', props: { word: fromMine }, text: { go: bind('content.title') }, on: { picked: { action: 'plain.keep', args: { x: bind('event.x') } } } }],
      },
    ],
    [
      'held in a local value on the way',
      {
        cards: [
          {
            name: 'holder', level: 'molecule', kind: 'composition', purpose: 'Test.', file: 'compositions/holder.json',
            props: object({ word: words }),
            text: { go: { shape: 'plain', required: true, purpose: 'Words.' } },
            local: { held: { shape: words, start: bind('props.word') } },
            events: { picked: object({ x: words }) },
            composition: [{ use: 'button', text: { label: bind('text.go') }, on: { press: { raise: 'picked', args: { x: bind('local.held') } } } }],
          },
        ],
        nodes: [{ use: 'holder', props: { word: fromMine }, text: { go: bind('content.title') }, on: { picked: { action: 'plain.keep', args: { x: bind('event.x') } } } }],
      },
    ],
    [
      'the answer of a public call an action asked with it',
      {
        actions: { 'public.look': { purpose: 'Looks.', takes: object({ word: words }), call: 'public.find', sets: { 'plain.x': bind('result.x') } } },
        nodes: [button({ action: 'public.look', args: { word: fromMine } })],
      },
    ],
    [
      'the answer of a public call asked with what a form holds',
      {
        actions: { 'public.look': { purpose: 'Looks.', call: 'public.find', sets: { 'plain.x': bind('result.x') } } },
        nodes: [label, field({ props: { name: 'word', value: fromMine } }), button({ action: 'public.look' })],
      },
    ],
    [
      'an item of a public call asked with their slice',
      { asked: { x: bind('state.mine.x') }, nodes: [button({ action: 'plain.keep', args: { x: bind('data.found.x') } })] },
    ],
  ];

  for (const [name, given] of cases) {
    test(name, () => {
      const problems = refused(given);
      expect(problems.map(one => one.fix)).toEqual(['Add "visitor": true to "plain" in state/plain.json.']);
      // Marked, the same definition is accepted.
      expect(refused({ ...given, marked: true })).toEqual([]);
    });
  }

  test('a public value, a value written in the definition and a press beside their data say nothing', () => {
    expect(refused({ nodes: [button({ action: 'plain.keep', args: { x: bind('data.found.x') } })] })).toEqual([]);
    expect(refused({ nodes: [{ use: 'heading', props: { rank: 1 }, text: { text: fromMine } }, button({ action: 'plain.keep', args: { x: 'all' } })] })).toEqual([]);
  });
});

/** What the visitor pressed or typed may stand in the address; what was taken from their data may not (0092). */
describe('a marked slice may keep what was pressed or typed in the address', () => {
  const address = (given: Given): string[] => {
    const codes = checkWith(definition => {
      const d = definition as unknown as Loose;
      const more: Loose = { purpose: 'Test.', shape: object({ q: words }), initial: { q: '' }, visitor: true, address: { q: 'q' } };
      const actions: Loose = { 'list.find': { purpose: 'Searches.', takes: object({ q: words }), sets: { 'list.q': bind('args.q') } } };
      Object.assign(d['contract'].state, { list: more });
      Object.assign(d['contract'].actions, actions);
      d['owners'].list = { name: 'list', file: 'state/list.json', purpose: 'Test.', slices: { list: more }, actions, extra: [] };
      const returns = object({ x: words });
      d['contract'].calls['me.mine'] = { purpose: 'Test.', backend: { method: 'GET', path: '/mine' }, returns, takes: object({ q: words }), visitor: true, changes: { by: [] } };
      d['contract'].backend.paths['/mine'] = { get: { returns } };
      for (const card of given.cards ?? []) d['entries'][card['name']] = card;
      d['entries']['list-page'] = {
        name: 'list-page', level: 'page', kind: 'composition', route: '/list-test', purpose: 'Test.', file: 'pages/list.json', address: ['list'],
        content: (SAMPLE.entries['pricing-page'] as unknown as Loose)['content'],
        data: { mine: { call: 'me.mine', input: { q: bind('state.list.q') } } }, composition: given.nodes ?? [],
      };
    });
    return codes.filter(problem => problem.code === 'IR661' || problem.code === 'IR670').map(problem => problem.code);
  };
  const finds = (value: unknown): Loose => button({ action: 'list.find', args: { q: value } });
  /** A composition given their data, which raises only what was typed in its own field. */
  const box = (raised: Loose): Loose => ({
    name: 'box', level: 'molecule', kind: 'composition', purpose: 'Test.', file: 'compositions/box.json',
    props: object({ shown: words }),
    text: { go: { shape: 'plain', required: true, purpose: 'Words.' } },
    events: { find: object({ q: words }) },
    composition: [{ use: 'text-field', props: { name: 'word' }, text: { label: bind('text.go') }, on: { change: { raise: 'find', args: { q: raised } } } }, { use: 'text', text: { text: bind('props.shown') } }],
  });
  const placed = [{ use: 'box', props: { shown: fromMine }, text: { go: bind('content.title') }, on: { find: { action: 'list.find', args: { q: bind('event.q') } } } }];

  test('words typed, and a choice written in the definition', () => {
    expect(address({ nodes: [label, field({ ...changes('list.find'), on: { change: { action: 'list.find', args: { q: bind('event.value') } } } }), finds('title')] })).toEqual([]);
  });

  test('what a composition raises carries what the raise hands over, not all it was given', () => {
    expect(address({ cards: [box(bind('event.value'))], nodes: placed })).toEqual([]);
    expect(address({ cards: [box(bind('props.shown'))], nodes: placed })).toEqual(['IR661']);
  });

  test('their data never, pressed, typed over or set from a slice of theirs that holds it', () => {
    expect(address({ nodes: [finds(fromMine)] })).toEqual(['IR661']);
    expect(address({ nodes: [label, field({ props: { name: 'word', value: fromMine }, on: { change: { action: 'list.find', args: { q: bind('event.value') } } } })] })).toEqual(['IR661']);
  });
});
