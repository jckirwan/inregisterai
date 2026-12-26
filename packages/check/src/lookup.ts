import { isPage } from '@inregister/definition';
import type { Definition, Owner } from '@inregister/definition';
import { closestNames } from './suggest.ts';

/**
 * What the rules ask of a whole definition again and again, worked out once for it: who owns a name, which pages use a call, and
 * which names are closest to one that does not exist. A search inside a loop would grow with the square of a change.
 */
interface Lookups {
  readonly owners: Map<'slices' | 'actions', ReadonlyMap<string, Owner>>;
  readonly names: Map<object, { readonly names: readonly string[]; readonly weight: number }>;
  readonly closest: Map<object, Map<string, readonly string[]>>;
  pages?: ReadonlyMap<string, readonly string[]>;
  compared: number;
}

const lookupsIn = new WeakMap<Definition, Lookups>();

function lookups(definition: Definition): Lookups {
  let found = lookupsIn.get(definition);
  if (found === undefined) lookupsIn.set(definition, (found = { owners: new Map(), names: new Map(), closest: new Map(), compared: 0 }));
  return found;
}

/** The owner of a slice or an action: the first one that lists it. */
export function ownerOf(definition: Definition, kind: 'slices' | 'actions', name: string): Owner | undefined {
  const { owners } = lookups(definition);
  let found = owners.get(kind);
  if (found === undefined) {
    const first = new Map<string, Owner>();
    for (const owner of Object.values(definition.owners)) for (const item of Object.keys(owner[kind])) if (!first.has(item)) first.set(item, owner);
    owners.set(kind, (found = first));
  }
  return found.get(name);
}

/** The names of the pages that get data from a call. */
export function pagesUsing(definition: Definition, callName: string): readonly string[] {
  const found = lookups(definition);
  if (found.pages === undefined) {
    const pages = new Map<string, string[]>();
    for (const page of Object.values(definition.entries)) {
      if (!isPage(page)) continue;
      for (const call of new Set(Object.values(page.data ?? {}).map(item => item.call))) {
        const listed = pages.get(call);
        if (listed === undefined) pages.set(call, [page.name]);
        else listed.push(page.name);
      }
    }
    found.pages = pages;
  }
  return found.pages.get(callName) ?? [];
}

/** How much comparing one check does to find the closest names. Every real definition stays far below it. */
const MOST_COMPARED = 250_000;

/**
 * The names closest to one that does not exist, as `closestNames` gives them. Every rule asks here, so one limit holds for
 * a whole check. `among` is a list or a record, and its names are read once. A long name counts for more, as comparing
 * it costs more. Past the limit there is no suggestion: the problem is the same, with the general fix.
 */
export function closestIn(definition: Definition, wanted: string, among: object, most = 3): readonly string[] {
  const held = lookups(definition);
  if (held.compared > MOST_COMPARED) return [];
  let known = held.names.get(among);
  if (known === undefined) {
    const names = Array.isArray(among) ? (among as string[]) : Object.keys(among);
    held.names.set(among, (known = { names, weight: names.reduce((sum, name) => sum + 1 + Math.floor(name.length / 40), 0) }));
  }
  let answers = held.closest.get(among);
  if (answers === undefined) held.closest.set(among, (answers = new Map()));
  let answer = answers.get(wanted);
  if (answer === undefined) {
    held.compared += known.weight * (1 + Math.floor(Math.min(wanted.length, 200) / 40)) ** 2;
    answers.set(wanted, (answer = held.compared > MOST_COMPARED ? [] : closestNames(wanted, known.names, most)));
  }
  return answer;
}

/** Whether this check still looks for close names. */
export function canCompare(definition: Definition): boolean {
  return lookups(definition).compared <= MOST_COMPARED;
}
