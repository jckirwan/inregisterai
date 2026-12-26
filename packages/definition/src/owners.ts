import type { Constraint } from './constraints.ts';
import { ownerOfName } from './plan.ts';
import type { Plan } from './plan.ts';
import { expandItems, shortenItems } from './shorthand.ts';
import type { Action, Contract, Definition, Owner, OwnerFile, PageCard, StateSlice, Tiers } from './types.ts';

/** The owner the old central files are read as. */
export const LEGACY_OWNER = 'app';
/** What an owner's file may hold. Anything else is something only the registry may set. */
export const OWNER_FIELDS = ['purpose', 'slices', 'actions', 'constraints', 'code', 'wait'] as const;
/** The least and most, in milliseconds, an owner may be waited for. */
export const WAIT_RANGE = { min: 100, max: 15000 } as const;
/** The default budget: the most owners active right after entering a page. */
export const DEFAULT_BUDGET = 6;
/** The range a budget may be in. */
export const BUDGET_RANGE = { min: 1, max: 50 } as const;
/** The default wait for an owner to activate, in milliseconds. */
export const DEFAULT_WAIT = 5000;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Makes an owner from what its file says. The shorthand is turned into the long form. */
export function ownerFromFile(name: string, file: string, written: OwnerFile, problems: string[] = []): Owner {
  const slices = expandItems((isObject(written.slices) ? written.slices : {}) as Record<string, StateSlice>, file, problems);
  const actions = expandItems((isObject(written.actions) ? written.actions : {}) as Record<string, Action>, file, problems);
  if (written.constraints !== undefined && !isObject(written.constraints)) problems.push(`${file}: "constraints" must be a map of constraints by name`);
  const constraints = isObject(written.constraints) ? (written.constraints as Record<string, Constraint>) : {};
  const extra = Object.keys(written).filter(key => !(OWNER_FIELDS as readonly string[]).includes(key));
  return {
    name,
    file,
    purpose: typeof written.purpose === 'string' ? written.purpose : '',
    slices,
    actions,
    ...(Object.keys(constraints).length === 0 ? {} : { constraints }),
    ...(isObject(written.code) ? { code: written.code as Record<string, string> } : {}),
    ...(written.wait === undefined ? {} : { wait: written.wait }),
    extra,
  };
}

/** An owner as its file is written: the shorthand for shapes, and only the fields it has. */
export function ownerToFile(owner: Owner): OwnerFile {
  return {
    purpose: owner.purpose,
    ...(Object.keys(owner.slices).length === 0 ? {} : { slices: shortenItems(owner.slices as unknown as Record<string, never>) }),
    ...(Object.keys(owner.actions).length === 0 ? {} : { actions: shortenItems(owner.actions as unknown as Record<string, never>) }),
    ...(owner.constraints === undefined ? {} : { constraints: owner.constraints }),
    ...(owner.code === undefined ? {} : { code: owner.code }),
    ...(owner.wait === undefined ? {} : { wait: owner.wait }),
  };
}

/** Reads `state/tiers.json`'s content. Anything that does not fit is kept in `raw` for the check to name. */
export function tiersFrom(raw: unknown, present: boolean): Tiers {
  const kept = isObject(raw) ? raw : {};
  const always = Array.isArray(kept['always']) ? kept['always'].filter((item): item is string => typeof item === 'string') : [];
  return { present, raw: kept, always };
}

/** Every owner's slices and actions together, as `contract.state` and `contract.actions`. The first owner to give a name keeps it. */
export function mergeOwners(owners: Readonly<Record<string, Owner>>): Pick<Contract, 'state' | 'actions' | 'constraints'> {
  const state: Record<string, StateSlice> = {};
  const actions: Record<string, Action> = {};
  for (const owner of Object.values(owners)) {
    for (const [name, slice] of Object.entries(owner.slices)) if (!Object.hasOwn(state, name)) state[name] = slice;
    for (const [name, action] of Object.entries(owner.actions)) if (!Object.hasOwn(actions, name)) actions[name] = action;
  }
  const constraints: Record<string, Constraint> = {};
  for (const owner of Object.values(owners)) {
    for (const [name, constraint] of Object.entries(owner.constraints ?? {})) if (!Object.hasOwn(constraints, name)) constraints[name] = constraint;
  }
  return { state, actions, ...(Object.keys(constraints).length === 0 ? {} : { constraints }) };
}

/** What the registry knows before anything loads. The check, the generator, the service and the web runtime all use this one. */
export function planOf(definition: Pick<Definition, 'owners' | 'tiers' | 'entries'>): Plan {
  const owners: Record<string, { provides: string[]; slices: string[]; hasCode: boolean; wait: number }> = {};
  const names: Record<string, string> = {};
  for (const owner of Object.values(definition.owners)) {
    const slices = Object.keys(owner.slices);
    const provides = [...slices, ...Object.keys(owner.actions)];
    for (const name of provides) if (!Object.hasOwn(names, name)) names[name] = owner.name;
    owners[owner.name] = { provides, slices, hasCode: owner.code !== undefined && Object.keys(owner.code).length > 0, wait: typeof owner.wait === 'number' ? owner.wait : DEFAULT_WAIT };
  }
  // The old central files are one owner, always active, so a definition that has not moved works as it did.
  const always = [...new Set([...Object.values(definition.owners).filter(owner => owner.legacy === true).map(owner => owner.name), ...definition.tiers.always.filter(name => Object.hasOwn(owners, name))])];
  const resolve = (list: readonly string[] | undefined): string[] => [...new Set((list ?? []).map(name => ownerOfName(names, name)).filter((owner): owner is string => owner !== undefined))];
  const pages: Record<string, { activates: string[]; warms: string[]; address?: string[] }> = {};
  for (const card of Object.values(definition.entries)) {
    if (card.level !== 'page') continue;
    const page = card as PageCard;
    // A slice the page keeps in its address is there before the page is first drawn, so it activates with it.
    const address = Array.isArray(page.address) ? page.address.filter((name): name is string => typeof name === 'string') : [];
    pages[page.name] = { activates: resolve([...(page.activates ?? []), ...address]), warms: resolve(page.warms), ...(address.length === 0 ? {} : { address }) };
  }
  return { owners, names, always, pages };
}
