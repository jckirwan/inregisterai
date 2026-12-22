import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import type { Action, Api, Call, StateSlice } from '@inregister/definition';
import type { Plan } from '@inregister/definition/plan';
import { createContractLayer } from '../src/contract/layer.ts';
import { stateAt } from '../src/contract/store.ts';

/**
 * Every way the visitor can change under a tab (0075), as a table: status before, by what was asked, by what answered.
 * Two tabs share `localStorage`, each with its own `sessionStorage`, over a channel the test delivers by hand.
 */
class Storage {
  readonly items = new Map<string, string>();
  getItem(key: string): string | null { return this.items.get(key) ?? null; }
  setItem(key: string, value: string): void { this.items.set(key, value); }
  removeItem(key: string): void { this.items.delete(key); }
}
let local = new Storage();
let current = new Storage();
let posted = 0;
let muted = false;
class Channel {
  static all = new Set<Channel>();
  onmessage: ((event: { data: unknown }) => void) | null = null;
  tab = current;
  constructor(readonly name: string) { Channel.all.add(this); }
  postMessage(data: unknown): void {
    if (muted || !this.name.endsWith(':visitor')) return;
    posted += 1;
    // A runaway pair of tabs stops here, and the test sees the count.
    if (posted > 40) return;
    for (const other of Channel.all) if (other !== this && other.name === this.name) other.deliver(data);
  }
  deliver(data: unknown): void {
    setTimeout(() => {
      if (!Channel.all.has(this)) return;
      current = this.tab;
      this.onmessage?.({ data });
    }, 0);
  }
  close(): void { Channel.all.delete(this); }
}
const NAMES = ['localStorage', 'sessionStorage', 'BroadcastChannel'] as const;
const before_ = NAMES.map(name => Object.getOwnPropertyDescriptor(globalThis, name));
beforeAll(() => {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => local });
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, get: () => current });
  Object.defineProperty(globalThis, 'BroadcastChannel', { configurable: true, get: () => Channel });
});
afterAll(() => {
  for (const [index, name] of NAMES.entries()) {
    if (before_[index] === undefined) Reflect.deleteProperty(globalThis, name);
    else Object.defineProperty(globalThis, name, before_[index]);
  }
});

type Who = 'a' | 'b' | 'noName' | 'out';
type Answer = { signedIn: boolean; subject?: string };
const answerFor = (who: Who): Answer => (who === 'out' ? { signedIn: false } : { signedIn: true, ...(who === 'noName' ? {} : { subject: who }) });

const APIS: Record<string, Api> = { me: { purpose: 'Accounts.', base: { $setting: 'me.url' }, session: { source: 'visitor-session' } } };
const CALLS: Record<string, Call> = { 'me.get': { purpose: 'Me.', backend: { method: 'GET', path: '/me', api: 'me' }, returns: { type: 'object' } } };
const slice = (keep: 'browser' | 'tab'): StateSlice => ({ purpose: 'The visitor’s own.', shape: { type: 'object', properties: { name: { type: 'string' } } }, initial: { name: '' }, keep, visitor: true } as unknown as StateSlice);
const ACTIONS: Record<string, Action> = {
  write: { purpose: 'Writes.', sets: { 'account.name': { $bind: 'args.name' }, 'draft.name': { $bind: 'args.name' } } },
  load: { purpose: 'Loads.', call: 'me.get', sets: { 'account.name': { $bind: 'result.name' } } },
};
const PLAN: Plan = { owners: { own: { provides: ['account', 'draft', 'write', 'load'], slices: ['account', 'draft'], hasCode: false, wait: 5000 } }, names: { account: 'own', draft: 'own', write: 'own', load: 'own' }, always: ['own'], pages: {} };
const WAIT = 60;
const tick = async (): Promise<void> => {
  for (let index = 0; index < 4; index += 1) await new Promise(done => setTimeout(done, 0));
};

/** What the cookie stands for now, and every rule broken on the way. */
interface World { cookie: Who; broken: string[] }

