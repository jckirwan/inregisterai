import { describe, expect, test } from 'bun:test';
import type { Action, StateSlice } from '@inregister/definition';
import type { Plan } from '@inregister/definition/plan';
import { createContractLayer } from '../src/contract/layer.ts';
import type { ActionOutcome } from '../src/contract/layer.ts';
import type { OwnerModule, Report } from '../src/contract/activation.ts';

const slice = (initial: unknown): StateSlice => ({ purpose: 'x', shape: { type: 'object', properties: { count: { type: 'number' } } }, initial }) as unknown as StateSlice;

const SLICES = { session: slice({ count: 0 }), cart: slice({ count: 0 }) };
const ACTIONS: Record<string, Action> = {
  'cart.add': { purpose: 'x', call: 'cart.add', takes: { type: 'object', properties: { n: { type: 'number' } } }, sets: { 'cart.count': { $bind: 'result.count' } } },
  'session.checkout': { purpose: 'x', sets: { 'session.count': 1 }, runs: [{ action: 'cart.add', with: { n: { $bind: 'args.n' } } }] },
};
const PLAN: Plan = {
  owners: {
    session: { provides: ['session', 'session.checkout'], slices: ['session'], hasCode: false, wait: 5000 },
    cart: { provides: ['cart', 'cart.add'], slices: ['cart'], hasCode: true, wait: 100 },
  },
  names: { session: 'session', 'session.checkout': 'session', cart: 'cart', 'cart.add': 'cart' },
  always: ['session'],
  pages: {},
};

/** A client that counts what it is sent, and keeps the signal it was given. */
function stand() {
  const sent: { name: string; input: unknown; signal: AbortSignal | undefined }[] = [];
  const client = {
    call(name: string, input?: unknown, init?: { signal?: AbortSignal }) {
      sent.push({ name, input, signal: init?.signal });
      return Promise.resolve({ count: (input as { n?: number } | undefined)?.n ?? 1 });
    },
  };
  return { sent, client };
}

/** A slow owner: its code arrives when the test says. */
function slowOwner() {
  let arrive: (module: OwnerModule) => void = () => undefined;
  const load = () => new Promise<OwnerModule>(resolve => (arrive = resolve));
  return { load, arrive: () => arrive({}) };
}

function layerWith(client: unknown, load: () => Promise<OwnerModule>) {
  const layer = createContractLayer({ client: client as never, state: SLICES, actions: ACTIONS, calls: { 'cart.add': { purpose: 'x' } } as never, plan: PLAN, modules: { cart: load }, keepAs: 'cold', throwOnDrawing: true });
  const reports: Report[] = [];
  const told: ActionOutcome[] = [];
  layer.onReport(report => reports.push(report));
  return { layer, reports, told };
}

describe('a cold call waits in one slot per action', () => {
  test('a double click sends one call: the older is superseded and the newer goes ahead', async () => {
    const { sent, client } = stand();
    const owner = slowOwner();
    const { layer, reports } = layerWith(client, owner.load);
    const first = layer.run({ action: 'cart.add', args: { n: 1 } });
    const second = layer.run({ action: 'cart.add', args: { n: 2 } });
    expect(await first).toEqual({ action: 'cart.add', status: 'superseded' });
    owner.arrive();
    expect((await second).status).toBe('done');
    expect(sent.length).toBe(1);
    expect(sent[0]?.input).toEqual({ n: 2 });
    expect(reports.filter(report => report.kind === 'call').map(report => (report as { outcome: string }).outcome)).toEqual(['superseded']);
    layer.close();
  });

  test('listeners hear pending while the owner loads, then the outcome', async () => {
    const { client } = stand();
    const owner = slowOwner();
    const { layer } = layerWith(client, owner.load);
    const heard: string[] = [];
    layer.onOutcome(outcome => heard.push(outcome.status));
    const run = layer.run({ action: 'cart.add', args: { n: 1 } });
    owner.arrive();
    await run;
    expect(heard).toEqual(['pending', 'done']);
    layer.close();
  });

  test('a slow owner gives timeout after its wait, and the call is not sent later', async () => {
    const { sent, client } = stand();
    const owner = slowOwner();
    const { layer, reports } = layerWith(client, owner.load);
    const outcome = await layer.run({ action: 'cart.add', args: { n: 1 } });
    expect(outcome.status).toBe('timeout');
    if (outcome.status === 'timeout') expect(outcome.waited).toBeGreaterThanOrEqual(90);
    // The activation carries on, but the call that gave up is never sent.
    owner.arrive();
    await layer.need('cart', 'click');
    expect(layer.active()).toContain('cart');
    expect(sent.length).toBe(0);
    expect(reports.some(report => report.kind === 'call' && report.outcome === 'timeout')).toBe(true);
    layer.close();
  });

  test('a withdrawn call is never sent', async () => {
    const { sent, client } = stand();
    const owner = slowOwner();
    const { layer, reports } = layerWith(client, owner.load);
    const controller = new AbortController();
    const run = layer.run({ action: 'cart.add', args: { n: 1 }, signal: controller.signal });
    controller.abort();
    expect(await run).toEqual({ action: 'cart.add', status: 'withdrawn' });
    owner.arrive();
    await layer.need('cart', 'click');
    expect(sent.length).toBe(0);
    expect(reports.some(report => report.kind === 'call' && report.outcome === 'withdrawn')).toBe(true);
    layer.close();
  });

  test('a signal already aborted sends nothing, and one that is not goes to the client', async () => {
    const { sent, client } = stand();
    const owner = slowOwner();
    const { layer } = layerWith(client, owner.load);
    const gone = new AbortController();
    gone.abort();
    expect((await layer.run({ action: 'cart.add', args: {}, signal: gone.signal })).status).toBe('withdrawn');
    const live = new AbortController();
    const run = layer.run({ action: 'cart.add', args: { n: 3 }, signal: live.signal });
    owner.arrive();
    await run;
    expect(sent[0]?.signal).toBe(live.signal);
    layer.close();
  });

  test('an owner that fails to activate answers error, and the call is not sent', async () => {
    const { sent, client } = stand();
    const { layer } = layerWith(client, () => Promise.reject(new Error('gone')));
    expect(await layer.run({ action: 'cart.add', args: {} })).toEqual({ action: 'cart.add', status: 'error', reason: 'gone' });
    expect(sent.length).toBe(0);
    layer.close();
  });
});

describe('runs', () => {
  test('after its own state is set, an action runs another owner\'s action, activating that owner first', async () => {
    const { sent, client } = stand();
    const owner = slowOwner();
    const { layer } = layerWith(client, owner.load);
    const outcome = await layer.run({ action: 'session.checkout', args: { n: 4 } });
    expect(outcome.status).toBe('done');
    expect(layer.ask('session.count')).toEqual({ status: 'ready', value: 1 });
    expect(layer.ask('cart').status).toBe('pending');
    owner.arrive();
    await layer.need('cart', 'click');
    // The run waited for the owner, which is ready now, and the call was sent with what was bound.
    for (let turn = 0; turn < 5 && sent.length === 0; turn += 1) await new Promise(resolve => setTimeout(resolve, 5));
    expect(sent[0]?.input).toEqual({ n: 4 });
    layer.close();
  });
});
