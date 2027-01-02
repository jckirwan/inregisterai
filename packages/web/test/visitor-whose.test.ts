/** What one visitor began, heard late or left behind, and whose it is when it lands (0075). */
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test';
import type { Action, Api, Call, StateSlice } from '@inregister/definition';
import type { Plan } from '@inregister/definition/plan';
import { createContractLayer } from '../src/contract/layer.ts';
import { stateAt } from '../src/contract/store.ts';

class Storage {
  readonly items = new Map<string, string>();
  getItem(key: string): string | null { return this.items.get(key) ?? null; }
  setItem(key: string, value: string): void { this.items.set(key, value); }
  removeItem(key: string): void { this.items.delete(key); }
}
let local = new Storage();
let current = new Storage();
let channels = true;
let delay = 0;
class Channel {
  static all = new Set<Channel>();
  onmessage: ((event: { data: unknown }) => void) | null = null;
  tab = current;
  constructor(readonly name: string) { Channel.all.add(this); }
  postMessage(data: unknown): void {
    for (const other of Channel.all) {
      if (other === this || other.name !== this.name) continue;
      setTimeout(() => {
        if (!Channel.all.has(other)) return;
        current = other.tab;
        other.onmessage?.({ data });
      }, delay);
    }
  }
  close(): void { Channel.all.delete(this); }
}
/** A document that can be looked away from and at again. */
const page = Object.assign(new EventTarget(), { visibilityState: 'visible' });
const NAMES = ['localStorage', 'sessionStorage', 'BroadcastChannel', 'document'] as const;
const kept = NAMES.map(name => Object.getOwnPropertyDescriptor(globalThis, name));
let withDocument = false;
beforeAll(() => {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => local });
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, get: () => current });
  Object.defineProperty(globalThis, 'BroadcastChannel', { configurable: true, get: () => (channels ? Channel : undefined) });
  Object.defineProperty(globalThis, 'document', { configurable: true, get: () => (withDocument ? page : undefined) });
});
afterAll(() => {
  for (const [index, name] of NAMES.entries()) {
    if (kept[index] === undefined) Reflect.deleteProperty(globalThis, name);
    else Object.defineProperty(globalThis, name, kept[index]);
  }
});
beforeEach(() => {
  for (const channel of [...Channel.all]) channel.close();
  local = new Storage();
  channels = true;
  withDocument = false;
  delay = 0;
});

const tick = async (): Promise<void> => {
  for (let index = 0; index < 6; index += 1) await new Promise(done => setTimeout(done, 0));
};
/** The shared one is kept for the page only, so nothing but the message itself says whose it is. */
const slice = (share = false): StateSlice => ({ purpose: 'The visitor’s own.', shape: { type: 'object', properties: { name: { type: 'string' } } }, initial: { name: '' }, keep: share ? 'page' : 'browser', visitor: true, ...(share ? { shareAcrossTabs: true } : {}) } as unknown as StateSlice);
const APIS: Record<string, Api> = { me: { purpose: 'Accounts.', base: { $setting: 'me.url' }, session: { source: 'visitor-session' } } };
const CALLS: Record<string, Call> = {
  'me.get': { purpose: 'Me.', backend: { method: 'GET', path: '/me', api: 'me' }, returns: { type: 'object' } },
  'me.save': { purpose: 'Saves.', backend: { method: 'POST', path: '/me', api: 'me' }, takes: { type: 'object', properties: { text: { type: 'string' } } }, returns: { type: 'object' } },
  'pub.slow': { purpose: 'Public.', backend: { method: 'POST', path: '/p' }, takes: { type: 'object', properties: { text: { type: 'string' } } }, returns: { type: 'object' } },
};
const text = { $bind: 'args.text' };
const ACTIONS: Record<string, Action> = {
  write: { purpose: 'Writes.', sets: { 'account.name': { $bind: 'args.name' } } },
  writeShared: { purpose: 'Writes.', sets: { 'shared.name': { $bind: 'args.name' } } },
  load: { purpose: 'Loads.', call: 'me.get', sets: { 'account.name': { $bind: 'result.name' } } },
  save: { purpose: 'Saves.', call: 'me.save' },
  slow: { purpose: 'Public.', call: 'pub.slow' },
  chain: { purpose: 'Two steps.', runs: [{ action: 'slow', with: { text } }, { action: 'save', with: { text } }] },
  cold: { purpose: 'Saves, once its owner is here.', call: 'me.save' },
};
const names: Record<string, string> = { ...Object.fromEntries(['account', 'shared', 'write', 'writeShared', 'load', 'save', 'chain', 'slow'].map(name => [name, 'own'])), cold: 'lazy' };
const PLAN: Plan = { owners: { own: { provides: Object.keys(names).filter(name => name !== 'cold'), slices: ['account', 'shared'], hasCode: false, wait: 5000 }, lazy: { provides: ['cold'], slices: [], hasCode: true, wait: 5000 } }, names, always: ['own'], pages: {} };

