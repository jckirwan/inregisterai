import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test';
import type { Action, Api, Call, StateSlice } from '@inregister/definition';
import type { Plan } from '@inregister/definition/plan';
import { createContractLayer } from '../src/contract/layer.ts';
import { stateAt } from '../src/contract/store.ts';

/**
 * A visitor's kept slices across a real reload (0060, 0075): a second layer over the same storage, as a page loaded again.
 * They are read back only once the gateway confirms the same subject.
 */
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
  for (const [index, name] of ['localStorage', 'sessionStorage'].entries()) {
    if (before[index] === undefined) Reflect.deleteProperty(globalThis, name);
    else Object.defineProperty(globalThis, name, before[index]);
  }
});
beforeEach(() => {
  local = new Storage();
  session = new Storage();
});

type Answer = { signedIn: boolean; subject?: string };
const ANA: Answer = { signedIn: true, subject: 'ana' };
const APIS: Record<string, Api> = { me: { purpose: 'Accounts.', base: { $setting: 'me.url' }, session: { source: 'visitor-session' } } };
const CALLS: Record<string, Call> = { 'me.get': { purpose: 'Me.', backend: { method: 'GET', path: '/me', api: 'me' }, returns: { type: 'object' } } };
const ACTIONS: Record<string, Action> = { 'account.name-it': { purpose: 'Names it.', sets: { 'account.name': { $bind: 'args.name' } } }, 'account.mark': { purpose: 'Marks it.', sets: { 'account.mark': 'pressed' } }, 'account.both': { purpose: 'Both.', sets: { 'account.mark': 'pressed', 'shop.seen': 'yes' } } };
const PLAN: Plan = { owners: { account: { provides: ['account', 'shop', 'account.name-it', 'account.mark', 'account.both'], slices: ['account', 'shop'], hasCode: false, wait: 5000 } }, names: { account: 'account', 'account.name-it': 'account', 'account.mark': 'account', 'account.both': 'account', shop: 'account' }, always: ['account'], pages: {} };

/** One load of the page. `seen` is every value the slice ever had in this load. */
function load(keep: 'browser' | 'tab', session: () => Promise<Answer>, lazy = false) {
  const slices = { account: { purpose: 'The visitor’s own choices.', shape: { type: 'object', properties: { name: { type: 'string' }, mark: { type: 'string' } } }, initial: { name: '' }, keep, visitor: true } as unknown as StateSlice, shop: { purpose: 'Public.', shape: { type: 'object', properties: { seen: { type: 'string' } } }, initial: { seen: '' } } as unknown as StateSlice };
  const layer = createContractLayer({ calls: CALLS, state: slices, actions: ACTIONS, apis: APIS, plan: lazy ? { ...PLAN, always: [] } : PLAN, sessionWait: 30, keepAs: 'kept-test', client: { call: async () => ({}), session } as never });
  const name = (): unknown => stateAt(layer.state.get(), 'account.name');
  const seen: unknown[] = [name()];
  layer.state.subscribe(() => seen.push(name()));
  return { layer, name, seen };
}

/** Signs in, keeps a name, and leaves the page. */
async function firstLoad(keep: 'browser' | 'tab'): Promise<void> {
  const { layer } = load(keep, async () => ANA);
  await layer.visitor.check();
  await layer.run({ action: 'account.name-it', args: { name: 'kept' } });
  layer.close();
}
const kept = (keep: 'browser' | 'tab'): string | null => (keep === 'browser' ? local : session).getItem('kept-test:account');

describe('a visitor’s kept slice after a reload', () => {
  for (const keep of ['browser', 'tab'] as const) {
    test(`keep: "${keep}" is shown once the same subject is confirmed`, async () => {
      await firstLoad(keep);
      const page = load(keep, async () => ANA);
      expect(page.name()).toBe('');
      await page.layer.visitor.check();
      expect(page.name()).toBe('kept');
      expect(kept(keep)).toBe('{"name":"kept"}');
      page.layer.close();
    });

    test(`keep: "${keep}" is never shown to another subject, not for one change of state`, async () => {
      await firstLoad(keep);
      const page = load(keep, async () => ({ signedIn: true, subject: 'ben' }));
      await page.layer.visitor.check();
      expect(page.seen).not.toContain('kept');
      expect(kept(keep)).toBeNull();
      page.layer.close();
    });

    test(`keep: "${keep}" is never shown when signed out`, async () => {
      await firstLoad(keep);
      const page = load(keep, async () => ({ signedIn: false }));
      await page.layer.visitor.check();
      expect(page.seen).not.toContain('kept');
      expect(kept(keep)).toBeNull();
      page.layer.close();
    });
  }

  test('a first ask with no answer, then a confirmation, shows it then', async () => {
    await firstLoad('browser');
    let answers = false;
    const page = load('browser', async () => {
      if (!answers) throw new Error('offline');
      return ANA;
    });
    await page.layer.visitor.check();
    expect(page.name()).toBe('');
    answers = true;
    await page.layer.visitor.check();
    expect(page.name()).toBe('kept');
    page.layer.close();
  });

  test('a kept value that no longer fits its shape gives the starting value', async () => {
    await firstLoad('browser');
    local.setItem('kept-test:account', '{"name":7}');
    const page = load('browser', async () => ANA);
    await page.layer.visitor.check();
    expect(page.name()).toBe('');
    page.layer.close();
  });

  test('a press before the check answers runs on the kept value once the visitor is confirmed', async () => {
    await firstLoad('browser');
    let answer: (given: Answer) => void = () => undefined;
    const answered = new Promise<Answer>(done => (answer = done));
    const page = load('browser', () => answered);
    const press = page.layer.run({ action: 'account.mark', args: {} });
    expect(page.name()).toBe('');
    expect(kept('browser')).toBe('{"name":"kept"}');
    answer(ANA);
    expect((await press).status).toBe('done');
    expect(page.layer.state.get()['account']).toEqual({ name: 'kept', mark: 'pressed' });
    page.layer.close();
  });

  for (const [what, answer] of [['is signed out', async () => ({ signedIn: false })], ['does not answer', () => new Promise<Answer>(() => undefined)]] as const) {
    test(`a press is refused with a reason when the gateway ${what}`, async () => {
      await firstLoad('browser');
      const page = load('browser', answer);
      const outcome = await page.layer.run({ action: 'account.mark', args: {} });
      expect(outcome.status).toBe('failed');
      expect(outcome.status === 'failed' ? outcome.error.message : '').toContain('No visitor is signed in');
      page.layer.close();
    });
  }
});

