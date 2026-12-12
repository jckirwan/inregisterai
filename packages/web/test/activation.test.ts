import { describe, expect, test } from 'bun:test';
import type { StateSlice } from '@inregister/definition';
import type { Plan } from '@inregister/definition/plan';
import { createContractLayer } from '../src/contract/layer.ts';
import type { Gate, OwnerContext, OwnerModule, Report } from '../src/contract/activation.ts';

const slice = (initial: unknown, shape: Record<string, string>): StateSlice =>
  ({ purpose: 'x', shape: { type: 'object', properties: Object.fromEntries(Object.entries(shape).map(([key, type]) => [key, { type }])) }, initial }) as unknown as StateSlice;

const SLICES: Record<string, StateSlice> = {
  session: slice({ plan: '' }, { plan: 'string' }),
  cart: slice({ count: 0 }, { count: 'number' }),
  'cart.draft': slice({ title: '' }, { title: 'string' }),
  wizard: slice({ step: 'one' }, { step: 'string' }),
};

const ACTIONS = {
  'session.choose': { purpose: 'x', takes: { type: 'object', properties: { plan: { type: 'string' } } }, sets: { 'session.plan': { $bind: 'args.plan' } } },
  'cart.add': { purpose: 'x', sets: { 'cart.count': 1 } },
  'wizard.next': { purpose: 'x', sets: { 'wizard.step': 'two' } },
};

const PLAN: Plan = {
  owners: {
    session: { provides: ['session', 'session.choose'], slices: ['session'], hasCode: false, wait: 5000 },
    cart: { provides: ['cart', 'cart.draft', 'cart.add'], slices: ['cart', 'cart.draft'], hasCode: true, wait: 200 },
    wizard: { provides: ['wizard', 'wizard.next'], slices: ['wizard'], hasCode: false, wait: 5000 },
  },
  names: { session: 'session', 'session.choose': 'session', cart: 'cart', 'cart.draft': 'cart', 'cart.add': 'cart', wizard: 'wizard', 'wizard.next': 'wizard' },
  always: ['session'],
  pages: { 'cart-page': { activates: ['cart'], warms: [] }, 'wizard-page': { activates: ['wizard'], warms: ['cart'] } },
};

function layerWith(extra: Partial<Parameters<typeof createContractLayer>[0]> = {}) {
  return createContractLayer({ state: SLICES, actions: ACTIONS as never, plan: PLAN, keepAs: 'test', throwOnDrawing: true, ...extra });
}

const reports = (layer: ReturnType<typeof layerWith>): Report[] => {
  const seen: Report[] = [];
  layer.onReport(report => seen.push(report));
  return seen;
};

describe('asking by name', () => {
  test('only the always owners are in at the start, and the rest are pending', () => {
    const layer = layerWith();
    expect(layer.active()).toEqual(['session']);
    expect(layer.ask('session.plan')).toEqual({ status: 'ready', value: '' });
    expect(layer.ask('wizard')).toEqual({ status: 'pending', owner: 'wizard' });
    expect(layer.state.get()['wizard']).toBeUndefined();
    layer.close();
  });

  test('a name nobody provides is absent, and the closest names come with it', () => {
    const layer = layerWith();
    const answer = layer.ask('wizzard');
    expect(answer.status).toBe('absent');
    if (answer.status === 'absent') expect(answer.closest).toContain('wizard');
    layer.close();
  });

  test('need activates the owner, and asking again is ready', async () => {
    const layer = layerWith();
    const answer = await layer.need('wizard.step', 'click');
    expect(answer).toEqual({ status: 'ready', value: 'one' });
    expect(layer.active()).toEqual(['session', 'wizard']);
    layer.close();
  });

  test('a slice named owner.name sits inside the owner\'s slice and is read by its path', async () => {
    const layer = layerWith({ modules: { cart: () => Promise.resolve({}) } });
    await layer.need('cart', 'click');
    expect(layer.ask('cart.draft.title')).toEqual({ status: 'ready', value: '' });
    expect(layer.ask('cart.count')).toEqual({ status: 'ready', value: 0 });
    layer.close();
  });

  test('activating twice keeps the value', async () => {
    const layer = layerWith();
    await layer.need('wizard', 'click');
    await layer.run({ action: 'wizard.next', args: {} });
    expect(layer.ask('wizard.step')).toEqual({ status: 'ready', value: 'two' });
    await layer.need('wizard', 'effect');
    expect(layer.ask('wizard.step')).toEqual({ status: 'ready', value: 'two' });
    layer.close();
  });
});