interface World { cookie: string; fault?: boolean; noName?: boolean }
function tab(world: World, options: { manual?: boolean; hangOut?: boolean } = {}) {
  const storage = new Storage();
  current = storage;
  const asks: Array<{ resolve: (answer: unknown) => void; reject: (error: Error) => void }> = [];
  const sent: Array<{ name: string; cookie: string; signal: AbortSignal | undefined }> = [];
  const gates: Record<string, (how?: string) => void> = {};
  const hold: Record<string, boolean> = {};
  const layer = createContractLayer({
    calls: CALLS, apis: APIS, actions: ACTIONS, plan: PLAN, keepAs: 't', sessionWait: 60, state: { account: slice(), shared: slice(true) },
    modules: { lazy: () => new Promise(done => (gates['lazy'] = () => done({}))) },
    client: {
      session: () =>
        world.noName ? Promise.resolve({ signedIn: true }) : options.manual ? new Promise((resolve, reject) => asks.push({ resolve, reject })) : world.fault ? Promise.reject(new Error('down')) : Promise.resolve(world.cookie === 'out' ? { signedIn: false } : { signedIn: true, subject: world.cookie }),
      signOut: () => new Promise<void>(done => ((gates['signOut'] = () => done()), options.hangOut ? undefined : done())),
      call: async (name: string, _input: unknown, init?: { signal?: AbortSignal }) => {
        sent.push({ name, cookie: world.cookie, signal: init?.signal });
        if (hold[name]) {
          const how = await new Promise<string | undefined>(done => (gates[name] = done));
          if (how === '401') throw Object.assign(new Error('401'), { status: 401 });
        }
        return { name: `${world.cookie}-answer` };
      },
    } as never,
  });
  return {
    layer, asks, sent, gates, hold,
    use: () => void (current = storage),
    who: (): string => (layer.visitor.status() === 'signed-in' ? (layer.visitor.subject() ?? 'noName') : layer.visitor.status()),
    name: (of = 'account'): unknown => stateAt(layer.state.get(), `${of}.name`),
  };
}
const A = { signedIn: true, subject: 'a' };

describe('what one visitor began is not carried on as another', () => {
  async function change(t: ReturnType<typeof tab>, world: World): Promise<void> {
    await t.layer.visitor.signOut();
    world.cookie = 'b';
    await t.layer.visitor.check();
  }

  test('a later step of a chain stops', async () => {
    const world: World = { cookie: 'a' };
    const t = tab(world);
    await tick();
    t.hold['pub.slow'] = true;
    const outcomes: string[] = [];
    t.layer.onOutcome(outcome => outcomes.push(`${outcome.action}:${outcome.status}`));
    void t.layer.run({ action: 'chain', args: { text: 'a’s words' } });
    await tick();
    await change(t, world);
    t.gates['pub.slow']?.();
    await tick();
    expect(t.sent.map(one => one.name)).toEqual(['pub.slow']);
    expect(outcomes).toContain('save:failed');
  });

  test('an action waiting for its owner is not sent', async () => {
    const world: World = { cookie: 'a' };
    const t = tab(world);
    await tick();
    const press = t.layer.run({ action: 'cold', args: { text: 'a’s words' } });
    await tick();
    await change(t, world);
    t.gates['lazy']?.();
    expect((await press).status).toBe('failed');
    expect(t.sent).toEqual([]);
  });

  test('a visitor’s call on its way is aborted when its visitor leaves', async () => {
    const t = tab({ cookie: 'a' });
    await tick();
    t.hold['me.get'] = true;
    void t.layer.run({ action: 'load', args: {} });
    await tick();
    expect(t.sent[0]?.signal?.aborted).toBe(false);
    await t.layer.visitor.signOut();
    expect(t.sent[0]?.signal?.aborted).toBe(true);
  });

  test('a late refusal of the first visitor’s call signs no one out', async () => {
    const world: World = { cookie: 'a' };
    const t = tab(world);
    const other = tab(world);
    await tick();
    t.use();
    t.hold['me.get'] = true;
    void t.layer.run({ action: 'load', args: {} });
    await tick();
    const late = t.gates['me.get'];
    await change(t, world);
    await tick();
    late?.('401');
    await tick();
    expect([t.who(), other.who()]).toEqual(['b', 'b']);
  });

  test('after the site’s own check() begins, a press waits for its answer', async () => {
    const t = tab({ cookie: 'a' }, { manual: true });
    await tick();
    t.asks[0]?.resolve(A);
    await tick();
    void t.layer.visitor.check();
    const press = t.layer.run({ action: 'save', args: { text: 'a’s words' } });
    await tick();
    expect(t.sent).toEqual([]);
    t.asks[1]?.resolve({ signedIn: true, subject: 'b' });
    expect((await press).status).toBe('failed');
    expect(t.sent).toEqual([]);
  });
});

