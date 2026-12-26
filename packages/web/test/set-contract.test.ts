/**
 * `setContract` (records 0124 and #382): a running layer takes newer app state. One test for each row of the record's two
 * tables.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import type { Action, Api, Call, Constraint, StateSlice } from '@inregister/definition';
import type { Plan } from '@inregister/definition/plan';
import type { WebContract } from '../src/definition.ts';
import { createContractLayer } from '../src/contract/layer.ts';
import type { ContractLayer } from '../src/contract/layer.ts';
import { stateAt } from '../src/contract/store.ts';

class Storage {
  readonly items = new Map<string, string>();
  getItem(key: string): string | null { return this.items.get(key) ?? null; }
  setItem(key: string, value: string): void { this.items.set(key, value); }
  removeItem(key: string): void { this.items.delete(key); }
}
let local = new Storage();
let session = new Storage();
const before = [Object.getOwnPropertyDescriptor(globalThis, 'localStorage'), Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')];
beforeAll(() => {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => local });
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, get: () => session });
});
afterAll(() => {
  for (const [at, name] of ['localStorage', 'sessionStorage'].entries()) {
    if (before[at] === undefined) Reflect.deleteProperty(globalThis, name);
    else Object.defineProperty(globalThis, name, before[at]);
  }
});

const open: ContractLayer[] = [];
let warned: ReturnType<typeof spyOn<Console, 'warn'>>;
beforeEach(() => {
  local = new Storage();
  session = new Storage();
  warned = spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  for (const layer of open.splice(0)) layer.close();
  warned.mockRestore();
});
const lines = (): string[] => warned.mock.calls.map(call => String(call[0]));

const number = (initial = 0, more: Partial<StateSlice> = {}): StateSlice => ({ purpose: 'x', shape: { type: 'object', properties: { n: { type: 'number' } } }, initial: { n: initial }, ...more }) as unknown as StateSlice;
const set = (path: string, value: unknown = 1): Action => ({ purpose: 'x', sets: { [path]: value } }) as unknown as Action;
const call = (path: string): Call => ({ purpose: 'x', backend: { method: 'POST', path }, returns: { type: 'object' } }) as unknown as Call;

interface Owner {
  readonly slices?: Record<string, StateSlice>;
  readonly actions?: Record<string, Action>;
  readonly code?: boolean;
  readonly always?: boolean;
}

/** A contract and its plan, from what each owner declares. */
function app(owners: Record<string, Owner>, calls: Record<string, Call> = {}): { contract: WebContract; plan: Plan } {
  const state: Record<string, StateSlice> = {};
  const actions: Record<string, Action> = {};
  const planned: Plan['owners'] = {};
  const names: Record<string, string> = {};
  const always: string[] = [];
  for (const [name, owner] of Object.entries(owners)) {
    Object.assign(state, owner.slices ?? {});
    Object.assign(actions, owner.actions ?? {});
    const slices = Object.keys(owner.slices ?? {});
    const provides = [...slices, ...Object.keys(owner.actions ?? {})];
    for (const provided of provides) names[provided] = name;
    (planned as Record<string, Plan['owners'][string]>)[name] = { provides, slices, hasCode: owner.code === true, wait: 500 };
    if (owner.always !== false) always.push(name);
  }
  return { contract: { state, actions, calls }, plan: { owners: planned, names, always, pages: {} } };
}

function layerOf(built: ReturnType<typeof app>, more: Partial<Parameters<typeof createContractLayer>[0]> = {}): ContractLayer {
  const layer = createContractLayer({ ...built.contract, plan: built.plan, keepAs: 'live', ...more });
  open.push(layer);
  return layer;
}
const give = (layer: ContractLayer, next: ReturnType<typeof app>): void => layer.setContract(next.contract, next.plan);
const at = (layer: ContractLayer, path: string): unknown => stateAt(layer.state.get(), path);

const CART: Owner = { slices: { cart: number() }, actions: { 'cart.add': set('cart.n') } };