function tab(world: World, auto: boolean) {
  const storage = new Storage();
  current = storage;
  const asks: Array<{ resolve: (answer: Answer) => void; reject: (error: Error) => void }> = [];
  const late: Array<() => void> = [];
  const hold = { calls: false, refuse: false };
  const layer = createContractLayer({
    calls: CALLS, apis: APIS, actions: ACTIONS, plan: PLAN, keepAs: 'table', sessionWait: WAIT, state: { account: slice('browser'), draft: slice('tab') },
    client: {
      session: () => (auto ? Promise.resolve(answerFor(world.cookie)) : new Promise<Answer>((resolve, reject) => asks.push({ resolve, reject }))),
      call: async () => {
        if (layer.visitor.status() !== 'signed-in') world.broken.push(`a visitor call was sent while ${layer.visitor.status()}`);
        if (hold.refuse) throw Object.assign(new Error('refused'), { status: 401 });
        const answer = { name: `${world.cookie}-answer` };
        if (hold.calls) await new Promise<void>(done => late.push(done));
        return answer;
      },
    } as never,
  });
  const name = (of: 'account' | 'draft'): string => String(stateAt(layer.state.get(), `${of}.name`) ?? '');
  const answers = layer.query('me.get');
  let stop: (() => void) | undefined;
  return {
    storage, layer, asks, late, hold, name,
    status: () => layer.visitor.status(),
    who: () => (layer.visitor.status() === 'signed-in' ? (layer.visitor.subject() ?? 'noName') : layer.visitor.status()),
    cached: () => JSON.stringify(answers.get().value ?? null),
    listen: () => (stop = answers.subscribe(() => undefined)),
    use: () => void (current = storage),
    close: () => {
      stop?.();
      layer.close();
    },
  };
}

const BEFORE = ['unknown', 'signed-out', 'a', 'expired'] as const;
const ASKS = ['first', 'routine', 'site', 'site, then routine', 'message a', 'message b', 'message no name', 'message b, then routine'] as const;
const ANSWERS = ['a', 'b', 'noName', 'out', '401', 'fault', 'timeout', 'late after a newer ask', 'late after an end'] as const;
type Cell = readonly [(typeof BEFORE)[number], (typeof ASKS)[number], (typeof ANSWERS)[number]];

