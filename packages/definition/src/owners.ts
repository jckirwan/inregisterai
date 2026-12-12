import { expandItems, shortenItems } from './shorthand.ts';
import type { Action, Contract, Definition, Owner, OwnerFile, PageCard, StateSlice, Tiers } from './types.ts';

/** The owner the old central files are read as. */
export const LEGACY_OWNER = 'app';
/** What an owner's file may hold. Anything else is something only the registry may set. */
export const OWNER_FIELDS = ['purpose', 'slices', 'actions', 'code', 'wait'] as const;
/** The least and most, in milliseconds, an owner may be waited for. */
export const WAIT_RANGE = { min: 100, max: 15000 } as const;
/** The default wait for an owner to activate, in milliseconds. */
export const DEFAULT_WAIT = 5000;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Makes an owner from what its file says. The shorthand is turned into the long form. */
export function ownerFromFile(name: string, file: string, written: OwnerFile, problems: string[] = []): Owner {
  const slices = expandItems((isObject(written.slices) ? written.slices : {}) as Record<string, StateSlice>, file, problems);
  const actions = expandItems((isObject(written.actions) ? written.actions : {}) as Record<string, Action>, file, problems);
  const extra = Object.keys(written).filter(key => !(OWNER_FIELDS as readonly string[]).includes(key));
  return {
    name,
    file,
    purpose: typeof written.purpose === 'string' ? written.purpose : '',
    slices,
    actions,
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
export function mergeOwners(owners: Readonly<Record<string, Owner>>): Pick<Contract, 'state' | 'actions'> {
  const state: Record<string, StateSlice> = {};
  const actions: Record<string, Action> = {};
  for (const owner of Object.values(owners)) {
    for (const [name, slice] of Object.entries(owner.slices)) if (!(name in state)) state[name] = slice;
    for (const [name, action] of Object.entries(owner.actions)) if (!(name in actions)) actions[name] = action;
  }
  return { state, actions };
}

/** Which owner a name belongs to: the longest of `cart.items.count`, `cart.items`, `cart` that something provides. */
export function ownerOfName(names: Readonly<Record<string, string>>, name: string): string | undefined {
  const parts = name.split('.');
  for (let length = parts.length; length > 0; length -= 1) {
    const owner = names[parts.slice(0, length).join('.')];
    if (owner !== undefined) return owner;
  }
  return undefined;
}

/** The slice a state path starts in: the longest slice name that matches the front of the path. */
export function sliceOfPath(slices: Readonly<Record<string, unknown>>, path: string): { slice: string; rest: string[] } | undefined {
  const parts = path.split('.');
  for (let length = parts.length; length > 0; length -= 1) {
    const name = parts.slice(0, length).join('.');
    if (name in slices) return { slice: name, rest: parts.slice(length) };
  }
  return undefined;
}

export interface Plan {
  readonly owners: Readonly<Record<string, { provides: string[]; slices: string[]; hasCode: boolean; wait: number }>>;
  /** Every name provided, to its owner. When two owners give one name, the first keeps it (the check refuses this). */
  readonly names: Readonly<Record<string, string>>;
  readonly always: readonly string[];
  /** For each page, the owners its `activates` and `warms` names belong to. A name nobody provides is left out. */
  readonly pages: Readonly<Record<string, { activates: string[]; warms: string[] }>>;
}

/** What the registry knows before anything loads. The check, the generator, the service and the web runtime all use this one. */
export function planOf(definition: Pick<Definition, 'owners' | 'tiers' | 'entries'>): Plan {
  const owners: Record<string, { provides: string[]; slices: string[]; hasCode: boolean; wait: number }> = {};
  const names: Record<string, string> = {};
  for (const owner of Object.values(definition.owners)) {
    const slices = Object.keys(owner.slices);
    const provides = [...slices, ...Object.keys(owner.actions)];
    for (const name of provides) if (!(name in names)) names[name] = owner.name;
    owners[owner.name] = { provides, slices, hasCode: owner.code !== undefined && Object.keys(owner.code).length > 0, wait: typeof owner.wait === 'number' ? owner.wait : DEFAULT_WAIT };
  }
  // The old central files are one owner, always active, so a definition that has not moved works as it did.
  const always = [...new Set([...Object.values(definition.owners).filter(owner => owner.legacy === true).map(owner => owner.name), ...definition.tiers.always.filter(name => name in owners)])];
  const resolve = (list: readonly string[] | undefined): string[] => [...new Set((list ?? []).map(name => ownerOfName(names, name)).filter((owner): owner is string => owner !== undefined))];
  const pages: Record<string, { activates: string[]; warms: string[] }> = {};
  for (const card of Object.values(definition.entries)) {
    if (card.level !== 'page') continue;
    const page = card as PageCard;
    pages[page.name] = { activates: resolve(page.activates), warms: resolve(page.warms) };
  }
  return { owners, names, always, pages };
}
