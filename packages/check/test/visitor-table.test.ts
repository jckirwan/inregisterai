/**
 * One table of the flows a visitor's value and typed words can take (0092), from the common screens: profile, theme, cart,
 * orders, and a public search beside a signed-in header. A safe row passes; an unsafe row is refused. A false refusal is as
 * bad as a miss, since the mark takes a value away from everyone at sign-out.
 */
import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { traceValues } from '../src/address-flow.ts';
import { checkWith, SAMPLE, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

type Loose = Record<string, any>;

const words = { type: 'string' };
const number = { type: 'integer' };
const object = (properties: Loose): Loose => ({ type: 'object', properties, required: Object.keys(properties) });
const bind = (path: string, more: Loose = {}): Loose => ({ $bind: path, ...more });
const slice = (more: Loose = {}): Loose => ({ purpose: 'Test.', shape: object({ x: words }), initial: { x: '' }, ...more });
const title = bind('content.title');
const field = (more: Loose = {}, name = 'x'): Loose => ({ use: 'text-field', props: { name, ...more['props'] }, text: { label: title }, ...(more['on'] === undefined ? {} : { on: more['on'] }) });
const button = (action: string, args?: Loose): Loose => ({ use: 'button', text: { label: title }, on: { press: { action, ...(args === undefined ? {} : { args }) } } });
const typed = (action: string): Loose => field({ on: { change: { action, args: { x: bind('event.value') } } } });
const card = (...body: Loose[]): Loose => ({ use: 'card', slots: { body } });
const link = (to: Loose): Loose => ({ use: 'link', props: { to }, text: { label: title } });
const shown = [{ use: 'text', text: { text: bind('status.mine') } }, { use: 'text', text: { text: bind('data.mine.x') } }];
const theirName = bind('data.mine.x');
/** A link to a place in the address, with a value put on the end. */
const joined = (value: Loose): Loose => link(bind('address.x', { via: 'join', args: { with: value } }));

const header: Loose = {
  name: 'site-top', level: 'organism', kind: 'composition', purpose: 'Test.', file: 'compositions/site-top.json',
  props: object({ who: words }), text: { go: { shape: 'plain', required: true, purpose: 'Words.' } }, events: { theme: object({ to: words }) },
  composition: [{ use: 'stack', slots: { items: [{ use: 'text', text: { text: bind('props.who') } }, { use: 'button', text: { label: bind('text.go') }, on: { press: { raise: 'theme', args: { to: 'dark' } } } }] } }],
};
const themed: Loose = { use: 'site-top', props: { who: theirName }, text: { go: title }, on: { theme: { action: 'theme.set', args: { x: bind('event.to') } } } };

/** A composition whose link a use may set by its handle. */
const inside: Loose = { name: 'inside', level: 'block', kind: 'composition', purpose: 'Test.', file: 'compositions/inside.json', composition: [{ use: 'link', handle: 'go', props: { to: '/' }, text: { label: title } }] };

interface Row {
  readonly nodes?: Loose[];
  /** More slices, each owned by the first part of its name. */
  readonly slices?: Loose;
  /** The page needs a signed-in visitor. */
  readonly signedIn?: boolean;
  /** What the visitor's own call is asked with. */
  readonly asked?: Loose;
  /** No API takes a visitor's session. */
  readonly noSession?: boolean;
  /** More compositions. */
  readonly entries?: Loose;
  /** A site's own helper, `shout` (0084). */
  readonly helper?: boolean;
}

function codes({ nodes = [], slices: extra = {}, signedIn = false, asked, noSession = false, helper = false, entries = {} }: Row): string[] {
  const problems = checkWith(definition => {
    const d = definition as unknown as Loose;
    const slices: Loose = { plain: slice(), theme: slice({ keep: 'browser' }), pages: { purpose: 'Test.', shape: object({ at: number }), initial: { at: 1 }, address: { at: 'at' } }, ...extra };
    const actions: Loose = {
      'plain.keep': { purpose: 'Keeps.', takes: object({ x: words }), sets: { 'plain.x': bind('args.x') } },
      'theme.set': { purpose: 'Keeps.', takes: object({ x: words }), sets: { 'theme.x': bind('args.x') } },
      'plain.look': { purpose: 'Looks.', takes: object({ word: words }), call: 'public.find', sets: { 'plain.x': bind('result.x') } },
      'pages.turn': { purpose: 'Turns.', takes: object({ at: number }), sets: { 'pages.at': bind('args.at') } },
    };
    if (extra['mine'] !== undefined) actions['mine.set'] = { purpose: 'Keeps.', takes: object({ x: words }), sets: { 'mine.x': bind('args.x') } };
    if (extra['plain.words'] !== undefined) actions['plain.words.set'] = { purpose: 'Keeps.', takes: object({ x: words }), sets: { 'plain.words.x': bind('args.x') } };
    Object.assign(d['contract'].state, slices);
    Object.assign(d['contract'].actions, actions);
    const owner = (name: string): string => name.split('.')[0] as string;
    for (const one of new Set([...Object.keys(slices), ...Object.keys(actions)].map(owner))) {
      const own = (all: Loose): Loose => Object.fromEntries(Object.entries(all).filter(([name]) => owner(name) === one));
      d['owners'][one] = { name: one, file: `state/${one}.json`, purpose: 'Test.', slices: own(slices), actions: own(actions), extra: [] };
    }
    const returns = object({ x: words, count: number, list: { type: 'array', items: object({ x: words }) } });
    if (!noSession) d['contract'].apis = { ...d['contract'].apis, account: { purpose: 'Accounts.', base: { $setting: 'account.url' }, session: { source: 'visitor-session' } } };
    d['manifest'].signIn = 'pricing-page';
    if (helper) d['helpers'] = { ...d['helpers'], shout: { name: 'shout', purpose: 'Test.', file: 'helpers/shout.json', value: words, returns: words, steps: { up: { via: 'upper', value: bind('value') } }, gives: bind('steps.up') } };
    const call = (name: string, method: string, path: string, more: Loose = {}, api = false): void => {
      d['contract'].calls[name] = { purpose: 'Test.', backend: { method, path, ...(api && !noSession ? { api: 'account' } : {}) }, returns, ...more };
      if (!api || noSession) d['contract'].backend.paths[path] = { [method.toLowerCase()]: { returns, ...(more['takes'] === undefined ? {} : { takes: more['takes'] }) } };
    };
    call('me.mine', 'GET', '/mine', { visitor: true, ...(asked === undefined ? {} : { takes: object({ q: words }) }) }, true);
    call('public.find', 'POST', '/find', { takes: object({ word: words }) });
    call('public.list', 'GET', '/public');
    d['entries']['site-top'] = header;
    Object.assign(d['entries'], entries);
    d['entries']['list-page'] = {
      name: 'list-page', level: 'page', kind: 'composition', route: '/list-test', purpose: 'Test.', file: 'pages/list.json',
      content: (SAMPLE.entries['pricing-page'] as unknown as Loose)['content'],
      address: Object.entries(slices).filter(([, one]) => (one as Loose)['address'] !== undefined).map(([name]) => name),
      ...(signedIn ? { needs: 'signed-in' } : {}),
      data: { found: { call: 'public.list' }, mine: { call: 'me.mine', ...(asked === undefined ? {} : { input: asked }) } }, composition: nodes,
    };
  });
  return [...new Set(problems.map(problem => problem.code).filter(code => ['IR661', 'IR670', 'IR671'].includes(code)))];
}

const addressed = { spot: slice({ address: { x: 'x' } }) };
const theirs = (more: Loose = {}): Loose => slice({ visitor: true, ...more });

const safe: [string, Row][] = [
  ['theme: a signed-in header shows the visitor\'s name and raises "dark"', { nodes: [themed] }],
  ['theme: pressed on a signed-in page, kept in the browser', { signedIn: true, nodes: [button('theme.set', { x: 'dark' })] }],
  ['settings: a switch, a tick box and a pick on a signed-in page', { signedIn: true, nodes: ['switch', 'checkbox', 'slider'].map(use => ({ use, props: { name: 'x' }, text: { label: title }, on: { change: { action: 'theme.set', args: { x: 'dark' } } } })) }],
  ['theme: typed on a public page', { nodes: [typed('theme.set')] }],
  ['public search beside a signed-in header', { nodes: [themed, card(field({}, 'word'), button('plain.look'))] }],
  ['public search on a card beside a prefilled profile card', { nodes: [card(field({ props: { value: theirName } })), card(button('plain.look', { word: 'all' }))] }],
  ['public search on its own card beside a prefilled profile card', { nodes: [card(field({ props: { value: theirName } })), card(field({}, 'word'), button('plain.look'))] }],
  ['cart: a public cart beside a marked draft', { slices: { cart: slice(), 'cart.draft': theirs() } }],
  ['orders: the page number pressed, in the address; the words typed, marked', { signedIn: true, slices: { 'plain.words': theirs() }, asked: { q: bind('state.plain.words.x') }, nodes: [field({ on: { change: { action: 'plain.words.set', args: { x: bind('event.value') } } } }), button('pages.turn', { at: 2 } as never), ...shown] }],
  ['a link to a record of theirs, made from its id', { nodes: [link(bind('data.mine.x', { via: 'join', args: { before: '/orders/' } }))] }],
  ['typed on a public page, then linked to', { nodes: [typed('plain.keep'), link(bind('state.plain.x', { via: 'join', args: { before: '/list?x=' } }))] }],
  ['orders: a page past the end goes to page 1', { nodes: [button('pages.turn', { at: 1 } as never)] }],
  ['a link to a row of theirs', { slices: addressed, nodes: [link(theirName)] }],
  ['a link built from the address and fixed words', { slices: addressed, nodes: [joined('sea' as never)] }],
];

const unsafe: [string, string, Row][] = [
  ['profile: their name kept in an unmarked slice', 'IR670', { nodes: [button('plain.keep', { x: theirName })] }],
  ['profile: their name kept after going through a site\'s own helper', 'IR670', { helper: true, nodes: [button('plain.keep', { x: bind('data.mine.x', { via: 'shout' }) })] }],
  ['profile: a prefilled field sent by its form', 'IR670', { nodes: [card(field({ props: { value: theirName } }), button('plain.keep'))] }],
  ['profile: typed on a signed-in page into a slice kept in the browser', 'IR670', { signedIn: true, nodes: [typed('theme.set')] }],
  ['profile: sent by a form on a signed-in page into a slice kept in the browser', 'IR670', { signedIn: true, nodes: [card(field(), button('theme.set'))] }],
  ['profile: a field of a marked slice copied into an unmarked one', 'IR670', { slices: { mine: theirs() }, nodes: [button('plain.keep', { x: bind('state.mine.x') })] }],
  ['profile: a key of a marked map copied into an unmarked slice', 'IR670', { slices: { mine: { purpose: 'Test.', shape: { type: 'object', values: words }, initial: {}, visitor: true } }, nodes: [button('plain.keep', { x: bind('state.mine.anyone') })] }],
  ['cart: a marked draft inside a cart kept in the browser', 'IR670', { slices: { cart: slice({ keep: 'browser' }), 'cart.draft': theirs() } }],
  ['cart: a marked draft inside a cart shared with other tabs', 'IR670', { slices: { cart: slice({ shareAcrossTabs: true }), 'cart.draft': theirs() } }],
  ['profile: typed on a signed-in page into a slice that is only shown', 'IR670', { signedIn: true, nodes: [typed('plain.keep'), { use: 'text', text: { text: bind('state.plain.x') } }] }],
  ['orders: their own list searched by an unmarked slice', 'IR670', { asked: { q: bind('state.plain.x') }, nodes: [typed('plain.keep'), ...shown] }],
  ['public search asked with words typed on a signed-in page', 'IR670', { signedIn: true, nodes: [card(field({}, 'word'), button('plain.look'))] }],
  ['words typed on a signed-in page, joined to a typed path', 'IR661', { signedIn: true, slices: { mine: theirs() }, nodes: [field({ on: { change: { action: 'mine.set', args: { x: bind('event.value') } } } }), link(bind('state.mine.x', { via: 'join', args: { before: '/list?x=' } }))] }],
  ['words typed on a signed-in page, linked to as they are', 'IR661', { signedIn: true, slices: { mine: theirs() }, nodes: [field({ on: { change: { action: 'mine.set', args: { x: bind('event.value') } } } }), link(bind('state.mine.x'))] }],
  ['their name joined to the query of a typed path', 'IR661', { nodes: [link(bind('data.mine.x', { via: 'join', args: { before: '/list?x=' } }))] }],
  ['a token joined to a typed path', 'IR661', { nodes: [link(bind('data.mine.token', { via: 'join', args: { before: '/reset/' } }))] }],
  ['a token linked to as it is', 'IR661', { nodes: [link(bind('data.mine.token'))] }],
  ['words typed on a signed-in page, set on a link inside a composition', 'IR661', { signedIn: true, slices: { mine: theirs() }, entries: { inside }, nodes: [field({ on: { change: { action: 'mine.set', args: { x: bind('event.value') } } } }), { use: 'inside', reach: { go: { to: bind('state.mine.x') } } }] }],
  ['orders: one marked slice for the whole list, in the address', 'IR661', { slices: { plain: theirs({ address: { x: 'x' } }) } }],
  ['orders: a number of theirs raised into the address', 'IR661', { nodes: [button('pages.turn', { at: bind('data.mine.count') })] }],
  ['a link that joins their value to the address', 'IR661', { slices: addressed, nodes: [joined(theirName)] }],
  ['a marked value and no session to sign out of', 'IR671', { noSession: true, slices: { plain: theirs() } }],
];

describe('what a visitor\'s value and typed words may reach (0092)', () => {
  test.each(safe)('safe: %s', (_name, row) => {
    expect(codes(row)).toEqual([]);
  });
  test.each(unsafe)('refused: %s', (_name, code, row) => {
    expect(codes(row)).toContain(code);
  });
});

// Every control a person types in, with every event it can raise, its own and its behaviours': none may be missed.
describe('what is typed reaches the slice, whichever event carries it', () => {
  const PICKED = ['checkbox', 'radio', 'switch', 'slider', 'colour-field'];
  const atoms = Object.values(SAMPLE.entries as unknown as Loose).filter(one => (one.control === 'input' || one.control === 'textarea') && !PICKED.includes(one.name));
  const behaviours = Object.values((SAMPLE.behaviours ?? {}) as unknown as Loose);
  const events = atoms.flatMap(atom => [
    ...Object.keys(atom.events ?? {}).map(event => [atom.name, event, undefined] as const),
    ...behaviours.filter(one => one.attachesTo === undefined || one.attachesTo.includes(atom.control)).flatMap(one => Object.keys(one.raises ?? {}).map(event => [atom.name, event, one.name] as const)),
  ]);
  const reached = (node: Loose, more: Loose = {}): boolean => {
    const definition = {
      behaviours: SAMPLE.behaviours,
      contract: { state: { kept: {} }, calls: {}, apis: {}, actions: { keep: { takes: {}, sets: { 'kept.x': bind('args.x') } } } },
      owners: {},
      entries: { ...SAMPLE.entries, ...more, page: { name: 'page', level: 'page', kind: 'composition', needs: 'signed-in', composition: [node] } },
    };
    return traceValues(definition as never)('kept.x').has('private');
  };

  test('the table has the atoms and the behaviour events in it', () => {
    expect(events.map(([atom, event]) => `${atom} ${event}`)).toContain('text-field value');
    expect(atoms.length).toBeGreaterThan(5);
  });
  test.each(events)('%s raising %s (%s)', (use, event, behaviour) => {
    const node = (step: Loose): Loose => ({ use, ...(behaviour === undefined ? {} : { behaviours: [{ name: behaviour }] }), on: { [event]: step } });
    expect(reached(node({ action: 'keep', args: { x: bind('event.value') } }))).toBe(true);
    const inner = { name: 'inner', level: 'molecule', kind: 'composition', composition: [node({ raise: 'out', args: { x: bind('event.value') } })] };
    expect(reached({ use: 'inner', on: { out: { action: 'keep', args: { x: bind('event.x') } } } }, { inner })).toBe(true);
  });
});

// Which settings a browser takes as an address is said by each card, so a new one is covered as it is marked.
describe('a secret in a setting that holds an address is refused, on every atom', () => {
  const holdsAddress = (shape: Loose): boolean => shape['format'] === 'route' || shape['format'] === 'address' || Object.values((shape['properties'] ?? {}) as Loose).some(holdsAddress);
  const settings = Object.values(SAMPLE.entries as unknown as Loose)
    .filter(one => one.kind !== 'composition')
    .flatMap(atom => Object.entries((atom.props?.properties ?? {}) as Loose).map(([name, shape]) => [atom.name as string, name, shape as Loose] as const));
  const addresses = settings.filter(([, , shape]) => holdsAddress(shape));

  test('every setting said to be an address is marked as one', () => {
    expect(addresses.map(([atom, name]) => `${atom}.${name}`)).toEqual(expect.arrayContaining(['link.to', 'outside-link.href', 'video.src', 'video.poster', 'video.captions', 'audio.src', 'avatar.src', 'image.picture', 'skip-link.to']));
    const unmarked = settings.filter(([, name, shape]) => !holdsAddress(shape) && (['href', 'src', 'poster', 'captions'].includes(name) || /^The (address|route)/.test(String(shape['description'] ?? ''))));
    expect(unmarked.map(([atom, name]) => `${atom}.${name}`)).toEqual([]);
  });

  test.each(addresses)('%s.%s', (use, name) => {
    const definition = { contract: { state: { kept: {} }, calls: {}, apis: {}, actions: {} }, owners: {}, entries: { ...SAMPLE.entries, page: { name: 'page', level: 'page', kind: 'composition', composition: [{ use, props: { [name]: bind('state.kept.token') } }] } } };
    expect(traceValues(definition as never).links.size).toBe(1);
  });

  // A site's own block, from before cards said it, or from someone who forgot.
  test.each([['href', 1], ['src', 1], ['poster', 1], ['to', 1], ['label', 0]])('%s on a card that marks no address', (name, found) => {
    const own = { name: 'own-link', level: 'atom', kind: 'coded', control: 'a', props: { type: 'object', properties: { [name]: { type: 'string' } } } };
    const definition = { contract: { state: { kept: {} }, calls: {}, apis: {}, actions: {} }, owners: {}, entries: { 'own-link': own, page: { name: 'page', level: 'page', kind: 'composition', composition: [{ use: 'own-link', props: { [name]: bind('state.kept.token') } }] } } };
    expect(traceValues(definition as never).links.size).toBe(found);
  });
});

// Slot content is walked once where it is drawn: walked twice at each level, 30 levels would never end.
test('compositions nested in each other\'s slots are followed in good time', () => {
  const panel = { name: 'panel', level: 'molecule', kind: 'composition', composition: [{ use: 'card', slots: { body: [{ outlet: 'body' }] } }] };
  let node: unknown = { use: 'text', text: { text: 'x' } };
  for (let depth = 0; depth < 30; depth += 1) node = { use: 'panel', slots: { body: [node] } };
  const definition = { contract: { state: {}, calls: {}, actions: {} }, owners: {}, entries: { panel, page: { name: 'page', level: 'page', kind: 'composition', composition: [node] } } };
  const from = performance.now();
  traceValues(definition as never);
  expect(performance.now() - from).toBeLessThan(2000);
});

// What a change may cost the check: each shape here doubled the trace for every level, or grew with the square of its length.
describe('the trace ends in good time, and says so when it cannot', () => {
  /** Well over what a slow machine takes (about a second). Without the limit on the work these take minutes, or never end. */
  const ENDS = 5000;
  const use = (name: string, more: Loose = {}): Loose => ({ use: name, ...more });
  const molecule = (name: string, composition: Loose[]): Loose => ({ name, level: 'molecule', kind: 'composition', composition });
  const held = (...body: Loose[]): Loose => use('card', { slots: { body } });
  const made = (entries: Loose, composition: Loose[], actions: Loose = {}, state: Loose = {}): never =>
    ({ contract: { state, calls: {}, apis: {}, actions }, owners: {}, entries: { ...entries, page: { name: 'page', level: 'page', kind: 'composition', composition } } }) as never;
  const twice = (levels: number, around: (one: Loose) => Loose): never => {
    const entries: Loose = { c0: molecule('c0', [use('text')]) };
    for (let i = 1; i <= levels; i += 1) entries[`c${i}`] = molecule(`c${i}`, [around(use(`c${i - 1}`)), around(use(`c${i - 1}`))]);
    return made(entries, [use(`c${levels}`)]);
  };
  const outlets = (levels: number, around: (one: Loose) => Loose): never => {
    let node = use('text');
    for (let i = 0; i < levels; i += 1) node = use('two', { slots: { body: [node] } });
    return made({ two: molecule('two', [around({ outlet: 'body' }), around({ outlet: 'body' })]) }, [node]);
  };
  const chain = (length: number): never => {
    const actions: Loose = {};
    const state: Loose = {};
    for (let i = length - 1; i >= 0; i -= 1) actions[`a${i}`] = { takes: {}, sets: { [`s${i}.x`]: bind(i === 0 ? 'args.password' : `state.s${i - 1}.x`) } };
    for (let i = 0; i < length; i += 1) state[`s${i}`] = {};
    return made({}, [use('text')], actions, state);
  };
  const timed = (definition: never): { ms: number; over: boolean; marks: (path: string) => ReadonlyMap<string, unknown> } => {
    const from = performance.now();
    const trace = traceValues(definition);
    return { ms: performance.now() - from, over: trace.over, marks: trace };
  };

  test.each([
    ['a composition that places the last one twice', () => twice(16, one => one)],
    ['the same at 40 levels', () => twice(40, one => one)],
    ['two outlets', () => outlets(14, one => one)],
    ['400 chained actions', () => chain(400)],
  ])('%s is followed', (_name, shape) => {
    const { ms, over } = timed(shape());
    expect(over).toBe(false);
    expect(ms).toBeLessThan(ENDS);
  });

  test('400 chained actions carry the mark to the end', () => {
    expect(timed(chain(400)).marks('s399.x').has('secret')).toBe(true);
  });

  test.each([
    ['cards that each place the last one twice', () => twice(16, one => held(one))],
    ['outlets in cards', () => outlets(20, one => held(one))],
  ])('%s: refused when there is too much to follow', (_name, shape) => {
    const { ms, over } = timed(shape());
    expect(over).toBe(true);
    expect(ms).toBeLessThan(ENDS);
  });
});
