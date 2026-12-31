/**
 * Which newer app state a running site takes (records 0124 and #382). Each owner of state is taken whole or not at all.
 * Calls, APIs and maps never change live, so an owner is only taken when this site already holds what it calls, and no code
 * comes over the socket, so an owner with code keeps what it was built with. What has to do with the visitor's state
 * changes only with a build (0060), so which slices are a visitor's is always what the site was built with. Nothing here
 * changes anything: the layer does.
 */
import type { Action, Call, Constraint, StateSlice } from '@inregister/definition';
import { knowsRule } from '@inregister/definition/constraints';
import type { Plan } from '@inregister/definition/plan';
import { ownValue, setOwn } from '../own.ts';
import { stableText } from './cache.ts';
import { callOf } from './days.ts';
import { VISITOR_SLICE } from './visitor.ts';
import { writesOf, writtenPaths } from './store.ts';

export interface Declared {
  readonly state: Readonly<Record<string, StateSlice>>;
  readonly actions: Readonly<Record<string, Action>>;
  /** What the `must` of a slice or an action names (0125). */
  readonly constraints?: Readonly<Record<string, Constraint>> | undefined;
}

export interface Held extends Declared {
  /** The calls the site was built with. */
  readonly calls: Readonly<Record<string, Call>>;
  /** The plan that says which owner each held slice and action belongs to. */
  readonly plan: Plan;
  readonly hasCode: (owner: string) => boolean;
  /** Is this call's answer the visitor's own? */
  readonly isVisitorCall: (call: string) => boolean;
}

