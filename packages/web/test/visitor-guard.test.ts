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

describe('a second sign-in over a signed-in page (security review 2)', () => {
  test('with no subject, a check that says signed in is never taken for the same visitor: what was theirs goes', async () => {
    const client = { call: async () => ({ name: 'fresh' }), session: async () => ({ signedIn: true }), signOut: async () => undefined };
    const layer = layerWith(client);
    await layer.visitor.check();
    layer.state.set(withStateAt(layer.state.get(), 'account', { name: 'Ada' }));
    expect(stateAt(layer.state.get(), 'account.name')).toBe('Ada');
    // Someone else signs in through the site's own sign-in, without signing Ada out, and the page checks again.
    await layer.visitor.check();
    expect(stateAt(layer.state.get(), 'account.name')).toBe('');
    expect(layer.visitor.status()).toBe('signed-in');
    layer.close();
  });
});

describe('kept visitor slices belong to the visitor who kept them (security review 1)', () => {
  const memory = (): Storage => {
    const items = new Map<string, string>();
    return {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
      clear: () => items.clear(),
      key: () => null,
      get length() {
        return items.size;
      },
    } as Storage;
  };
  const KEPT: Record<string, StateSlice> = { account: { ...(SLICES['account'] as StateSlice), keep: 'browser' } };
  // The account owner activates when a page needs it, after the sign-in check, as on a real site.
  const LATER: Plan = { ...PLAN, always: [] };
  const layerAs = (subject: string, keepAs: string) =>
    createContractLayer({ client: { call: async () => ({ name: 'fresh' }), session: async () => ({ signedIn: true, subject }), signOut: async () => undefined } as never, state: KEPT, actions: ACTIONS, calls: CALLS, apis: APIS, plan: LATER, keepAs });
  const visit = async (subject: string, keepAs: string) => {
    const layer = layerAs(subject, keepAs);
    await layer.visitor.check();
    await layer.need('account', 'a page');
    return layer;
  };

  test('another visitor signing in on the same browser never sees what the last one kept', async () => {
    const globals = globalThis as { localStorage?: unknown; sessionStorage?: unknown };
    const before = { local: globals.localStorage, session: globals.sessionStorage };
    const local = memory();
    globals.localStorage = local;
    globals.sessionStorage = memory();
    try {
      const keepAs = `kept-${Math.random()}`;
      // Visitor A signed in and kept something, then closed the tab without signing out.
      const first = await visit('a'.repeat(32), keepAs);
      first.state.set(withStateAt(first.state.get(), 'account', { name: 'Ada' }));
      expect(local.getItem(`${keepAs}:account`)).toBe('{"name":"Ada"}');
      first.close();
      // The same visitor comes back: their work is there.
      const again = await visit('a'.repeat(32), keepAs);
      expect(stateAt(again.state.get(), 'account.name')).toBe('Ada');
      again.close();
      // Visitor B signs in on the same browser: nothing of A's is read, and A's kept copy is gone.
      const second = await visit('b'.repeat(32), keepAs);
      expect(stateAt(second.state.get(), 'account.name')).toBe('');
      expect(local.getItem(`${keepAs}:account`) ?? '').not.toContain('Ada');
      second.close();
      // A visitor whose subject the gateway does not give is treated as someone new.
      local.setItem(`${keepAs}:account`, '{"name":"Ada"}');
      const unnamed = await visit('', keepAs);
      expect(stateAt(unnamed.state.get(), 'account.name')).toBe('');
      unnamed.close();
    } finally {
      globals.localStorage = before.local;
      globals.sessionStorage = before.session;
    }
  });
});