describe('signing out', () => {
  test('a gateway that does not answer keeps nothing on screen, and signOut() rejects', async () => {
    const world: World = { cookie: 'a' };
    const t = tab(world, { hangOut: true });
    const other = tab(world);
    await tick();
    t.use();
    await t.layer.run({ action: 'write', args: { name: 'a-secret' } });
    const signing = t.layer.visitor.signOut().then(() => 'ended', () => 'not ended');
    await tick();
    expect([t.who(), t.name(), other.who()]).toEqual(['signed-out', '', 'signed-out']);
    expect(await signing).toBe('not ended');
    world.cookie = 'b';
    t.use();
    await t.layer.visitor.check();
    t.gates['signOut']?.();
    await tick();
    expect(t.who()).toBe('b');
  });

  test('with no subject, an ask made while signing out does not put the visitor back, and the others are told again', async () => {
    const world: World = { cookie: 'a' };
    const t = tab(world, { manual: true, hangOut: true });
    await tick();
    t.asks[0]?.resolve({ signedIn: true });
    await tick();
    const heard: unknown[] = [];
    const listener = new Channel('t:visitor');
    listener.onmessage = event => heard.push((event.data as { kind: string }).kind);
    const signing = t.layer.visitor.signOut();
    void t.layer.visitor.check();
    void t.layer.visitor.check();
    t.asks[1]?.resolve({ signedIn: true });
    await tick();
    expect(t.who()).toBe('signed-out');
    t.gates['signOut']?.();
    await signing;
    t.asks[2]?.resolve({ signedIn: true });
    await tick();
    expect(t.who()).toBe('signed-out');
    expect(heard).toEqual(['signed-out', 'signed-out']);
  });
});

describe('no one confirmed, and no one to name', () => {
  test('a public action pressed before the first answer is done when no one turns out to be signed in', async () => {
    const t = tab({ cookie: 'out' }, { manual: true });
    await tick();
    t.hold['pub.slow'] = true;
    const press = t.layer.run({ action: 'slow', args: { text: 'hi' } });
    await tick();
    t.asks[0]?.resolve({ signedIn: false });
    await tick();
    t.gates['pub.slow']?.();
    expect((await press).status).toBe('done');
  });

  test('a visitor’s shared slice with no subject is not sent to other tabs', async () => {
    const world: World = { cookie: 'a', noName: true };
    const one = tab(world);
    const two = tab(world);
    await tick();
    await new Promise(done => setTimeout(done, 30));
    delay = 20;
    two.use();
    await two.layer.visitor.check();
    const seen: unknown[] = [];
    two.layer.state.subscribe(() => seen.push(two.name('shared')));
    one.use();
    void one.layer.run({ action: 'writeShared', args: { name: 'private' } });
    await new Promise(done => setTimeout(done, 80));
    expect(seen).not.toContain('private');
  });
});