async function run([before, ask, answer]: Cell): Promise<string[]> {
  local = new Storage();
  Channel.all = new Set();
  posted = 0;
  muted = false;
  const world: World = { cookie: 'a', broken: [] };
  const rule = (holds: boolean, what: string): void => void (holds || world.broken.push(what));

  // The tab under test, brought to the status before.
  const one = tab(world, false);
  one.listen();
  await tick();
  if (before === 'signed-out') one.asks[0]?.resolve(answerFor('out'));
  if (before === 'a' || before === 'expired') {
    one.asks[0]?.resolve(answerFor('a'));
    await tick();
    await one.layer.run({ action: 'write', args: { name: 'a-kept' } });
    one.layer.invalidate(['me.get']);
    await tick();
    if (before === 'expired') {
      one.hold.refuse = true;
      await one.layer.run({ action: 'load', args: {} });
      one.hold.refuse = false;
    } else {
      // A call for the visitor is on its way.
      one.hold.calls = true;
      void one.layer.run({ action: 'load', args: {} });
      await tick();
      one.hold.calls = false;
    }
  }
  await tick();

  // The other tab. It is the sender for a message, and otherwise sits signed in as the first visitor.
  const message = ask.startsWith('message') ? (ask.startsWith('message a') ? 'a' : ask.startsWith('message b') ? 'b' : 'noName') : undefined;
  muted = true;
  world.cookie = message ?? 'a';
  const two = tab(world, true);
  await tick();
  if (message === 'b') await two.layer.run({ action: 'write', args: { name: 'b-kept' } });
  muted = false;
  posted = 0;

  // The ask.
  const faulty = answer === 'fault' || answer === 'timeout';
  const truth: Who = answer === 'a' || answer === 'b' || answer === 'noName' ? answer : answer === 'out' || answer === '401' ? 'out' : answer === 'late after an end' ? 'out' : 'b';
  world.cookie = truth;
  one.use();
  const first = one.asks.length;
  const sawBefore = one.asks.length;
  if (ask === 'routine') void one.layer.visitor.check({ routine: true });
  else if (ask === 'site' || ask === 'site, then routine') void one.layer.visitor.check();
  else if (message !== undefined) {
    for (const channel of Channel.all) if (channel.tab === one.storage && channel.name === 'table:visitor') channel.deliver({ kind: 'signed-in', ...(message === 'noName' ? {} : { subject: message }) });
  }
  await tick();
  one.use();
  if (ask.endsWith(', then routine')) void one.layer.visitor.check({ routine: true });
  // A first load uses the ask already waiting. A message that changes nothing makes none.
  const made = ask === 'first' || one.asks.length > sawBefore;
  const mine = ask === 'first' ? one.asks[0] : one.asks.at(-1);
  if (made && mine !== undefined) {
    if (answer === 'late after a newer ask') {
      void one.layer.visitor.check();
      await tick();
      one.use();
      one.asks.at(-1)?.resolve(answerFor('b'));
      await tick();
      one.use();
      mine.resolve(answerFor('a'));
    } else if (answer === 'late after an end') {
      await one.layer.visitor.signOut();
      one.use();
      mine.resolve(answerFor('a'));
    } else if (answer === '401') mine.reject(Object.assign(new Error('401'), { status: 401 }));
    else if (answer === 'fault') mine.reject(new Error('offline'));
    else if (answer === 'timeout') await Bun.sleep(WAIT + 30);
    else mine.resolve(answerFor(answer));
  }
  await tick();
  // What was on its way arrives.
  one.use();
  for (const done of one.late) done();
  await tick();

  // The rules.
  const changedNothing = !made;
  const suspected = ask !== 'first' && ask !== 'routine';
  const now = one.who();
  if (changedNothing) rule(now === 'a', `a message for the same visitor changed the tab to ${now}`);
  else if (faulty) {
    if (before === 'a' && !suspected) rule(now === 'a', `a routine fault did not keep the visitor: ${now}`);
    if (before === 'a' && suspected) rule(now !== 'a', 'the first visitor is still shown with a sign-in suspected and no answer');
    if (before !== 'a') rule(one.status() !== 'signed-in', `no answer signed the tab in: ${now}`);
  } else if (truth === 'out') rule(one.status() !== 'signed-in', `nobody is confirmed and the tab shows ${now}`);
  else rule(now === truth, `${truth} is confirmed and the tab shows ${now}`);

  const confirmed = one.who();
  if (confirmed !== 'a') {
    rule(![one.name('account'), one.name('draft')].some(value => value.startsWith('a-')), `the first visitor is in the store while ${confirmed}`);
    rule(!one.cached().includes('a-answer'), `the first visitor is in the cache while ${confirmed}`);
  }
  for (const [where, storage] of [['localStorage', local], ['the tab', one.storage], ['the other tab', two.storage]] as const) {
    const owner = storage.getItem('table:visitor-owner');
    if (owner === 'b') rule(![storage.getItem('table:account'), storage.getItem('table:draft')].some(value => value?.includes('a-')), `${where} is owned by b and holds a's data`);
  }
  if (message === 'b' && confirmed === 'b') rule(one.name('account') === 'b-kept', `b's kept data was not read back: "${one.name('account')}"`);
  // Where the tab learned something, the other tab does not show anyone else.
  if (made && !faulty) {
    const other = two.who();
    if (one.status() !== 'signed-in') rule(two.status() !== 'signed-in', `the other tab still shows ${other} while nobody is confirmed`);
    else rule(two.status() !== 'signed-in' || other === confirmed, `the other tab shows ${other} and this one ${confirmed}`);
  }
  rule(posted < 8, `the tabs sent ${posted} messages`);
  one.close();
  two.close();
  return world.broken;
}

const cells: Cell[] = BEFORE.flatMap(before => ASKS.filter(ask => ask !== 'first' || before === 'unknown').flatMap(ask => ANSWERS.map((answer): Cell => [before, ask, answer])));

describe(`the visitor, as a table of ${cells.length} cells`, () => {
  test('every rule holds in every cell', async () => {
    const failed: string[] = [];
    for (const cell of cells) {
      const broken = await run(cell);
      if (broken.length > 0) failed.push(`${cell.join(' | ')}: ${[...new Set(broken)].join('; ')}`);
    }
    console.log(`${failed.length} of ${cells.length} cells failed`);
    expect(failed).toEqual([]);
  }, 120_000);
});
