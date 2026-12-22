/** Every route a value can take to a field kept in the page's address (0073, IR661). */
import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { checkWith, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

type Loose = Record<string, any>;

const bind = (path: string, more: Loose = {}): Loose => ({ $bind: path, ...more });
const press = (args: Loose, action = 'list.search'): Loose => ({ on: { press: { action, args } } });
const button = (more: Loose): Loose => ({ use: 'button', text: { label: bind('content.go') }, ...more });
const composition = (name: string, composition: Loose[], more: Loose = {}): Loose => ({ name, level: 'block', kind: 'composition', purpose: 'Test.', file: `compositions/${name}.json`, composition, ...more });

interface Given {
  readonly actions?: Loose;
  readonly nodes?: Loose[];
  readonly cards?: Loose[];
  readonly code?: boolean;
}

/** Says what IR661 says for a list whose `q` is in the address, with these actions, page nodes and compositions added. */
function refused({ actions = {}, nodes = [], cards = [], code = false }: Given): string[] {
  return checkWith(definition => {
    const d = definition as unknown as Loose;
    const slice = (shape: Loose, more: Loose = {}): Loose => ({ purpose: 'Test.', shape: { type: 'object', properties: shape }, initial: {}, ...more });
    const words = { type: 'string' };
    const slices = { list: slice({ q: words, n: words }, { address: { q: 'q' } }), other: slice({ x: words }), mine: slice({ x: words }, { visitor: true }) };
    Object.assign(d['contract'].state, slices);
    const all: Loose = { 'list.search': { purpose: 'Sets the words.', sets: { 'list.q': bind('args.q') } }, ...actions };
    Object.assign(d['contract'].actions, all);
    d['owners'].list = { name: 'list', file: 'state/list.json', purpose: 'Test.', slices, actions: all, extra: [], ...(code ? { code: { web: 'list.ts' } } : {}) };
    const returns = { type: 'object', properties: { email: words, tags: { type: 'array', items: words } } };
    d['contract'].calls['me.save'] = { purpose: 'Test.', backend: { method: 'POST', path: '/me' }, returns };
    d['contract'].calls['me.mine'] = { purpose: 'Test.', backend: { method: 'GET', path: '/mine' }, returns, visitor: true };
    d['contract'].calls['public.list'] = { purpose: 'Test.', backend: { method: 'GET', path: '/public' }, returns };
    for (const card of cards) d['entries'][card['name']] = card;
    d['entries']['list-page'] = {
      name: 'list-page', level: 'page', kind: 'composition', route: '/list-test', purpose: 'Test.', file: 'pages/list.json', address: ['list'],
      data: { found: { call: 'public.list' }, mine: { call: 'me.mine' } }, composition: nodes,
    };
  })
    .filter(problem => problem.code === 'IR661')
    .map(problem => problem.message);
}

const loads = (runs: Loose[], call = 'me.save'): Loose => ({ purpose: 'Loads.', call, runs });
const keeps = (name: string, from: string): Loose => ({ purpose: 'Passes on.', runs: [{ action: name, with: { q: bind(from) } }] });

describe('IR661 a call\'s answer never reaches the address, however it travels', () => {
  const cases: [string, Given][] = [
    ['set straight from the answer', { actions: { 'me.load': { purpose: 'Loads.', call: 'me.save', sets: { 'list.q': bind('result.email') } } } }],
    ['handed to another action with runs', { actions: { 'me.load': loads([{ action: 'list.search', with: { q: bind('result.email') } }]) } }],
    ['through several actions, renamed on the way', { actions: { 'me.load': loads([{ action: 'a.one', with: { word: bind('result.email') } }]), 'a.one': keeps('a.two', 'args.word'), 'a.two': keeps('list.search', 'args.q') } }],
    ['nested in a helper\'s args', { actions: { 'me.load': loads([{ action: 'list.search', with: { q: bind('args.tags', { via: 'added', args: { with: ['x', { deep: bind('result.email') }] } }) } }]) } }],
    ['the whole answer passed, one field read', { actions: { 'me.load': loads([{ action: 'a.one', with: { group: bind('result') } }]), 'a.one': keeps('list.search', 'args.group.email') } }],
    ['the whole of what an action takes passed on', { actions: { 'me.load': loads([{ action: 'a.one', with: { q: bind('result.email') } }]), 'a.one': keeps('a.two', 'args'), 'a.two': keeps('list.search', 'args.q.q') } }],
    ['actions that run each other in a circle', { actions: { 'me.load': loads([{ action: 'a.one', with: { q: bind('result.email') } }]), 'a.one': keeps('a.two', 'args.q'), 'a.two': { purpose: 'Back again.', runs: [{ action: 'a.one', with: { q: bind('args.q') } }, { action: 'list.search', with: { q: bind('args.q') } }] } } }],
    ['the whole slice set at once', { actions: { 'me.load': { purpose: 'Loads.', call: 'me.save', sets: { list: bind('result') } } } }],
    ['a slice filled from a call, set across', { actions: { 'me.load': { purpose: 'Loads.', call: 'me.save', sets: { 'other.x': bind('result.email') } }, 'a.copy': { purpose: 'Copies.', sets: { 'list.q': bind('state.other.x') } } } }],
    ['a slice filled from a call, read by a runs arg', { actions: { 'me.load': { purpose: 'Loads.', call: 'me.save', sets: { 'other.x': bind('result.email') } }, 'a.copy': keeps('list.search', 'state.other.x') } }],
    ['a slice filled from a call, passed by a page', { actions: { 'me.load': { purpose: 'Loads.', call: 'me.save', sets: { 'other.x': bind('result.email') } } }, nodes: [button(press({ q: bind('state.other.x') }))] }],
    ['the visitor\'s own slice, read by a runs arg', { actions: { 'a.copy': keeps('list.search', 'state.mine.x') } }],
    ['a page hands an answer over', { nodes: [button(press({ q: bind('data.found.email') }))] }],
    ['a page hands over an item of an answer', { nodes: [button({ each: bind('data.found.tags'), as: 'tag', key: bind('tag'), ...press({ q: bind('tag') }) })] }],
    ['a setting carries an answer into a composition', { cards: [composition('sender', [button(press({ q: bind('props.word') }))], { props: { type: 'object', properties: { word: { type: 'string' } } } })], nodes: [{ use: 'sender', props: { word: bind('data.found.email') } }] }],
    ['a composition raises what it was given', { cards: [composition('raiser', [button({ on: { press: { raise: 'picked', args: { key: bind('props.word') } } } })], { props: { type: 'object', properties: { word: { type: 'string' } } }, events: { picked: { type: 'object', properties: { key: { type: 'string' } } } } })], nodes: [{ use: 'raiser', props: { word: bind('data.found.email') }, on: { picked: { action: 'list.search', args: { q: bind('event.key') } } } }] }],
    ['a local value holds it on the way', { cards: [composition('holder', [button({ on: { press: [{ set: { 'local.held': bind('props.word') } }, { action: 'list.search', args: { q: bind('local.held') } }] } })], { props: { type: 'object', properties: { word: { type: 'string' } } }, local: { held: { shape: { type: 'string' }, start: '' } } })], nodes: [{ use: 'holder', props: { word: bind('data.found.email') } }] }],
    ['a control holding the visitor\'s answer is chosen from', { nodes: [{ use: 'select', props: { field: 'area', value: bind('data.mine.email') }, on: { change: { action: 'list.search', args: { q: bind('event.value') } } } }] }],
    ['a control whose choices are the visitor\'s', { nodes: [{ use: 'select', props: { field: 'area' }, slots: { options: [{ use: 'option', each: bind('data.mine.tags'), as: 'tag', key: bind('tag'), props: { value: bind('tag') }, text: { text: bind('tag') } }] }, on: { change: { action: 'list.search', args: { q: bind('event.value') } } } }] }],
    ['a control that points at the visitor\'s choices by handle', { nodes: [{ use: 'text-field', props: { field: 'word', suggestions: bind('handle.choices') }, on: { change: { action: 'list.search', args: { q: bind('event.value') } } } }, { use: 'suggestions', handle: 'choices', slots: { options: [{ use: 'option', props: { value: bind('data.mine.email') } }] } }] }],
    ['a password field\'s words', { nodes: [{ use: 'text-field', props: { type: 'password', field: 'word' }, on: { change: { action: 'list.search', args: { q: bind('event.value') } } } }] }],
  ];
  for (const [name, given] of cases) {
    test(name, () => expect(refused(given).length).toBeGreaterThan(0));
  }

  test('owner code, which the door cannot read, keeps its slices out of the address', () => {
    expect(refused({ code: true }).join(' ')).toContain('code');
  });

  test('what the person chose still passes', () => {
    expect(
      refused({
        actions: { 'me.load': loads([{ action: 'a.one', with: { q: bind('result.email') } }]), 'a.one': { purpose: 'Elsewhere.', sets: { 'list.n': bind('args.q') } }, 'a.two': keeps('list.search', 'args.q'), 'a.three': keeps('a.two', 'args.q') },
        cards: [composition('chooser', [{ use: 'select', props: { field: 'area' }, on: { change: { raise: 'picked', args: { key: bind('event.value') } } } }], { events: { picked: { type: 'object', properties: { key: { type: 'string' } } } } })],
        nodes: [
          button(press({ q: 'new' })),
          button({ each: bind('content.tags'), as: 'tag', key: bind('tag'), ...press({ q: bind('tag') }) }),
          // A public answer the person picks from a control is their choice.
          { use: 'select', props: { field: 'area' }, slots: { options: [{ use: 'option', each: bind('data.found.tags'), as: 'tag', key: bind('tag'), props: { value: bind('tag') }, text: { text: bind('tag') } }] }, on: { change: { action: 'a.two', args: { q: bind('event.value') } } } },
          { use: 'chooser', on: { picked: { action: 'a.three', args: { q: bind('event.key') } } } },
          // The visitor's own, shown beside a control, does not mark what is typed there.
          { use: 'text', text: { text: bind('data.mine.email') } },
          { use: 'text-field', props: { field: 'word', value: bind('state.list.q') }, on: { change: { action: 'list.search', args: { q: bind('event.value') } } } },
        ],
      }),
    ).toEqual([]);
  });
});