describe('who was leaving', () => {
  const heardBy = (heard: unknown[]): Channel => {
    const listener = new Channel('t:visitor');
    listener.onmessage = event => heard.push((event.data as { kind: string }).kind);
    return listener;
  };

  test('with no name for who leaves, a named sign-in heard meanwhile still leaves the others to be told again', async () => {
    const t = tab({ cookie: 'a' }, { manual: true, hangOut: true });
    await tick();
    t.asks[0]?.resolve({ signedIn: true });
    await tick();
    const heard: unknown[] = [];
    const listener = heardBy(heard);
    const signing = t.layer.visitor.signOut();
    listener.postMessage({ kind: 'signed-in', subject: 'b' });
    await tick();
    t.gates['signOut']?.();
    await signing;
    await tick();
    expect(heard).toEqual(['signed-out', 'signed-out']);
  });

  test('a sign-out tried again after a failure still knows who was leaving', async () => {
    const t = tab({ cookie: 'a' }, { hangOut: true });
    await tick();
    await t.layer.visitor.signOut().catch(() => undefined);
    const heard: unknown[] = [];
    const listener = heardBy(heard);
    const signing = t.layer.visitor.signOut();
    listener.postMessage({ kind: 'signed-in', subject: 'b' });
    await tick();
    t.gates['signOut']?.();
    await signing;
    await tick();
    expect(heard).toEqual(['signed-out']);
  });

  test('of two sign-outs under way, only the newer one tells the others again', async () => {
    const t = tab({ cookie: 'a' }, { hangOut: true });
    await tick();
    const heard: unknown[] = [];
    heardBy(heard);
    const first = t.layer.visitor.signOut().catch(() => undefined);
    const end = t.gates['signOut'];
    const second = t.layer.visitor.signOut();
    end?.();
    await first;
    t.gates['signOut']?.();
    await second;
    await tick();
    expect(heard).toEqual(['signed-out', 'signed-out', 'signed-out']);
  });
});

describe('asks and messages', () => {
  test('a routine ask that fails twice keeps the visitor: its retry is routine too', async () => {
    const world: World = { cookie: 'a' };
    const t = tab(world);
    await tick();
    await t.layer.run({ action: 'write', args: { name: 'a-work' } });
    world.fault = true;
    await t.layer.visitor.check({ routine: true });
    await new Promise(done => setTimeout(done, 2200));
    expect([t.who(), t.name()]).toEqual(['a', 'a-work']);
    t.layer.close();
  });

  test('a first answer does not clear a second suspicion', async () => {
    const t = tab({ cookie: 'a' }, { manual: true });
    await tick();
    t.asks[0]?.resolve(A);
    await tick();
    void t.layer.visitor.check();
    void t.layer.visitor.check();
    await tick();
    t.asks[1]?.resolve(A);
    await tick();
    t.asks[2]?.reject(new Error('down'));
    await tick();
    expect(t.who()).toBe('unknown');
  });

  test('“expired” heard while unknown drops the ask under way, asks again, and says nothing back', async () => {
    const t = tab({ cookie: 'a' }, { manual: true });
    await tick();
    const heard: unknown[] = [];
    const listener = new Channel('t:visitor');
    listener.onmessage = event => heard.push(event.data);
    listener.postMessage({ kind: 'expired' });
    await tick();
    t.asks[0]?.resolve(A);
    await tick();
    expect(t.who()).toBe('unknown');
    t.asks[1]?.resolve({ signedIn: false });
    await tick();
    expect(t.who()).toBe('signed-out');
    expect(heard).toEqual([]);
  });

  test('a shared visitor slice written as another visitor arrives does not reach their tab', async () => {
    const world: World = { cookie: 'a' };
    const one = tab(world);
    const two = tab(world);
    await tick();
    delay = 20;
    world.cookie = 'b';
    two.use();
    await two.layer.visitor.check();
    const seen: unknown[] = [];
    two.layer.state.subscribe(() => seen.push(two.name('shared')));
    one.use();
    await one.layer.run({ action: 'writeShared', args: { name: 'a-private' } });
    await new Promise(done => setTimeout(done, 80));
    expect(seen).not.toContain('a-private');
  });

  test('with no BroadcastChannel, a tab looked at again finds the visitor changed', async () => {
    channels = false;
    withDocument = true;
    const world: World = { cookie: 'a' };
    const t = tab(world);
    await tick();
    await t.layer.run({ action: 'write', args: { name: 'a-work' } });
    world.cookie = 'b';
    // A test file that ran before in this process may have left the server's document, whose `Event` the process's own target refuses.
    page.dispatchEvent(new MessageEvent('visibilitychange'));
    await tick();
    expect([t.who(), t.name()]).toEqual(['b', '']);
    t.layer.close();
  });
});