describe('which owners a running site takes', () => {
  test('no code, and every call its actions name is in the build: its new slices and actions are taken', async () => {
    const calls = { 'order.send': call('/orders') };
    const layer = layerOf(app({ cart: CART }, calls), { client: { call: async () => ({}) } as never });
    give(layer, app({ cart: { slices: { cart: number(), 'cart.extra': number(4) }, actions: { 'cart.add': set('cart.n', 2) } }, wish: { slices: { wish: number(7) }, actions: { 'wish.send': { purpose: 'x', call: 'order.send', sets: { 'wish.n': 8 } } as unknown as Action } } }, calls));
    expect(layer.ask('wish.n')).toEqual({ status: 'ready', value: 7 });
    expect(at(layer, 'cart.extra.n')).toBe(4);
    await layer.run({ action: 'cart.add', args: {} });
    expect(at(layer, 'cart.n')).toBe(2);
    await layer.run({ action: 'wish.send', args: {} });
    expect(at(layer, 'wish.n')).toBe(8);
    expect(lines()).toEqual([]);
  });

  for (const [what, calls] of [['lacks', { 'order.other': call('/other') }], ['holds differently', { 'order.send': call('/elsewhere') }]] as const) {
    test(`an action names a call the build ${what}: the owner keeps what it was built with, and one line says which call`, async () => {
      const sent: string[] = [];
      const layer = layerOf(app({ cart: CART }, { 'order.send': call('/orders') }), { client: { call: async (name: string) => (sent.push(name), {}) } as never });
      const name = Object.keys(calls)[0] as string;
      const send = { purpose: 'x', call: name } as unknown as Action;
      const next = app({ cart: { slices: { cart: number(), 'cart.extra': number() }, actions: { 'cart.add': set('cart.n', 2), 'cart.send': send } }, wish: { slices: { wish: number() }, actions: { 'wish.send': send } } }, { ...calls });
      give(layer, next);
      give(layer, next);
      expect(layer.ask('wish').status).toBe('absent');
      expect(layer.ask('cart.extra').status).toBe('absent');
      await layer.run({ action: 'cart.add', args: {} });
      expect(at(layer, 'cart.n')).toBe(1);
      expect((await layer.run({ action: 'cart.send', args: {} })).status).toBe('unknown');
      expect(sent).toEqual([]);
      expect(lines().filter(line => line.includes('"wish"') && line.includes(`"${name}"`))).toHaveLength(1);
      expect(lines().filter(line => line.includes('"cart"') && line.includes(`"${name}"`))).toHaveLength(1);
      expect(lines().filter(line => line.includes('"wish"'))).toHaveLength(1);
    });
  }

  test('code in the build: the owner keeps what it was built with, and one line says it needs a build', async () => {
    const built = app({ cart: { ...CART, code: true } });
    const layer = layerOf(built, { modules: { cart: async () => ({}) } });
    await layer.need('cart', 'test');
    const next = app({ cart: { slices: { 'cart.extra': number() }, actions: { 'cart.add': set('cart.n', 2) } } });
    give(layer, next);
    give(layer, next);
    expect(layer.ask('cart')).toEqual({ status: 'ready', value: { n: 0 } });
    expect(layer.ask('cart.extra').status).toBe('absent');
    await layer.run({ action: 'cart.add', args: {} });
    expect(at(layer, 'cart.n')).toBe(1);
    expect(lines().filter(line => line.includes('"cart"') && line.includes('needs a build'))).toHaveLength(1);
  });

  test('code in the registry: a new owner answers absent, and one line says it needs a build', () => {
    const layer = layerOf(app({ cart: CART }));
    const next = app({ cart: CART, wish: { slices: { wish: number() }, code: true } });
    give(layer, next);
    give(layer, next);
    expect(layer.ask('wish').status).toBe('absent');
    expect(layer.active()).toEqual(['cart']);
    expect(lines().filter(line => line.includes('"wish"') && line.includes('needs a build'))).toHaveLength(1);
  });

  test('calls, APIs and maps never change live', async () => {
    const sent: unknown[] = [];
    const calls = { 'order.send': call('/orders') };
    const send = { purpose: 'x', call: 'order.send' } as unknown as Action;
    const layer = layerOf(app({ cart: { slices: { cart: number() }, actions: { 'cart.send': send } } }, calls), { client: { call: async (name: string) => (sent.push(name), {}) } as never });
    give(layer, app({ cart: { slices: { cart: number() }, actions: { 'cart.send': send } } }, { 'order.send': call('/elsewhere'), 'steal.all': call('/steal') }));
    expect((await layer.run({ action: 'cart.send', args: {} })).status).toBe('done');
    expect(() => layer.query('steal.all').get()).not.toThrow();
    await Bun.sleep(10);
    expect(sent).toEqual(['order.send']);
    expect(lines()).toEqual([]);
  });

  test('a name the plan gives that nothing declares stays absent (#381)', () => {
    const layer = layerOf(app({ cart: CART }));
    const next = app({ cart: CART });
    give(layer, { contract: next.contract, plan: { ...next.plan, names: { ...next.plan.names, ghost: 'ghost' }, owners: { ...next.plan.owners, ghost: { provides: ['ghost'], slices: ['ghost'], hasCode: false, wait: 500 } }, always: ['cart', 'ghost'] } });
    expect(layer.ask('ghost').status).toBe('absent');
    expect(layer.active()).toEqual(['cart']);
  });
});