export interface Taken extends Declared {
  readonly constraints: Readonly<Record<string, Constraint>>;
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

/** The constraints that the `must` of these slices and actions names, as they are declared here. One not declared is `undefined`. */
export function constraintsOf(declared: readonly (StateSlice | Action | undefined)[], constraints: Readonly<Record<string, Constraint>> | undefined): Record<string, Constraint | undefined> {
  const names = declared.flatMap(one => Object.values(one?.must ?? {}).flat());
  return Object.fromEntries(names.map(name => [name, ownValue(constraints ?? {}, name)]));
}

const constraintsFor = (declared: Declared, names: Names): Record<string, Constraint | undefined> =>
  constraintsOf([...names.slices.map(name => ownValue(declared.state, name)), ...names.actions.map(name => ownValue(declared.actions, name))], declared.constraints);

const declarations = (declared: Declared, names: Names): string =>
  stableText([constraintsFor(declared, names), Object.fromEntries(names.slices.map(name => [name, ownValue(declared.state, name)])), Object.fromEntries(names.actions.map(name => [name, ownValue(declared.actions, name)]))]);

/** The first call an owner's actions, or the constraints it names, use that this site lacks or holds another way. */
const strangeCall = (held: Held, next: Declared & { readonly calls: Readonly<Record<string, Call>> }, names: Names): string | undefined =>
  [
    ...names.actions.flatMap(name => {
      const action = ownValue(next.actions, name) as Action;
      return [...(action.call === undefined ? [] : [action.call]), ...(action.invalidates ?? [])];
    }),
    ...Object.values(constraintsFor(next, names)).flatMap(one => callOf(one) ?? []),
  ].find(call => !Object.hasOwn(held.calls, call) || stableText(held.calls[call]) !== stableText(ownValue(next.calls, call)));

/** Whether two dotted paths are the same, or one is inside the other. */
const reaches = (one: string, other: string): boolean => one === other || one.startsWith(`${other}.`) || other.startsWith(`${one}.`);

/** The state a value written in an action reads. Today an action reads none: it takes `args` and `result` only. */
const readFrom = (value: unknown): string[] => {
  const bound = typeof value === 'object' && value !== null ? (value as { $bind?: unknown }).$bind : undefined;
  return typeof bound === 'string' && bound.startsWith('state.') ? [bound.slice('state.'.length)] : [];
};

/**
 * What has to do with the visitor's state, from what is held and what is offered together, since a built action may run a
 * changed one. An action does when it writes into a visitor's slice, reads one, or makes a visitor's call and passes
 * anything on, and so does every action that runs it or is run by it, to any depth. The paths are the visitor's slices
 * and whatever those actions write.
 */
function visitorReach(both: readonly Declared[], isVisitorCall: (call: string) => boolean): { readonly actions: ReadonlySet<string>; readonly paths: readonly string[] } {
  // The product's own `visitor` slice is in neither contract, and no action may write it.
  const theirs = [VISITOR_SLICE, ...both.flatMap(declared => Object.entries(declared.state).flatMap(([name, slice]) => (slice.visitor === true ? [name] : [])))];
  const touches = (path: string): boolean => theirs.some(name => reaches(path, name));
  const all = both.flatMap(declared => Object.entries(declared.actions));
  const found = new Set<string>();
  for (const [name, action] of all) {
    const paths = writtenPaths(action);
    const passed = [...writesOf(action).map(([, value]) => value), ...(action.runs ?? []).flatMap(run => Object.values(run.with ?? {}))];
    const passesOn = paths.length > 0 || (action.runs ?? []).length > 0;
    if (paths.some(touches) || passed.flatMap(readFrom).some(touches) || (passesOn && action.call !== undefined && isVisitorCall(action.call))) found.add(name);
  }
  // Both ways along `runs`, until nothing more is found. A circle adds nothing the second time.
  const links = all.flatMap(([name, action]) => (action.runs ?? []).map(run => [name, run.action] as const));
  for (let again = true; again; ) {
    again = false;
    for (const [one, other] of links) {
      if (found.has(one) === found.has(other)) continue;
      found.add(one).add(other);
      again = true;
    }
  }
  const written = all.flatMap(([name, action]) => (found.has(name) ? writtenPaths(action) : []));
  return { actions: found, paths: [...theirs, ...written] };
}

const both = (one: readonly string[], other: readonly string[]): string[] => [...new Set([...one, ...other])];
const keeps = 'so until a build this site keeps what it was built with, and a new name answers absent';

export function takeContract(held: Held, next: Declared & { readonly calls: Readonly<Record<string, Call>> }, plan: Plan): Taken {
  const owners = both(Object.keys(held.plan.owners), Object.keys(plan.owners));
  const was = new Map(owners.map(owner => [owner, namesOf(held.plan, held, owner)]));
  const will = new Map(owners.map(owner => [owner, namesOf(plan, next, owner)]));
  const refused = new Map<string, string>();
  const unchanged = new Set<string>();
  const theirs = visitorReach([held, next], held.isVisitorCall);
  const ofVisitor = (names: Names): boolean => names.slices.some(slice => theirs.paths.some(path => reaches(path, slice))) || names.actions.some(action => theirs.actions.has(action));
  for (const owner of owners) {
    const before = was.get(owner) as Names;
    const after = will.get(owner) as Names;
    if (declarations(held, before) === declarations(next, after)) {
      unchanged.add(owner);
      continue;
    }
    if (ofVisitor(before) || ofVisitor(after)) {
      refused.set(owner, `The state owner "${owner}" changed and has to do with the visitor's state, which changes only with a build. Until then this site keeps what it was built with, and a new name answers absent.`);
      continue;
    }
    if (held.hasCode(owner) || ownValue(plan.owners, owner)?.hasCode === true) {
      // A layer made without "constraints" differs from the registry only in not holding them: say that, not that it changed.
      const ungiven = Object.entries(constraintsFor(held, before)).flatMap(([name, one]) => (one === undefined ? [name] : []));
      const theirs = Object.fromEntries(Object.entries(next.constraints ?? {}).filter(([name]) => !ungiven.includes(name)));
      const onlyUngiven = ungiven.length > 0 && declarations(held, before) === declarations({ ...next, constraints: theirs }, after);
      refused.set(
        owner,
        onlyUngiven
          ? `The state owner "${owner}" has code and names the constraint${ungiven.length > 1 ? 's' : ''} ${ungiven.map(name => `"${name}"`).join(', ')}, which this layer was not given. The registry's ${ungiven.length > 1 ? 'are' : 'is'} used from now on. Give createContractLayer "constraints: definition.contract.constraints".`
          : `The state owner "${owner}" changed and has code, so it needs a build. Until then this site keeps what it was built with, and a new name answers absent.`,
      );
      continue;
    }
    const call = strangeCall(held, next, after);
    if (call !== undefined) refused.set(owner, `The state owner "${owner}" changed and an action or a constraint of it names the call "${call}", which this site was built without or holds another way, ${keeps}.`);
    // A rule this site's code does not have could not be held, so what names it is not taken.
    const rule = Object.values(constraintsFor(next, after)).find(one => one !== undefined && !knowsRule(one.rule))?.rule;
    if (call === undefined && rule !== undefined) refused.set(owner, `The state owner "${owner}" changed and a constraint of it uses the rule "${rule}", which this site was built without, ${keeps}.`);
  }
  // One this site was never given holds nothing back: there is no other way for it to be.
  const constraintsKept = (): Record<string, Constraint> =>
    Object.fromEntries([...refused.keys()].flatMap(owner => Object.entries(constraintsFor(held, was.get(owner) as Names)).flatMap(([name, one]) => (one === undefined ? [] : [[name, one] as const]))));
  // A name an owner keeps cannot also go to another: that one then keeps what it has too.
  for (let again = true; again; ) {
    again = false;
    const claimed = new Set([...refused.keys()].flatMap(owner => [...(was.get(owner)?.slices ?? []), ...(was.get(owner)?.actions ?? [])]));
    const asBuilt = constraintsKept();
    for (const owner of owners) {
      if (refused.has(owner) || unchanged.has(owner)) continue;
      const name = [...(will.get(owner)?.slices ?? []), ...(will.get(owner)?.actions ?? [])].find(one => claimed.has(one));
      // Nor can one constraint be two things at once.
      const constraint = Object.entries(constraintsFor(next, will.get(owner) as Names)).find(([one, as]) => Object.hasOwn(asBuilt, one) && stableText(asBuilt[one]) !== stableText(as))?.[0];
      if (name === undefined && constraint === undefined) continue;
      refused.set(owner, name === undefined ? `The state owner "${owner}" names the constraint "${constraint}", which an owner this site keeps as built holds another way, ${keeps}.` : `The state owner "${owner}" takes "${name}" from an owner this site keeps as built, ${keeps}.`);
      again = true;
    }
    // Actions run one step deep (IR627). Each contract holds to that alone, and a mix of the two may not.
    const from = (action: string): { readonly owner: string | undefined; readonly action: Action | undefined } => {
      const owner = owners.find(one => ((refused.has(one) ? was : will).get(one)?.actions ?? []).includes(action));
      return { owner, action: ownValue(owner === undefined || refused.has(owner) ? held.actions : next.actions, action) };
    };
    for (const owner of owners) {
      for (const name of (refused.has(owner) ? was : will).get(owner)?.actions ?? []) {
        for (const run of from(name).action?.runs ?? []) {
          const other = from(run.action);
          if ((other.action?.runs ?? []).length === 0) continue;
          const taken = [other.owner, owner].find(one => one !== undefined && !refused.has(one) && !unchanged.has(one));
          if (taken === undefined) continue;
          refused.set(taken, `The state owner "${taken}" changed, and with an owner this site keeps as built its actions would run each other more than one step deep, ${keeps}.`);
          again = true;
        }
      }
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
      for (const name of [...mine.slices, ...mine.actions]) setOwn(names, name, owner);
      if (held.plan.always.includes(owner) && !always.includes(owner)) always.push(owner);
    } else if (after !== undefined) planned.push([owner, after]);
  }
  const kept = constraintsKept();
  const named = Object.keys(constraintsOf([...state, ...actions].map(([, one]) => one), undefined));
  const constraints = named.flatMap((name): [string, Constraint][] => {
    const one = Object.hasOwn(kept, name) ? kept[name] : (ownValue(next.constraints ?? {}, name) ?? ownValue(held.constraints ?? {}, name));
    return one === undefined || !knowsRule(one.rule) ? [] : [[name, one]];
  });
  return { state: Object.fromEntries(state), actions: Object.fromEntries(actions), constraints: Object.fromEntries(constraints), plan: { ...plan, owners: Object.fromEntries(planned), names, always }, refused };
}
