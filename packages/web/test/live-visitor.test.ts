/**
 * Newer app state and the visitor (records 0060, 0124): every live change that has to do with the visitor's state, by
 * every way a visitor goes, by when the app state arrives at the next load. What was the visitor's is in no state and no
 * storage once they are gone.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import type { Action, Api, Call, StateSlice } from '@inregister/definition';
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

const APIS: Record<string, Api> = { me: { purpose: 'Accounts.', base: { $setting: 'me.url' }, session: { source: 'visitor-session' } } };
const CALLS: Record<string, Call> = { 'me.get': { purpose: 'Me.', backend: { method: 'GET', path: '/me', api: 'me' }, returns: { type: 'object' } } };

const slice = (more: Partial<StateSlice> = {}): StateSlice => ({ purpose: 'x', shape: { type: 'object', properties: { name: { type: 'string' } } }, initial: { name: '' }, keep: 'browser', ...more }) as unknown as StateSlice;
const mine = (more: Partial<StateSlice> = {}): StateSlice => slice({ visitor: true, ...more });
const writes = (path: string): Action => ({ purpose: 'x', sets: { [path]: { $bind: 'args.name' } } }) as unknown as Action;
const PING = { purpose: 'x', call: 'me.get' } as unknown as Action;

type Owners = Record<string, { slices?: Record<string, StateSlice>; actions?: Record<string, Action> }>;
const BUILT: Owners = {
  account: { slices: { account: mine() }, actions: { 'account.save': writes('account.name'), 'account.ping': PING } },
  note: { slices: { note: slice() }, actions: { 'note.save': writes('note.name') } },
};

function app(owners: Owners): { contract: WebContract; plan: Plan } {
  const planned = Object.entries(owners).map(([name, owner]) => [name, { provides: [...Object.keys(owner.slices ?? {}), ...Object.keys(owner.actions ?? {})], slices: Object.keys(owner.slices ?? {}), hasCode: false, wait: 500 }] as const);
  const all = <T,>(part: 'slices' | 'actions'): Record<string, T> => Object.fromEntries(Object.values(owners).flatMap(owner => Object.entries(owner[part] ?? {}))) as Record<string, T>;
  return {
    contract: { state: all<StateSlice>('slices'), actions: all<Action>('actions'), calls: CALLS },
    plan: { owners: Object.fromEntries(planned) as unknown as Plan['owners'], names: Object.fromEntries(planned.flatMap(([name, owner]) => owner.provides.map(one => [one, name]))), always: Object.keys(owners), pages: {} },
  };
}

const { account, note } = BUILT as Required<Owners>;
const from = (path: string): { $bind: string } => ({ $bind: path });
const action = (more: Record<string, unknown>): Action => ({ purpose: 'x', ...more }) as unknown as Action;
/** The note owner with more actions, beside its built ones. */
const noting = (actions: Record<string, Action>): Owners => ({ account: account!, note: { ...note, actions: { ...note!.actions, ...actions } } });
const ASKS = (next: string): Action => action({ call: 'me.get', runs: [{ action: next, with: { name: from('result.name') } }] });
const PASSES = (next: string): Action => action({ runs: [{ action: next, with: { name: from('args.name') } }] });
/** Each live change that has to do with the visitor's state, and the names it would add that must stay absent. */
const CHANGES: readonly (readonly [string, Owners, readonly string[]])[] = [
  ['a visitor slice the build does not have', { ...BUILT, wish: { slices: { wish: mine() }, actions: { 'wish.save': writes('wish.name') } } }, ['wish.name']],
  ['a plain slice marked as the visitor’s', { account: account!, note: { ...note, slices: { note: mine() } } }, []],
  ['the visitor mark taken off', { account: { ...account, slices: { account: slice() } }, note: note! }, []],
  ['a visitor slice kept another way', { account: { ...account, slices: { account: mine({ keep: 'tab' }) } }, note: note! }, []],
  ['a visitor slice now shared across tabs', { account: { ...account, slices: { account: mine({ shareAcrossTabs: true }) } }, note: note! }, []],
  ['a visitor slice with another starting value', { account: { ...account, slices: { account: mine({ initial: { name: 'start' } as never }) } }, note: note! }, []],
  ['a visitor slice given another shape', { account: { ...account, slices: { account: mine({ shape: { type: 'object', properties: { name: { type: 'string' }, more: { type: 'string' } } } as never }) } }, note: note! }, []],
  ['an action of another owner that writes into it', { account: account!, note: { ...note, actions: { ...note!.actions, 'note.take': writes('account.name') } } }, ['note.take']],
  ['a visitor’s call that sets public state', { account: account!, note: { ...note, actions: { ...note!.actions, 'note.mine': { purpose: 'x', call: 'me.get', sets: { 'note.name': { $bind: 'result.name' } } } as unknown as Action } } }, ['note.mine']],
  ['a visitor’s call whose answer is only passed to another action', noting({ 'note.ask': ASKS('note.save') }), ['note.ask']],
  ['the answer passed on through two actions', noting({ 'note.ask': ASKS('note.on'), 'note.on': PASSES('note.save') }), ['note.ask', 'note.on']],
  ['the answer passed round a circle', noting({ 'note.ask': ASKS('note.on'), 'note.on': PASSES('note.back'), 'note.back': PASSES('note.on') }), ['note.ask', 'note.on', 'note.back']],
  ['an action that runs one that writes into a visitor’s slice', noting({ 'note.over': PASSES('account.save') }), ['note.over']],
  ['an action that reads a visitor’s slice in what it passes on', noting({ 'note.peek': action({ runs: [{ action: 'note.save', with: { name: from('state.account.name') } }] }) }), ['note.peek']],
  ['an action that reads a visitor’s slice in what it sets', noting({ 'note.copy': action({ sets: { 'note.name': from('state.account.name') } }) }), ['note.copy']],
  ['a slice named inside it', { account: account!, note: { ...note, slices: { ...note!.slices, 'account.extra': slice() } } }, ['account.extra']],
  ['the visitor slice renamed', { account: { slices: { profile: mine() }, actions: { 'account.save': writes('profile.name'), 'account.ping': PING } }, note: note! }, ['profile.name']],
  ['the visitor slice moved to another owner', { account: { actions: account!.actions! }, note: { ...note, slices: { ...note!.slices, ...account!.slices } } }, []],
  ['the visitor’s owner removed', { note: note! }, []],
];