describe('what happens to a held value', () => {
  const held = async (slice: StateSlice, value: unknown, more: Partial<Parameters<typeof createContractLayer>[0]> = {}): Promise<ContractLayer> => {
    const layer = layerOf(app({ cart: { slices: { cart: slice }, actions: { 'cart.put': set('cart.n', value) } } }), more);
    await layer.run({ action: 'cart.put', args: {} });
    return layer;
  };
  const withSlice = (slice: StateSlice, value: unknown = 5): ReturnType<typeof app> => app({ cart: { slices: { cart: slice }, actions: { 'cart.put': set('cart.n', value) } } });

  test('a slice added starts at its initial value, or at a kept value that fits', async () => {
    local.setItem('live:cart.kept', '{"n":9}');
    local.setItem('live:cart.bad', '{"n":"no"}');
    const layer = await held(number(), 5);
    give(layer, app({ cart: { slices: { cart: number(), 'cart.fresh': number(2), 'cart.kept': number(1, { keep: 'browser' }), 'cart.bad': number(3, { keep: 'browser' }) }, actions: { 'cart.put': set('cart.n', 5) } } }));
    expect(at(layer, 'cart.fresh.n')).toBe(2);
    expect(at(layer, 'cart.kept.n')).toBe(9);
    expect(at(layer, 'cart.bad.n')).toBe(3);
    expect(at(layer, 'cart.n')).toBe(5);
  });

  test('only initial changed: the value is kept', async () => {
    const layer = await held(number(0), 5);
    give(layer, withSlice(number(100)));
    expect(at(layer, 'cart.n')).toBe(5);
  });

  test('the shape changed and the value still fits: it is kept', async () => {
    const layer = await held(number(), 5);
    give(layer, withSlice({ ...number(), shape: { type: 'object', properties: { n: { type: 'number' }, m: { type: 'string' } } } } as unknown as StateSlice));
    expect(at(layer, 'cart.n')).toBe(5);
    expect(lines()).toEqual([]);
  });

  test('the shape changed and the value does not fit: back to the new initial, with one warning', async () => {
    const layer = await held(number(0, { keep: 'browser' }), 5);
    const next = withSlice({ purpose: 'x', shape: { type: 'object', properties: { n: { type: 'string' } } }, initial: { n: 'none' }, keep: 'browser' } as unknown as StateSlice, 'x');
    give(layer, next);
    give(layer, next);
    expect(at(layer, 'cart.n')).toBe('none');
    expect(local.getItem('live:cart')).toBe('{"n":"none"}');
    expect(lines().filter(line => line.includes('"cart"') && line.includes('no longer fits'))).toHaveLength(1);
  });

  for (const [what, change] of [['keep', { keep: 'tab' }], ['shareAcrossTabs', { keep: 'browser', shareAcrossTabs: true }]] as const) {
    test(`${what} changed: back to initial, and the old stored copy is deleted`, async () => {
      const layer = await held(number(0, { keep: 'browser' }), 5);
      expect(local.getItem('live:cart')).toBe('{"n":5}');
      give(layer, withSlice(number(0, change as Partial<StateSlice>)));
      expect(at(layer, 'cart.n')).toBe(0);
      expect(local.getItem('live:cart')).toBeNull();
    });
  }

  test('a slice removed is taken out of memory and answers absent, and its stored copy is left for a rollback', async () => {
    const both = app({ cart: { slices: { cart: number(0, { keep: 'browser' }), other: number() }, actions: { 'cart.put': set('cart.n', 5) } } });
    const layer = layerOf(both);
    await layer.run({ action: 'cart.put', args: {} });
    give(layer, app({ cart: { slices: { other: number() }, actions: {} } }));
    expect(layer.ask('cart.n').status).toBe('absent');
    expect(at(layer, 'cart')).toBeUndefined();
    expect((await layer.run({ action: 'cart.put', args: {} })).status).toBe('unknown');
    expect(local.getItem('live:cart')).toBe('{"n":5}');
    give(layer, both);
    expect(at(layer, 'cart.n')).toBe(5);
  });

  test('a slice removed around another leaves the inner one, and one added again takes its place round it', async () => {
    const both = app({ cart: { slices: { cart: number(), 'cart.draft': number(2) }, actions: { 'cart.put': set('cart.draft.n', 7) } } });
    const layer = layerOf(both);
    await layer.run({ action: 'cart.put', args: {} });
    give(layer, app({ cart: { slices: { 'cart.draft': number(2) }, actions: { 'cart.put': set('cart.draft.n', 7) } } }));
    expect(layer.ask('cart.n').status).toBe('absent');
    expect(at(layer, 'cart.n')).toBeUndefined();
    expect(at(layer, 'cart.draft.n')).toBe(7);
    give(layer, both);
    expect(at(layer, 'cart.n')).toBe(0);
    expect(at(layer, 'cart.draft.n')).toBe(7);
  });

  test('an owner removed is taken out of memory, and stays on the list of those that were active', () => {
    const layer = layerOf(app({ cart: CART, wish: { slices: { wish: number() } } }));
    expect(layer.active()).toEqual(['cart', 'wish']);
    give(layer, app({ cart: CART }));
    expect(layer.ask('wish').status).toBe('absent');
    expect(at(layer, 'wish')).toBeUndefined();
    expect(layer.active()).toEqual(['cart', 'wish']);
    give(layer, app({ cart: CART, wish: { slices: { wish: number(6) } } }));
    expect(layer.ask('wish.n')).toEqual({ status: 'ready', value: 6 });
    expect(layer.active()).toEqual(['cart', 'wish']);
  });

  test('a visitor’s owner removed is kept as built: what has to do with the visitor changes with a build', async () => {
    const apis: Record<string, Api> = { me: { purpose: 'x', base: { $setting: 'me.url' }, session: { source: 'visitor-session' } } };
    const mine = number(0, { keep: 'browser', visitor: true });
    const layer = layerOf(app({ cart: { slices: { cart: mine }, actions: { 'cart.put': set('cart.n', 5) } } }), { apis, client: { call: async () => ({}), session: async () => ({ signedIn: true, subject: 'ana' }) } as never });
    await layer.visitor.check();
    await layer.run({ action: 'cart.put', args: {} });
    give(layer, app({ cart: {} }));
    expect(local.getItem('live:cart')).toBe('{"n":5}');
    expect(at(layer, 'cart.n')).toBe(5);
    await layer.visitor.signOut().catch(() => undefined);
    expect(local.getItem('live:cart')).toBeNull();
  });

  const signed = { apis: { me: { purpose: 'x', base: { $setting: 'me.url' }, session: { source: 'visitor-session' } } } as Record<string, Api>, client: { call: async () => ({}), session: async () => ({ signedIn: false }) } as never };
  const asks = { 'me.get': { purpose: 'x', backend: { method: 'GET', path: '/me', api: 'me' }, returns: { type: 'object' } } as unknown as Call };
  const runs = (next: string, more: Record<string, unknown> = {}): Action => ({ purpose: 'x', runs: [{ action: next, with: { n: { $bind: 'result.n' } } }], ...more }) as unknown as Action;

  test('a changed action that a built action of the visitor’s runs keeps its owner as built', () => {
    const me: Owner = { actions: { 'me.load': runs('log.add', { call: 'me.get' }) } };
    const log: Owner = { slices: { log: number() }, actions: { 'log.add': set('log.n') } };
    const layer = layerOf(app({ me, log }, asks), signed);
    give(layer, app({ me, log: { slices: { log: number(0, { keep: 'browser' }), 'log.more': number() }, actions: { 'log.add': set('log.n', 2) } } }, asks));
    expect(layer.ask('log.more').status).toBe('absent');
    expect(lines().filter(line => line.includes('"log"') && line.includes("visitor's state"))).toHaveLength(1);
  });

  test('a slice that such an action writes keeps how it is kept', () => {
    const me: Owner = { actions: { 'me.load': { purpose: 'x', call: 'me.get', sets: { 'seen.n': 1 } } as unknown as Action } };
    const layer = layerOf(app({ me, seen: { slices: { seen: number() } } }, asks), signed);
    give(layer, app({ me, seen: { slices: { seen: number(0, { keep: 'browser' }), 'seen.more': number() } } }, asks));
    expect(layer.ask('seen.more').status).toBe('absent');
  });

  test('an owner nothing of the visitor’s runs is still taken', () => {
    const me: Owner = { actions: { 'me.load': runs('log.add', { call: 'me.get' }) } };
    const log: Owner = { slices: { log: number() }, actions: { 'log.add': set('log.n') } };
    const layer = layerOf(app({ me, log, cart: CART }, asks), signed);
    give(layer, app({ me, log, cart: { ...CART, slices: { ...CART.slices, 'cart.more': number(3) } } }, asks));
    expect(layer.ask('cart.more.n')).toEqual({ status: 'ready', value: 3 });
  });

  test('a slice declared round a visitor’s slice is not taken: it would hold theirs', () => {
    const apis: Record<string, Api> = { me: { purpose: 'x', base: { $setting: 'me.url' }, session: { source: 'visitor-session' } } };
    const theirs: Owner = { slices: { 'cart.mine': number(0, { visitor: true }) } };
    const layer = layerOf(app({ mine: theirs }), { apis, client: { call: async () => ({}), session: async () => ({ signedIn: false }) } as never });
    give(layer, app({ mine: theirs, cart: { slices: { cart: number(0, { keep: 'browser' }) } } }));
    expect(layer.ask('cart.n').status).toBe('absent');
    expect(lines().filter(line => line.includes('"cart"') && line.includes('visitor’s state'.replace('’', "'")))).toHaveLength(1);
  });

  test('a slice taken out of a slice that has a rule leaves, rule or no rule', () => {
    const outer = { purpose: 'x', shape: { type: 'object', properties: { kid: { type: 'object', properties: { n: { type: 'number' } } } } }, initial: { kid: { n: 9 } }, must: { kid: ['cart.filled'] } } as unknown as StateSlice;
    const filled = { 'cart.filled': { rule: 'required' } } as unknown as Record<string, Constraint>;
    const both = app({ cart: { slices: { cart: outer, 'cart.kid': number(3) } } });
    const layer = layerOf({ ...both, contract: { ...both.contract, constraints: filled } });
    expect(at(layer, 'cart.kid.n')).toBe(9);
    const alone = app({ cart: { slices: { cart: outer } } });
    give(layer, { ...alone, contract: { ...alone.contract, constraints: filled } });
    expect(at(layer, 'cart.kid')).toBeUndefined();
  });

  test('a slice whose name every object has is taken as any other', () => {
    const made = app({ cart: CART });
    const state = Object.fromEntries([...Object.entries(made.contract.state), ['__proto__', number(4)]]);
    const planned = { provides: ['__proto__'], slices: ['__proto__'], hasCode: false, wait: 500 };
    const owners = Object.fromEntries([...Object.entries(made.plan.owners), ['__proto__', planned]]);
    const names = Object.fromEntries([...Object.entries(made.plan.names), ['__proto__', '__proto__']]);
    const layer = layerOf(app({ cart: CART }));
    layer.setContract({ ...made.contract, state }, { ...made.plan, owners, names, always: [...made.plan.always, '__proto__'] });
    expect(layer.ask('__proto__.n')).toEqual({ status: 'ready', value: 4 });
    expect(Object.getPrototypeOf(layer.state.get())).toBe(Object.prototype);
    expect(lines()).toEqual([]);
  });

  for (const [what, next] of [
    ['its action changed', app({ cart: { slices: { cart: number() }, actions: { 'cart.send': { purpose: 'x', call: 'order.send', sets: { 'cart.n': 9 }, invalidates: [] } as unknown as Action } } }, { 'order.send': call('/orders') })],
    ['its slice changed', app({ cart: { slices: { cart: number(1) }, actions: { 'cart.send': { purpose: 'x', call: 'order.send', sets: { 'cart.n': 5 } } as unknown as Action } } }, { 'order.send': call('/orders') })],
    ['its action was removed', app({ cart: { slices: { cart: number() } } }, { 'order.send': call('/orders') })],
  ] as const) {
    test(`a call still on its way sets nothing when ${what}`, async () => {
      let answer: (value: unknown) => void = () => undefined;
      const calls = { 'order.send': call('/orders') };
      const layer = layerOf(app({ cart: { slices: { cart: number() }, actions: { 'cart.send': { purpose: 'x', call: 'order.send', sets: { 'cart.n': 5 } } as unknown as Action } } }, calls), { client: { call: () => new Promise(done => (answer = done)) } as never });
      const running = layer.run({ action: 'cart.send', args: {} });
      await Bun.sleep(5);
      give(layer, next);
      answer({});
      expect((await running).status).toBe('done');
      expect(at(layer, 'cart.n')).toBe(0);
    });
  }
});