describe('entering a page', () => {
  test('activates what the page lists, and nothing else', () => {
    const layer = layerWith({ modules: { cart: () => Promise.resolve({}) } });
    const seen = reports(layer);
    layer.enter('wizard-page');
    expect(layer.active()).toEqual(['session', 'wizard']);
    expect(seen.filter(report => report.kind === 'activated').map(report => (report as { tier: string }).tier)).toEqual(['page']);
    layer.close();
  });

  test('a page that is prefetched or hidden activates nothing until it is allowed', () => {
    let allowed = false;
    const waiting: (() => void)[] = [];
    const gate: Gate = { allowed: () => allowed, whenAllowed: then => (allowed ? (then(), () => undefined) : (waiting.push(then), () => undefined)) };
    const layer = layerWith({ gate });
    layer.enter('wizard-page');
    expect(layer.active()).toEqual(['session']);
    allowed = true;
    for (const then of waiting) then();
    expect(layer.active()).toEqual(['session', 'wizard']);
    layer.close();
  });

  test('warming downloads at idle and runs nothing', () => {
    let loaded = 0;
    const warmed: string[] = [];
    const idle: (() => void)[] = [];
    const layer = layerWith({ modules: { cart: () => ((loaded += 1), Promise.resolve({})) }, chunks: { cart: '/owners/cart.js' }, warm: (owner, address) => warmed.push(`${owner}:${address}`), idle: then => idle.push(then) });
    const seen = reports(layer);
    layer.enter('wizard-page');
    expect(warmed).toEqual([]);
    for (const then of idle) then();
    expect(warmed).toEqual(['cart:/owners/cart.js']);
    expect(loaded).toBe(0);
    expect(layer.active()).not.toContain('cart');
    expect(seen.some(report => report.kind === 'warmed')).toBe(true);
    layer.close();
  });
});

describe('never while drawing', () => {
  test('need, enter and run are refused while a page is drawing, and reported', async () => {
    const layer = layerWith();
    const seen = reports(layer);
    expect(() => layer.whileDrawing(() => layer.enter('wizard-page'))).toThrow();
    await expect(layer.whileDrawing(() => layer.need('wizard', 'draw'))).rejects.toThrow();
    expect(seen.filter(report => report.kind === 'drawing').length).toBe(2);
    expect(layer.active()).toEqual(['session']);
    layer.close();
  });

  test('outside a test runner the call is only reported, and answers what it knows', async () => {
    const layer = layerWith({ throwOnDrawing: false });
    const answer = await layer.whileDrawing(() => layer.need('wizard', 'draw'));
    expect(answer.status).toBe('pending');
    expect(layer.active()).toEqual(['session']);
    layer.close();
  });
});