describe('each storage area says whose its own data is (two tabs: one localStorage, two sessionStorages)', () => {
  const BEN: Answer = { signedIn: true, subject: 'ben' };

  /** Ana keeps a name in one tab, which goes without hearing anything. Ben then signs in in another tab. */
  async function anaThenBen(keep: 'browser' | 'tab'): Promise<Storage> {
    const first = session;
    await firstLoad(keep);
    session = new Storage();
    const other = load(keep, async () => BEN);
    await other.layer.visitor.check();
    other.layer.close();
    return first;
  }

  for (const lazy of [false, true]) {
    test(`Ana's tab data is not read for Ben when her tab comes back, ${lazy ? 'for a slice that joins later' : 'for a slice already in the store'}`, async () => {
      session = await anaThenBen('tab');
      const page = load('tab', async () => BEN, lazy);
      await page.layer.visitor.check();
      if (lazy) await page.layer.run({ action: 'account.mark', args: {} });
      expect(page.seen).not.toContain('kept');
      expect(kept('tab') ?? '').not.toContain('kept');
      page.layer.close();
    });
  }

  test('a slice that joins later is not read, or written over, once the area is someone else’s', async () => {
    const page = load('browser', async () => ANA, true);
    await page.layer.visitor.check();
    local.setItem('kept-test:visitor-owner', 'ben');
    local.setItem('kept-test:account', '{"name":"bens"}');
    await page.layer.run({ action: 'account.mark', args: {} });
    expect(page.seen).not.toContain('bens');
    expect(kept('browser')).toBe('{"name":"bens"}');
    page.layer.close();
  });

  test('data kept under the old shared marker only is removed, not read', async () => {
    local.setItem('kept-test:visitor-subject', 'ana');
    local.setItem('kept-test:account', '{"name":"kept"}');
    const page = load('browser', async () => ANA);
    await page.layer.visitor.check();
    expect(page.seen).not.toContain('kept');
    expect(kept('browser')).toBeNull();
    expect(local.getItem('kept-test:visitor-subject')).toBeNull();
    page.layer.close();
  });
});

describe('a press held for sign-in, with a value worked out before it', () => {
  async function held(again?: () => Record<string, unknown> | undefined) {
    await firstLoad('browser');
    let answer: (given: Answer) => void = () => undefined;
    const answered = new Promise<Answer>(done => (answer = done));
    const page = load('browser', () => answered);
    const press = page.layer.run({ action: 'account.name-it', args: { name: `${String(page.name())}+c` }, ...(again === undefined ? {} : { again: () => again() }) });
    answer(ANA);
    return { page, outcome: await press };
  }

  test('a finished value is not written: the press fails with a reason', async () => {
    const { page, outcome } = await held();
    expect(outcome.status).toBe('failed');
    expect(outcome.status === 'failed' ? outcome.error.message : '').toContain('Try again');
    expect(kept('browser')).toBe('{"name":"kept"}');
    page.layer.close();
  });

  test('a value that can be worked out again is', async () => {
    const { page, outcome } = await held(() => ({ name: 'kept+c' }));
    expect(outcome.status).toBe('done');
    expect(page.name()).toBe('kept+c');
    page.layer.close();
  });

  test('one that can no longer be worked out fails', async () => {
    const { page, outcome } = await held(() => undefined);
    expect(outcome.status).toBe('failed');
    expect(page.name()).toBe('kept');
    page.layer.close();
  });

  test('signed out, an action that also sets a public field does nothing at all', async () => {
    const page = load('browser', async () => ({ signedIn: false }));
    const outcome = await page.layer.run({ action: 'account.both', args: {} });
    expect(outcome.status).toBe('failed');
    expect(page.layer.state.get()['shop']).toEqual({ seen: '' });
    page.layer.close();
  });
});