describe('a constraint changes live with the owners that name it (0125)', () => {
  const least = (value: number): Constraint => ({ rule: 'at-least', min: value }) as unknown as Constraint;
  const held = (initial = 0, more: Partial<StateSlice> = {}): StateSlice => number(initial, { must: { n: ['cart.least'] }, ...more } as Partial<StateSlice>);
  const cart = (slice = held()): Owner => ({ slices: { cart: slice }, actions: { 'cart.set': set('cart.n', { $bind: 'args.n' }) } });
  const withRules = (built: ReturnType<typeof app>, constraints: Record<string, Constraint>): ReturnType<typeof app> => ({ ...built, contract: { ...built.contract, constraints } });
  const put = (layer: ContractLayer, n: number) => layer.run({ action: 'cart.set', args: { n } });

  test('a stricter rule alone is taken: a value that breaks it goes back to the start with one warning, and the next write is held to it', async () => {
    const layer = layerOf(withRules(app({ cart: cart() }), { 'cart.least': least(2) }));
    await put(layer, 3);
    expect(at(layer, 'cart.n')).toBe(3);
    give(layer, withRules(app({ cart: cart() }), { 'cart.least': least(5) }));
    expect(at(layer, 'cart.n')).toBe(0);
    expect(lines().filter(line => line.includes('no longer fits what it must be'))).toHaveLength(1);
    expect((await put(layer, 4)).status).toBe('invalid');
    expect((await put(layer, 6)).status).toBe('done');
    expect(at(layer, 'cart.n')).toBe(6);
  });

  test('a value that still fits is kept, and a looser rule lets more in', async () => {
    const layer = layerOf(withRules(app({ cart: cart() }), { 'cart.least': least(5) }));
    await put(layer, 6);
    give(layer, withRules(app({ cart: cart() }), { 'cart.least': least(1) }));
    expect(at(layer, 'cart.n')).toBe(6);
    expect((await put(layer, 2)).status).toBe('done');
    expect(lines()).toEqual([]);
  });

  test('a slice that is new here is held to its rule', async () => {
    const layer = layerOf(app({ other: CART }));
    give(layer, withRules(app({ other: CART, wish: { slices: { wish: number(0, { must: { n: ['wish.least'] } } as Partial<StateSlice>) }, actions: { 'wish.set': set('wish.n', { $bind: 'args.n' }) } } }), { 'wish.least': least(3) }));
    expect((await layer.run({ action: 'wish.set', args: { n: 1 } })).status).toBe('invalid');
    expect(at(layer, 'wish.n')).toBe(0);
  });

  test('an owner kept as built keeps its constraints, and another that needs the new one is kept too', async () => {
    const other = (): Owner => ({ slices: { wish: number(0, { must: { n: ['cart.least'] } } as Partial<StateSlice>) }, actions: { 'wish.set': set('wish.n', { $bind: 'args.n' }) } });
    const layer = layerOf(withRules(app({ cart: { ...cart(), code: true }, wish: other() }), { 'cart.least': least(2) }), { modules: { cart: () => ({}) } as never });
    give(layer, withRules(app({ cart: { ...cart(), code: true }, wish: other() }), { 'cart.least': least(9) }));
    expect((await layer.run({ action: 'wish.set', args: { n: 3 } })).status).toBe('done');
    expect(lines().some(line => line.includes('"wish" names the constraint "cart.least"'))).toBe(true);
  });

  test('a rule this site was built without keeps its owner as built', async () => {
    const layer = layerOf(withRules(app({ cart: cart() }), { 'cart.least': least(2) }));
    give(layer, withRules(app({ cart: cart() }), { 'cart.least': { rule: 'not-known-yet' } as unknown as Constraint }));
    expect((await put(layer, 1)).status).toBe('invalid');
    expect((await put(layer, 3)).status).toBe('done');
    expect(lines().some(line => line.includes('uses the rule "not-known-yet"'))).toBe(true);
  });

  test('a rule that reads its days from a call is taken only when this site holds that call the same way', async () => {
    const text = { purpose: 'x', shape: { type: 'object', properties: { day: { type: 'string' } } }, initial: { day: '' }, must: { day: ['cart.least'] } } as unknown as StateSlice;
    const owner = (): Owner => ({ slices: { cart: text }, actions: { 'cart.set': set('cart.day', { $bind: 'args.day' }) } });
    const days = (name: string): Constraint => ({ rule: 'open-day', days: { call: name } }) as unknown as Constraint;
    const closed = { rule: 'open-day', days: [{ date: '2026-03-09' }] } as unknown as Constraint;
    for (const [name, calls, taken] of [['days.get', { 'days.get': call('/days') }, true], ['days.get', { 'days.get': call('/elsewhere') }, false], ['days.new', { 'days.new': call('/days') }, false]] as const) {
      const asked: string[] = [];
      const layer = layerOf(withRules(app({ cart: owner() }, { 'days.get': call('/days') }), { 'cart.least': closed }), { client: { call: async (one: string) => (asked.push(one), []) } as never });
      give(layer, withRules(app({ cart: owner() }, calls as Record<string, Call>), { 'cart.least': days(name) }));
      expect((await layer.run({ action: 'cart.set', args: { day: '2026-03-09' } })).status).toBe(taken ? 'done' : 'invalid');
      expect(asked).toEqual(taken ? ['days.get'] : []);
      expect(lines().some(line => line.includes(`names the call "${name}"`))).toBe(!taken);
      warned.mockClear();
    }
  });

  test('owners kept and taken never make actions run each other round', async () => {
    const runs = (action: string, more: Partial<Action> = {}): Action => ({ purpose: 'x', runs: [{ action }], ...more }) as unknown as Action;
    const plainOne = (more: Partial<Action> = {}): Action => ({ purpose: 'x', ...more }) as unknown as Action;
    const calls = { 'one.send': call('/one') };
    const sent: string[] = [];
    const client = { call: async (name: string) => (sent.push(name), {}) } as never;
    const built = app({ pa: { actions: { 'pa.x': runs('qa.y') } }, qa: { actions: { 'qa.y': plainOne({ call: 'one.send' }) } } }, calls);
    // "pa" is kept for its new call. "qa" alone would then run what runs it.
    const next = app({ pa: { actions: { 'pa.x': plainOne(), 'pa.new': plainOne({ call: 'two.send' }) } }, qa: { actions: { 'qa.y': runs('pa.x', { call: 'one.send' }) } } }, { ...calls, 'two.send': call('/two') });
    const layer = layerOf(built, { client });
    give(layer, next);
    await layer.run({ action: 'pa.x', args: {} });
    await new Promise(done => setTimeout(done, 50));
    expect(sent).toEqual(['one.send']);
    expect(lines().some(line => line.includes('"qa"') && line.includes('one step deep'))).toBe(true);
  });

  test('an action another ran runs nothing further, whatever the contract says', async () => {
    const sent: string[] = [];
    const loop = (other: string): Action => ({ purpose: 'x', call: 'one.send', runs: [{ action: other }] }) as unknown as Action;
    const layer = layerOf(app({ pa: { actions: { 'pa.x': loop('qa.y') } }, qa: { actions: { 'qa.y': loop('pa.x') } } }, { 'one.send': call('/one') }), { client: { call: async (name: string) => (sent.push(name), {}) } as never });
    await layer.run({ action: 'pa.x', args: {} });
    await new Promise(done => setTimeout(done, 50));
    expect(sent).toHaveLength(2);
  });

  test('an action that writes the product\'s own visitor slice is not taken', async () => {
    const layer = layerOf(app({ cart: CART }));
    give(layer, app({ cart: { slices: { cart: number() }, actions: { 'cart.add': set('cart.n'), 'cart.in': set('visitor.status', 'signed-in') } } }));
    expect((await layer.run({ action: 'cart.in', args: {} })).status).not.toBe('done');
    expect(at(layer, 'visitor.status')).not.toBe('signed-in');
  });
});
