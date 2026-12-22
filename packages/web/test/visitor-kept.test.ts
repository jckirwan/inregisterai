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
const ACTIONS: Record<string, Action> = { 'account.name-it': { purpose: 'Names it.', sets: { 'account.name': { $bind: 'args.name' } } } };
const PLAN: Plan = { owners: { account: { provides: ['account', 'account.name-it'], slices: ['account'], hasCode: false, wait: 5000 } }, names: { account: 'account', 'account.name-it': 'account' }, always: ['account'], pages: {} };

/** One load of the page. `seen` is every value the slice ever had in this load. */
function load(keep: 'browser' | 'tab', session: () => Promise<Answer>) {
  const slices = { account: { purpose: 'The visitor’s own choices.', shape: { type: 'object', properties: { name: { type: 'string' } } }, initial: { name: '' }, keep, visitor: true } as unknown as StateSlice };
  const layer = createContractLayer({ calls: CALLS, state: slices, actions: ACTIONS, apis: APIS, plan: PLAN, keepAs: 'kept-test', client: { call: async () => ({}), session } as never });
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

  test('a write before the check answers is refused, and the kept value wins', async () => {
    await firstLoad('browser');
    let answer: (given: Answer) => void = () => undefined;
    const page = load('browser', () => new Promise<Answer>(done => (answer = done)));
    const asking = page.layer.visitor.check();
    await page.layer.run({ action: 'account.name-it', args: { name: 'early' } });
    expect(page.name()).toBe('');
    expect(kept('browser')).toBe('{"name":"kept"}');
    answer(ANA);
    await asking;
    expect(page.name()).toBe('kept');
    expect(page.seen).not.toContain('early');
    page.layer.close();
  });
});
