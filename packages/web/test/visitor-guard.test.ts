import { describe, expect, test } from 'bun:test';
import type { Action, Api, Call, StateSlice } from '@inregister/definition';
import type { Plan } from '@inregister/definition/plan';
import { createContractLayer } from '../src/contract/layer.ts';
import { stateAt, withStateAt } from '../src/contract/store.ts';

/**
 * A sign-out while a visitor's call is still on its way (security review): the late answer must not write the old
 * visitor's data back into a slice or the cache, and nothing may write a visitor's slice while no one is signed in.
 */
const SLICES: Record<string, StateSlice> = {
  account: { purpose: 'The visitor’s own choices.', shape: { type: 'object', properties: { name: { type: 'string' } } }, initial: { name: '' }, visitor: true } as unknown as StateSlice,
};
const APIS: Record<string, Api> = { me: { purpose: 'Accounts.', base: { $setting: 'me.url' }, session: { source: 'visitor-session' } } };
const CALLS: Record<string, Call> = {
  'me.get': { purpose: 'Me.', backend: { method: 'GET', path: '/me', api: 'me' }, returns: { type: 'object', properties: { name: { type: 'string' } } } },
};
const ACTIONS: Record<string, Action> = {
  'account.load': { purpose: 'Loads me.', call: 'me.get', sets: { 'account.name': { $bind: 'result.name' } }, runs: [{ action: 'account.mark', with: {} }] },
  'account.mark': { purpose: 'Marks.', sets: { 'account.name': 'marked' } },
};
const PLAN: Plan = { owners: { account: { provides: ['account', 'account.load', 'account.mark'], slices: ['account'], hasCode: false, wait: 5000 } }, names: { account: 'account', 'account.load': 'account', 'account.mark': 'account' }, always: ['account'], pages: {} };

/** A client whose calls answer only when the test says, as a slow network would. */
function slowClient(signedIn = true) {
  const waiting: ((value: unknown) => void)[] = [];
  let sent = 0;
  return {
    client: {
      call: () => {
        sent += 1;
        return new Promise(resolve => waiting.push(resolve));
      },
      session: async () => ({ signedIn, subject: '0123456789abcdef0123456789abcdef' }),
      signOut: async () => undefined,
    },
    answer: (value: unknown) => {
      for (const resolve of waiting.splice(0)) resolve(value);
    },
    sent: () => sent,
  };
}

const settle = async (): Promise<void> => {
  for (let index = 0; index < 5; index += 1) await Promise.resolve();
};

function layerWith(client: unknown) {
  return createContractLayer({ client: client as never, state: SLICES, actions: ACTIONS, calls: CALLS, apis: APIS, plan: PLAN, keepAs: `guard-${Math.random()}` });
}

describe('a sign-out wins over a call still on its way', () => {
  test('an action whose call lands after sign-out sets nothing and runs nothing after it', async () => {
    const slow = slowClient();
    const layer = layerWith(slow.client);
    await layer.visitor.check();
    expect(layer.visitor.status()).toBe('signed-in');
    const outcome = layer.run({ action: 'account.load', args: {} });
    await settle();
    await layer.visitor.signOut();
    slow.answer({ name: 'Old Visitor' });
    expect((await outcome).status).not.toBe('done');
    await settle();
    expect(stateAt(layer.state.get(), 'account.name')).toBe('');
  });

  test('a query answer that lands after sign-out is not kept', async () => {
    const slow = slowClient();
    const layer = layerWith(slow.client);
    await layer.visitor.check();
    const handle = layer.query('me.get');
    const stop = handle.subscribe(() => undefined);
    await settle();
    await layer.visitor.signOut();
    slow.answer({ name: 'Old Visitor' });
    await settle();
    expect(handle.get().value).toBeUndefined();
    stop();
  });

  test('nothing writes a visitor’s slice while no one is signed in', async () => {
    const slow = slowClient(false);
    const layer = layerWith(slow.client);
    await layer.visitor.check();
    expect(layer.visitor.status()).toBe('signed-out');
    layer.state.set(withStateAt(layer.state.get(), 'account', { name: 'Someone' }));
    expect(stateAt(layer.state.get(), 'account.name')).toBe('');
  });

  test('no visitor call is made, or kept, while no one is signed in', async () => {
    const slow = slowClient(false);
    const layer = layerWith(slow.client);
    await layer.visitor.check();
    const handle = layer.query('me.get');
    const stop = handle.subscribe(() => undefined);
    await settle();
    expect(slow.sent()).toBe(0);
    stop();
  });

  test('the gateway gives the subject, and a chosen sign-out forgets it', async () => {
    const slow = slowClient();
    const layer = layerWith(slow.client);
    await layer.visitor.check();
    expect(layer.visitor.subject()).toBe('0123456789abcdef0123456789abcdef');
    await layer.visitor.signOut();
    expect(layer.visitor.subject()).toBeUndefined();
  });
});
