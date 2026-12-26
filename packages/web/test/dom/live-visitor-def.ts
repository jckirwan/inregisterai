/** A site with a kept visitor slice and a kept public one, and newer app states that have to do with the visitor. */
import type { Action, Api, Call, Constraint, StateSlice } from '@inregister/definition';
import type { Plan } from '@inregister/definition/plan';
import type { WebContract } from '../../src/definition.ts';

const shape = { type: 'object', properties: { name: { type: 'string' } } };
const slice = (more: Record<string, unknown> = {}): StateSlice => ({ purpose: 'x', shape, initial: { name: '' }, keep: 'browser', ...more }) as unknown as StateSlice;
const writes = (path: string): Action => ({ purpose: 'x', sets: { [path]: { $bind: 'args.name' } } }) as unknown as Action;

const APIS: Record<string, Api> = { me: { purpose: 'Accounts.', base: { $setting: 'me.url' }, session: { source: 'visitor-session' } } };
const CALLS: Record<string, Call> = { 'me.get': { purpose: 'Me.', backend: { method: 'GET', path: '/me', api: 'me' }, returns: { type: 'object' } } };

interface Owner {
  readonly slices: Record<string, StateSlice>;
  readonly actions: Record<string, Action>;
}

function app(owners: Record<string, Owner>, constraints: Record<string, Constraint> = {}): { contract: WebContract; plan: Plan; apis: Record<string, Api> } {
  const planned = Object.entries(owners).map(([name, owner]) => [name, { provides: [...Object.keys(owner.slices), ...Object.keys(owner.actions)], slices: Object.keys(owner.slices), hasCode: false, wait: 500 }] as const);
  return {
    contract: { state: Object.fromEntries(Object.values(owners).flatMap(owner => Object.entries(owner.slices))), actions: Object.fromEntries(Object.values(owners).flatMap(owner => Object.entries(owner.actions))), calls: CALLS, constraints },
    plan: { owners: Object.fromEntries(planned) as unknown as Plan['owners'], names: Object.fromEntries(planned.flatMap(([name, owner]) => owner.provides.map(one => [one, name]))), always: Object.keys(owners), pages: {} },
    apis: APIS,
  };
}

const account: Owner = { slices: { account: slice({ visitor: true }) }, actions: { 'account.save': writes('account.name') } };
const note: Owner = { slices: { note: slice() }, actions: { 'note.save': writes('note.name') } };
export const built = () => app({ account, note });

/** Each newer app state, by name. */
export const LIVE: Record<string, () => ReturnType<typeof app>> = {
  'a visitor slice the build does not have': () => app({ account, note, wish: { slices: { wish: slice({ visitor: true }) }, actions: { 'wish.save': writes('wish.name') } } }),
  'a plain slice marked as the visitor’s': () => app({ account, note: { ...note, slices: { note: slice({ visitor: true }) } } }),
  'a visitor slice made a field of a plain slice with a rule': () =>
    app({ account: { slices: {}, actions: {} }, note: { ...note, slices: { ...note.slices, holder: slice({ shape: { type: 'object', properties: { name: { type: 'string' } } }, must: { name: ['holder.filled'] } }) } } }, { 'holder.filled': { rule: 'required' } as unknown as Constraint }),
};