describe('an owner with code', () => {
  test('is pending while its code loads, and the slices join when it is done', async () => {
    let release: (module: OwnerModule) => void = () => undefined;
    const layer = layerWith({ modules: { cart: () => new Promise<OwnerModule>(resolve => (release = resolve)) } });
    const asked = layer.need('cart', 'click');
    expect(layer.ask('cart')).toEqual({ status: 'pending', owner: 'cart' });
    release({});
    expect((await asked).status).toBe('ready');
    layer.close();
  });

  test('its code may write only its own state and run only its own actions', async () => {
    let context: OwnerContext | undefined;
    const layer = layerWith({ modules: { cart: () => Promise.resolve({ activate: (given: OwnerContext) => void (context = given) }) } });
    const seen = reports(layer);
    await layer.need('cart', 'click');
    context?.set('cart.count', 3);
    expect(layer.ask('cart.count')).toEqual({ status: 'ready', value: 3 });
    expect(() => context?.set('session.plan', 'x')).toThrow();
    await expect(context?.run('wizard.next')).rejects.toThrow();
    expect(seen.filter(report => report.kind === 'refused').length).toBe(2);
    layer.close();
  });

  test('a failure answers error, and the next ask from an event tries again, no sooner than two seconds', async () => {
    let clock = 1000;
    let fail = true;
    let tries = 0;
    const layer = layerWith({
      now: () => clock,
      modules: { cart: () => ((tries += 1), fail ? Promise.reject(new Error('the network is down')) : Promise.resolve({})) },
    });
    const seen = reports(layer);
    const first = await layer.need('cart', 'click');
    expect(first).toEqual({ status: 'error', owner: 'cart', reason: 'the network is down', at: 1000 });
    expect(seen.some(report => report.kind === 'activated' && report.failed === 'the network is down')).toBe(true);
    // Asking while drawing only reads, so it keeps saying error.
    expect(layer.ask('cart').status).toBe('error');
    // An effect that reruns at once does not try again.
    clock = 1500;
    await layer.need('cart', 'effect');
    expect(tries).toBe(1);
    fail = false;
    clock = 3100;
    expect(await layer.need('cart', 'effect')).toEqual({ status: 'ready', value: { count: 0, draft: { title: '' } } });
    expect(tries).toBe(2);
    layer.close();
  });

  test('an owner that takes longer than its wait is an error, and nothing waits forever', async () => {
    const layer = layerWith({ modules: { cart: () => new Promise(() => undefined) } });
    const answer = await layer.need('cart', 'click');
    expect(answer.status).toBe('error');
    if (answer.status === 'error') expect(answer.reason).toContain('200 milliseconds');
    layer.close();
  });
});

describe('a layer with no plan', () => {
  test('every owner is active from the start, with one fallback report', () => {
    const warn = console.warn;
    console.warn = () => undefined;
    try {
      const layer = createContractLayer({ state: SLICES, actions: ACTIONS as never, keepAs: 'test' });
      expect(layer.active()).toEqual(['app']);
      expect(layer.ask('wizard.step')).toEqual({ status: 'ready', value: 'one' });
      layer.close();
    } finally {
      console.warn = warn;
    }
  });
});

describe('an action whose owner is cold', () => {
  test('activates the owner first, then does what it says', async () => {
    const layer = layerWith();
    expect(layer.ask('wizard').status).toBe('pending');
    const outcome = await layer.run({ action: 'wizard.next', args: {} });
    expect(outcome.status).toBe('done');
    expect(layer.ask('wizard.step')).toEqual({ status: 'ready', value: 'two' });
    layer.close();
  });

  test('a failed activation answers error and does nothing', async () => {
    const layer = layerWith({ modules: { cart: () => Promise.reject(new Error('gone')) } });
    const outcome = await layer.run({ action: 'cart.add', args: {} });
    expect(outcome).toEqual({ action: 'cart.add', status: 'error', reason: 'gone' });
    layer.close();
  });
});

describe('a newer plan', () => {
  test('a new always owner starts, and an owner already active stays active', () => {
    const layer = layerWith();
    void layer.need('wizard', 'event');
    layer.setPlan({ ...PLAN, always: ['session', 'wizard'] });
    expect(layer.active()).toContain('wizard');
    // Taking an owner out of the always list does not drop it: the active set only grows.
    layer.setPlan({ ...PLAN, always: [] });
    expect(layer.active()).toContain('session');
    expect(layer.active()).toContain('wizard');
    layer.close();
  });
});
