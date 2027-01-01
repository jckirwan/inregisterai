/** Every route a value can take to a field kept in the page's address (0073, IR661). */
import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { checkWith, SAMPLE, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

type Loose = Record<string, any>;

const bind = (path: string, more: Loose = {}): Loose => ({ $bind: path, ...more });
const press = (args: Loose, action = 'list.search'): Loose => ({ on: { press: { action, args } } });
const button = (more: Loose): Loose => ({ use: 'button', text: { label: bind('content.title') }, ...more });
/** A button inside a composition, which takes its words from whoever places the composition. */
const inner = (more: Loose): Loose => ({ use: 'button', text: { label: bind('text.go') }, ...more });
const uses = (name: string, more: Loose = {}): Loose => ({ use: name, text: { go: bind('content.title') }, ...more });
const composition = (name: string, composition: Loose[], more: Loose = {}): Loose => ({
  name,
  level: 'molecule',
  kind: 'composition',
  purpose: 'Test.',
  file: `compositions/${name}.json`,
  text: { go: { shape: 'plain', required: true, purpose: 'Words.' } },
  composition,
  ...more,
});
/** Looks tie a label to each field, so every field used in a test is one the check accepts. */
const label = (field: string, from = 'content.title'): Loose => ({ use: 'field-label', props: { for: field }, text: { text: bind(from) } });
const changes = (action = 'list.search'): Loose => ({ on: { change: { action, args: { q: bind('event.value') } } } });
const input = (props: Loose = {}, more: Loose = {}): Loose => ({ use: 'text-field', props: { name: 'word', ...props }, text: { label: bind('content.title') }, ...changes(), ...more });
const choice = (value: unknown, more: Loose = {}): Loose => ({ use: 'option', props: { value }, text: { label: bind('content.title') }, ...more });
const select = (more: Loose = {}, props: Loose = {}): Loose[] => [label('area'), { use: 'select', props: { field: 'area', name: 'area', ...props }, ...changes(), ...more }];

interface Given {
  readonly actions?: Loose;
  readonly nodes?: Loose[];
  readonly cards?: Loose[];
  readonly code?: boolean;
  readonly change?: (definition: Loose) => void;
  /** Codes of other rules that refuse the shape anyway. Said out loud, so nothing else can hide. */
  readonly also?: readonly string[];
}

const words = { type: 'string' };
const object = (properties: Loose): Loose => ({ type: 'object', properties, required: Object.keys(properties) });
const returns = object({ email: words, tags: { type: 'array', items: words } });

/** What an action takes, from the `args.` its binds read. */
function takes(action: Loose): Loose | undefined {
  const named = new Set([...JSON.stringify(action).matchAll(/"args\.([a-zA-Z]+)/g)].map(found => found[1] as string));
  if (named.size === 0) return undefined;
  const shape = (name: string): Loose => (name === 'tags' ? { type: 'array', items: words } : name === 'group' ? object({ email: words }) : words);
  return object(Object.fromEntries([...named].map(name => [name, shape(name)])));
}

/** Says what IR661 says for a list whose `q` is in the address, with these actions, page nodes and compositions added. */
function refused({ actions = {}, nodes = [], cards = [], code = false, change, also = [] }: Given): string[] {
  const problems = checkWith(definition => {
    const d = definition as unknown as Loose;
    const slice = (shape: Loose, more: Loose = {}): Loose => ({ purpose: 'Test.', shape: object(shape), initial: Object.fromEntries(Object.keys(shape).map(key => [key, ''])), ...more });
    const other = slice({ x: words, any: { enum: ['text', 'password'] }, plain: { enum: ['text', 'search'] } });
    Object.assign(other['initial'] as Loose, { any: 'text', plain: 'text' });
    const slices: Loose = { list: slice({ q: words, n: words }, { address: { q: 'q' } }), other, mine: slice({ x: words }, { visitor: true }) };
    const all: Loose = { 'list.search': { purpose: 'Sets the words.', sets: { 'list.q': bind('args.q') } }, ...actions };
    for (const action of Object.values(all) as Loose[]) {
      const taken = takes(action);
      if (taken !== undefined) action['takes'] = taken;
    }
    Object.assign(d['contract'].state, slices);
    Object.assign(d['contract'].actions, all);
    const names = new Set([...Object.keys(slices), ...Object.keys(all).map(name => name.split('.')[0] as string)]);
    for (const owner of names) {
      d['owners'][owner] = {
        name: owner,
        file: `state/${owner}.json`,
        purpose: 'Test.',
        slices: owner in slices ? { [owner]: slices[owner] } : {},
        actions: Object.fromEntries(Object.entries(all).filter(([name]) => name.startsWith(`${owner}.`))),
        extra: [],
        ...(code && owner === 'list' ? { code: { web: 'list.ts' } } : {}),
      };
    }
    const call = (name: string, method: string, path: string, more: Loose = {}): void => {
      d['contract'].calls[name] = { purpose: 'Test.', backend: { method, path }, returns, ...more };
      d['contract'].backend.paths[path] = { [method.toLowerCase()]: { returns: more['returns'] ?? returns } };
    };
    d['contract'].apis = { ...d['contract'].apis, account: { purpose: 'Accounts.', base: { $setting: 'account.url' }, session: { source: 'visitor-session' } } };
    call('me.save', 'POST', '/me');
    /** Followed live, so its answer says its version (IR689). */
    const live = { returns: { ...returns, properties: { ...returns['properties'], version: { type: 'integer' } } }, changes: { by: [], version: 'version' } };
    call('me.mine', 'GET', '/mine', { visitor: true, ...live });
    call('public.list', 'GET', '/public', { ...live });
    for (const card of cards) d['entries'][card['name']] = card;
    d['entries']['list-page'] = {
      name: 'list-page', level: 'page', kind: 'composition', route: '/list-test', purpose: 'Test.', file: 'pages/list.json', address: ['list'],
      content: (SAMPLE.entries['pricing-page'] as unknown as Loose)['content'],
      data: { found: { call: 'public.list' }, mine: { call: 'me.mine' } }, composition: nodes,
    };
    change?.(d);
  });
  // Every definition here passes the rest of the check, so a setting or a shape that does not exist cannot hide a hole.
  expect(problems.filter(problem => problem.severity === 'error' && problem.code !== 'IR661' && !also.includes(problem.code)).map(problem => `${problem.code} ${problem.where}: ${problem.message}`)).toEqual([]);
  return problems.filter(problem => problem.code === 'IR661').map(problem => problem.message);
}

const loads = (runs: Loose[], call = 'me.save'): Loose => ({ purpose: 'Loads.', call, runs });
const keeps = (name: string, from: string): Loose => ({ purpose: 'Passes on.', runs: [{ action: name, with: { q: bind(from) } }] });
const stores: Loose = { purpose: 'Loads.', call: 'me.save', sets: { 'other.x': bind('result.email') } };
/** The check refuses a run action that runs another (IR627). The trace follows such a chain all the same. */
const CHAIN = ['IR627'];
const word = { type: 'object', properties: { word: { type: 'string' } } };
const kind = { type: 'object', properties: { word: { enum: ['text', 'search', 'password'] } } };
const picked = { picked: { type: 'object', properties: { key: { type: 'string' } } } };
/** A composition that places a text field with these settings. */
const boxed = (props: Loose, more: Loose = {}, given: Loose = word): Loose => composition('boxed', [{ use: 'text-field', props: { name: 'word', ...props }, text: { label: bind('text.go') }, on: { change: { raise: 'picked', args: { key: bind('event.value') } } }, ...more }], { events: picked, props: given });
const placed = (more: Loose = {}): Loose => uses('boxed', { on: { picked: { action: 'list.search', args: { q: bind('event.key') } } }, ...more });
/** A company's own atom, which says `type` and takes a one-time code. */
const own = (definition: Loose): void => {
  const field = structuredClone(definition['entries']['text-field']);
  field.name = 'code-box';
  field.aliases = [];
  field.props.properties.type = { type: 'string' };
  field.props.properties.autocomplete = { type: 'string' };
  definition['entries']['code-box'] = field;
  definition['sources']['code-box'] = { web: definition['sources']['text-field'].web.replaceAll('IrTextField', 'IrCodeBox').replaceAll('ir-text-field', 'ir-code-box') };
};
const codeBox = (props: Loose): Loose => input(props, { use: 'code-box' });

/** A password field that says nothing itself, so only what a press collects can carry it. */
const secret = (more: Loose = {}): Loose => ({ use: 'text-field', props: { name: 'q', kind: 'password' }, text: { label: bind('content.title') }, ...more });
const joins = (form: unknown): Loose => ({ behaviours: [{ use: 'join-form', with: { form } }] });
const sends = { action: 'list.search' };
const form = (name: string | undefined, slot: Loose[] = [], more: Loose = {}): Loose => ({ use: 'form', ...(name === undefined ? {} : { props: { name } }), on: { submit: sends }, slots: { body: slot }, ...more });
const stack = (slot: Loose[], more: Loose = {}): Loose => ({ use: 'stack', slots: { items: slot }, ...more });
const submit = button({ props: { submits: true } });
const formWords = { type: 'object', properties: { word: { type: 'string' } } };
/** The fields give what the action takes, so the page writes none of it. */
const fromFields = (definition: Loose): void => void (definition['contract'].actions['list.search'].takes.required = []);

describe('IR661 a secret joined to a form from elsewhere on the page reaches what the form sends (join-form)', () => {
  const cases: [string, Given][] = [
    ['a field that joins from beside the form', { nodes: [form('order', [submit]), secret(joins('order'))] }],
    ['a field that stands before its form', { nodes: [secret(joins('order')), form('order', [submit])] }],
    ['a field inside a part that joins', { nodes: [form('order', [submit]), stack([secret()], joins('order'))] }],
    ['a field in a composition that a joined part holds', { cards: [composition('hidden', [secret({ text: { label: bind('text.go') } })])], nodes: [form('order', [submit]), stack([uses('hidden')], joins('order'))] }],
    ['a field that joins another form from inside a card', { nodes: [form('order', [submit]), { use: 'card', slots: { body: [secret(joins('order'))] } }] }],
    ['a press inside the form that does not send it', { nodes: [form('order', [button(press({}))], { on: {} }), secret(joins('order'))] }],
    ['a form drawn by a composition', { cards: [composition('order-form', [{ use: 'form', props: { name: 'order' }, on: { submit: sends }, slots: { body: [inner({ props: { submits: true } })] } }])], nodes: [uses('order-form'), secret(joins('order'))] }],
    ['a form name handed to a composition', { cards: [composition('joiner', [secret({ text: { label: bind('text.go') }, ...joins(bind('props.word')) })], { props: formWords })], nodes: [form('order', [submit]), uses('joiner', { props: { word: 'order' } })] }],
    ['a form name the definition cannot work out', { nodes: [form('order', [submit]), secret(joins(bind('state.other.x')))] }],
  ];
  for (const [name, given] of cases) {
    test(name, () => expect(refused({ ...given, change: fromFields }).join(' ')).toContain('password'));
  }

  test('a field joined to another form stays out of this one', () => {
    expect(refused({ change: fromFields, nodes: [form('order', [submit]), form('other', [], { on: {} }), secret(joins('other'))] })).toEqual([]);
  });
});

describe('IR661 the values a form sends carry what its fields hold (0211)', () => {
  const sent = (path: string): Loose => ({ on: { submit: { action: 'list.search', args: { q: bind(path) } } } });
  const password: Loose = { props: { name: 'pw', kind: 'password' } };
  for (const path of ['event.values', 'event.values.pw']) {
    // All the values together are a group, which the search's words also refuse (IR113).
    test(`a password read as @${path}`, () => expect(refused({ nodes: [form(undefined, [secret(password), submit], sent(path))], ...(path === 'event.values' ? { also: ['IR113'] } : {}) }).join(' ')).toContain('password'));
  }
  test('a password whose name is bound', () => {
    expect(refused({ nodes: [form(undefined, [secret({ props: { name: bind('state.other.x'), kind: 'password' } }), submit], sent('event.values.pw'))] }).join(' ')).toContain('password');
  });
});

describe('IR661 a call\'s answer never reaches the address, however it travels', () => {
  const cases: [string, Given][] = [
    ['set straight from the answer', { actions: { 'list.load': { purpose: 'Loads.', call: 'me.save', sets: { 'list.q': bind('result.email') } } } }],
    ['handed to another action with runs', { actions: { 'me.load': loads([{ action: 'list.search', with: { q: bind('result.email') } }]) } }],
    ['through several actions, renamed on the way', { actions: { 'me.load': loads([{ action: 'aa.one', with: { word: bind('result.email') } }]), 'aa.one': keeps('bb.two', 'args.word'), 'bb.two': keeps('list.search', 'args.q') }, also: CHAIN }],
    ['nested in a helper\'s args', { actions: { 'me.load': loads([{ action: 'list.search', with: { q: bind('result.tags', { via: 'added', args: { with: bind('result.email') } }) } }]) } }],
    ['the whole answer passed, one field read', { actions: { 'me.load': loads([{ action: 'aa.one', with: { group: bind('result') } }]), 'aa.one': keeps('list.search', 'args.group.email') }, also: CHAIN }],
    ['the whole of what an action takes passed on', { actions: { 'me.load': loads([{ action: 'aa.one', with: { q: bind('result.email') } }]), 'aa.one': keeps('bb.two', 'args'), 'bb.two': keeps('list.search', 'args.q.q') }, also: [...CHAIN, 'IR113', 'IR609'] }],
    ['actions that run each other in a circle', { actions: { 'me.load': loads([{ action: 'aa.one', with: { q: bind('result.email') } }]), 'aa.one': keeps('bb.two', 'args.q'), 'bb.two': { purpose: 'Back again.', runs: [{ action: 'aa.one', with: { q: bind('args.q') } }, { action: 'list.search', with: { q: bind('args.q') } }] } }, also: CHAIN }],
    ['a slice filled from a call, read by a runs arg', { actions: { 'other.load': stores, 'copy.q': keeps('list.search', 'state.other.x') } }],
    ['a slice filled from a call, passed by a page', { actions: { 'other.load': stores }, nodes: [button(press({ q: bind('state.other.x') }))] }],
    ['the visitor\'s own slice, read by a runs arg', { actions: { 'copy.q': keeps('list.search', 'state.mine.x') } }],
    ['a page hands an answer over', { nodes: [button(press({ q: bind('data.found.email') }))] }],
    ['a page hands over an item of an answer', { nodes: [button({ each: bind('data.found.tags'), as: 'tag', key: bind('tag'), ...press({ q: bind('tag') }) })] }],
    ['a setting carries an answer into a composition', { cards: [composition('sender', [inner(press({ q: bind('props.word') }))], { props: word })], nodes: [uses('sender', { props: { word: bind('data.found.email') } })] }],
    ['a composition raises what it was given', { cards: [composition('raiser', [inner({ on: { press: { raise: 'picked', args: { key: bind('props.word') } } } })], { props: word, events: picked })], nodes: [uses('raiser', { props: { word: bind('data.found.email') }, on: { picked: { action: 'list.search', args: { q: bind('event.key') } } } })] }],
    ['a local value holds it on the way', { cards: [composition('holder', [inner({ on: { press: [{ set: { 'local.held': bind('props.word') } }, { action: 'list.search', args: { q: bind('local.held') } }] } })], { props: word, local: { held: { shape: { type: 'string' }, start: '' } } })], nodes: [uses('holder', { props: { word: bind('data.found.email') } })] }],
    ['a control holding the visitor\'s answer is chosen from', { nodes: select({}, { value: bind('data.mine.email') }) }],
    ['a control whose choices are the visitor\'s', { nodes: select({ slots: { options: [choice(bind('tag'), { each: bind('data.mine.tags'), as: 'tag', key: bind('tag') })] } }) }],
    ['a field that names the visitor\'s choices', { nodes: [input({ suggestions: 'choices' }), { use: 'suggestions', props: { name: 'choices' }, slots: { options: [choice(bind('data.mine.email'))] } }] }],
    ['choices named through a composition\'s setting', { cards: [boxed({ suggestions: bind('props.word') })], nodes: [placed({ props: { word: 'choices' } }), { use: 'suggestions', props: { name: 'choices' }, slots: { options: [choice(bind('data.mine.email'))] } }] }],
    ['a hint tied to the field shows the visitor\'s', { nodes: [input({ field: 'word' }), { use: 'field-hint', props: { for: 'word' }, text: { text: bind('data.mine.email') } }] }],
    ['a password field\'s words', { nodes: [input({ kind: 'password' })] }],
    ['a field asking for the current password', { nodes: [input({ autocomplete: 'current-password' })] }],
    ['a field asking for a new password', { nodes: [input({ autocomplete: 'new-password' })] }],
    ['a company\'s atom that says type', { change: own, nodes: [codeBox({ type: 'password' })] }],
    ['a company\'s atom that takes a one-time code', { change: own, nodes: [codeBox({ autocomplete: 'one-time-code' })] }],
    ['a one-time code asked for beside a section name, as a browser reads it', { change: own, nodes: [codeBox({ autocomplete: 'section-a ONE-TIME-CODE' })] }],
    ['a type written in capitals', { change: own, nodes: [codeBox({ type: 'PASSWORD' })] }],
    ['a kind set by reach', { cards: [boxed({}, { handle: 'box' })], nodes: [placed({ reach: { box: { kind: 'password' } } })] }],
    ['a kind handed in as a composition\'s setting', { cards: [boxed({ kind: bind('props.word') }, {}, kind)], nodes: [placed({ props: { word: 'password' } })] }],
    ['a kind the definition cannot work out, which may be a password', { nodes: [input({ kind: bind('state.other.any') })] }],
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
        actions: { 'me.load': loads([{ action: 'other.keep', with: { q: bind('result.email') } }]), 'other.keep': { purpose: 'Elsewhere.', sets: { 'other.x': bind('args.q') } } },
        cards: [composition('chooser', [label('area', 'text.go'), { use: 'select', props: { field: 'area', name: 'area' }, on: { change: { raise: 'picked', args: { key: bind('event.value') } } } }], { events: picked }), boxed({ kind: bind('props.word') }, {}, kind)],
        nodes: [
          button(press({ q: 'new' })),
          button({ each: bind('content.faq'), as: 'tag', key: bind('tag.key'), ...press({ q: bind('tag.key') }) }),
          // A public answer the person picks from a control is their choice.
          ...select({ slots: { options: [choice(bind('tag'), { each: bind('data.found.tags'), as: 'tag', key: bind('tag') })] } }),
          uses('chooser', { on: { picked: { action: 'list.search', args: { q: bind('event.key') } } } }),
          // A setting handed in that is not a password, and words that do not ask for one.
          placed({ props: { word: 'search' } }),
          input({ kind: 'email', autocomplete: 'email' }),
          // A bound kind that can never be a password.
          input({ kind: bind('state.other.plain') }),
          // The visitor's own, shown beside a control, does not mark what is typed there.
          { use: 'text', text: { text: bind('data.mine.email') } },
          input({ field: 'free', value: bind('state.list.q') }),
        ],
      }),
    ).toEqual([]);
  });
});