type Answer = { signedIn: boolean; subject?: string };
const ANA: Answer = { signedIn: true, subject: 'ana' };
const BEN: Answer = { signedIn: true, subject: 'ben' };
const OUT: Answer = { signedIn: false };

/** One load of the page. `seen` is every value the state ever had in this load. */
function load(answer: () => Promise<Answer>) {
  const built = app(BUILT);
  const layer = createContractLayer({
    ...built.contract,
    plan: built.plan,
    apis: APIS,
    keepAs: 'probe',
    sessionWait: 100,
    client: {
      call: async () => {
        throw Object.assign(new Error('refused'), { status: 401 });
      },
      session: answer,
      signOut: async () => undefined,
    } as never,
  });
  open.push(layer);
  const seen: string[] = [JSON.stringify(layer.state.get())];
  layer.state.subscribe(state => seen.push(JSON.stringify(state)));
  return { layer, seen };
}
const stored = (): string => [...local.items, ...session.items].map(([key, value]) => `${key}=${value}`).join('\n');

const LEAVES: readonly (readonly [string, (layer: ContractLayer) => Promise<Answer>])[] = [
  ['signs out', async layer => (await layer.visitor.signOut(), OUT)],
  ['is followed by another', async () => BEN],
  ['is refused with a 401', async layer => (await layer.run({ action: 'account.ping', args: {} }), OUT)],
  ['has gone by the next load', async () => BEN],
];

describe('the visitor and newer app state', () => {
  for (const [change, owners, absent] of CHANGES) {
    describe(change, () => {
      test('the owner is kept as built, and one line says so', async () => {
        const { layer } = load(async () => ANA);
        await layer.visitor.check();
        const next = app(owners);
        layer.setContract(next.contract, next.plan);
        layer.setContract(next.contract, next.plan);
        for (const name of absent) expect([name, layer.ask(name).status !== 'ready' || layer.ask(name)]).toEqual([name, true]);
        expect((await layer.run({ action: 'account.save', args: { name: 'mine' } })).status).toBe('done');
        expect(layer.visitor.writes(['account.name'])).toBe(true);
        expect(layer.visitor.writes(['note.name'])).toBe(false);
        expect(local.getItem('probe:account')).toBe('{"name":"mine"}');
        const said = warned.mock.calls.map(call => String(call[0])).filter(line => line.includes('visitor'));
        expect(said.length).toBeGreaterThan(0);
        expect(new Set(said).size).toBe(said.length);
      });

      for (const [leaving, leave] of LEAVES) {
        for (const arrives of ['before the session answers', 'after it', 'not at all'] as const) {
          test(`the visitor ${leaving}, and at the next load the app state arrives ${arrives}`, async () => {
            let who: Answer = ANA;
            const first = load(async () => who);
            await first.layer.visitor.check();
            const next = app(owners);
            first.layer.setContract(next.contract, next.plan);
            await first.layer.run({ action: 'account.save', args: { name: 'mine' } });
            expect(stored()).toContain('mine');
            if (leaving !== 'has gone by the next load') {
              who = await leave(first.layer);
              if (who === BEN) await first.layer.visitor.check();
              expect(JSON.stringify(first.layer.state.get())).not.toContain('mine');
            } else who = BEN;
            first.layer.close();

            let answered: () => void = () => undefined;
            const wait = new Promise<void>(done => (answered = done));
            const second = load(async () => (await wait, who));
            const asking = second.layer.visitor.check();
            if (arrives === 'before the session answers') second.layer.setContract(next.contract, next.plan);
            answered();
            await asking;
            if (arrives === 'after it') second.layer.setContract(next.contract, next.plan);
            expect(second.seen.join()).not.toContain('mine');
            expect(stored()).not.toContain('mine');
          });
        }
      }
    });
  }
});
