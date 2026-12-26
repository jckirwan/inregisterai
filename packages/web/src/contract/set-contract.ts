/**
 * Which newer app state a running site takes (records 0124 and #382). Each owner of state is taken whole or not at all.
 * Calls, APIs and maps never change live, so an owner is only taken when this site already holds what it calls, and no code
 * comes over the socket, so an owner with code keeps what it was built with. Nothing here changes anything: the layer does.
 */
import type { Action, Call, StateSlice } from '@inregister/definition';
import type { Plan } from '@inregister/definition/plan';
import { ownValue } from '../own.ts';
import { stableText } from './cache.ts';

export interface Declared {
  readonly state: Readonly<Record<string, StateSlice>>;
  readonly actions: Readonly<Record<string, Action>>;
}

export interface Held extends Declared {
  /** The calls the site was built with. */
  readonly calls: Readonly<Record<string, Call>>;
  /** The plan that says which owner each held slice and action belongs to. */
  readonly plan: Plan;
  readonly hasCode: (owner: string) => boolean;
}

export interface Taken extends Declared {
  readonly plan: Plan;
  /** Each owner kept as it was, with what to say about it. */
  readonly refused: ReadonlyMap<string, string>;
}

interface Names {
  readonly slices: readonly string[];
  readonly actions: readonly string[];
}

const namesOf = (plan: Plan, declared: Declared, owner: string): Names => {
  const entry = ownValue(plan.owners, owner);
  return {
    slices: (entry?.slices ?? []).filter(name => Object.hasOwn(declared.state, name)),
    actions: (entry?.provides ?? []).filter(name => Object.hasOwn(declared.actions, name)),
  };
};

const declarations = (declared: Declared, names: Names): string =>
  stableText([Object.fromEntries(names.slices.map(name => [name, ownValue(declared.state, name)])), Object.fromEntries(names.actions.map(name => [name, ownValue(declared.actions, name)]))]);

/** The first call an owner's actions name that this site lacks, or holds another way. */
const strangeCall = (held: Held, next: Declared & { readonly calls: Readonly<Record<string, Call>> }, actions: readonly string[]): string | undefined =>
  actions
    .flatMap(name => {
      const action = ownValue(next.actions, name) as Action;
      return [...(action.call === undefined ? [] : [action.call]), ...(action.invalidates ?? [])];
    })
    .find(call => !Object.hasOwn(held.calls, call) || stableText(held.calls[call]) !== stableText(ownValue(next.calls, call)));

const both = (one: readonly string[], other: readonly string[]): string[] => [...new Set([...one, ...other])];
const keeps = 'so until a build this site keeps what it was built with, and a new name answers absent';

export function takeContract(held: Held, next: Declared & { readonly calls: Readonly<Record<string, Call>> }, plan: Plan): Taken {
  const owners = both(Object.keys(held.plan.owners), Object.keys(plan.owners));
  const was = new Map(owners.map(owner => [owner, namesOf(held.plan, held, owner)]));
  const will = new Map(owners.map(owner => [owner, namesOf(plan, next, owner)]));
  const refused = new Map<string, string>();
  const unchanged = new Set<string>();
  for (const owner of owners) {
    const before = was.get(owner) as Names;
    const after = will.get(owner) as Names;
    if (declarations(held, before) === declarations(next, after)) {
      unchanged.add(owner);
      continue;
    }
    if (held.hasCode(owner) || ownValue(plan.owners, owner)?.hasCode === true) {
      refused.set(owner, `The state owner "${owner}" changed and has code, so it needs a build, ${keeps}.`);
      continue;
    }
    const call = strangeCall(held, next, after.actions);
    if (call !== undefined) refused.set(owner, `The state owner "${owner}" changed and an action of it names the call "${call}", which this site was built without or holds another way, ${keeps}.`);
  }
  // A name an owner keeps cannot also go to another: that one then keeps what it has too.
  for (let again = true; again; ) {
    again = false;
    const claimed = new Set([...refused.keys()].flatMap(owner => [...(was.get(owner)?.slices ?? []), ...(was.get(owner)?.actions ?? [])]));
    for (const owner of owners) {
      if (refused.has(owner) || unchanged.has(owner)) continue;
      const name = [...(will.get(owner)?.slices ?? []), ...(will.get(owner)?.actions ?? [])].find(one => claimed.has(one));
      if (name === undefined) continue;
      refused.set(owner, `The state owner "${owner}" takes "${name}" from an owner this site keeps as built, ${keeps}.`);
      again = true;
    }
  }

  // What no owner claims stays as it is.
  const owned = new Set([...was.values()].flatMap(names => [...names.slices, ...names.actions]));
  const state: [string, StateSlice][] = Object.entries(held.state).filter(([name]) => !owned.has(name));
  const actions: [string, Action][] = Object.entries(held.actions).filter(([name]) => !owned.has(name));
  const planned: [string, Plan['owners'][string]][] = [];
  const names: Record<string, string> = { ...plan.names };
  const always = [...plan.always];
  for (const owner of owners) {
    const kept = refused.has(owner);
    const from = kept ? held : next;
    const mine = (kept ? was : will).get(owner) as Names;
    state.push(...mine.slices.map(name => [name, ownValue(from.state, name) as StateSlice] as [string, StateSlice]));
    actions.push(...mine.actions.map(name => [name, ownValue(from.actions, name) as Action] as [string, Action]));
    const before = ownValue(held.plan.owners, owner);
    const after = ownValue(plan.owners, owner);
    if (kept && before !== undefined) {
      // Its own names stay its own; what the registry adds to it is named, and absent.
      planned.push([owner, { ...before, provides: both(before.provides, after?.provides ?? []), slices: both(before.slices, after?.slices ?? []) }]);
      for (const name of [...mine.slices, ...mine.actions]) names[name] = owner;
      if (held.plan.always.includes(owner) && !always.includes(owner)) always.push(owner);
    } else if (after !== undefined) planned.push([owner, after]);
  }
  return { state: Object.fromEntries(state), actions: Object.fromEntries(actions), plan: { ...plan, owners: Object.fromEntries(planned), names, always }, refused };
}
