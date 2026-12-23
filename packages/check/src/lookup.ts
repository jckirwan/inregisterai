import { isPage } from '@inregister/definition';
import type { Definition, Owner } from '@inregister/definition';
import { closestNames } from './suggest.ts';

/**
 * What the rules ask of a whole definition again and again, worked out once for it: who owns a name, which pages use a call, and
 * which names are closest to one that does not exist. A search inside a loop would grow with the square of a change.
 */
interface Lookups {
  readonly owners: Map<'slices' | 'actions', ReadonlyMap<string, Owner>>;
  readonly names: Map<object, readonly string[]>;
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

/** How many names one check compares to find the closest. Every real definition stays far below it. */
const MOST_COMPARED = 250_000;

/**
 * The names closest to one that does not exist, as `closestNames` gives them. `among` is a list or a record that belongs to the
 * definition, so its names are read once. Past MOST_COMPARED there is no suggestion: the problem is the same, with the general fix.
 */
export function closestIn(definition: Definition, wanted: string, among: object, most = 3): readonly string[] {
  const held = lookups(definition);
  let names = held.names.get(among);
  if (names === undefined) held.names.set(among, (names = Array.isArray(among) ? (among as string[]) : Object.keys(among)));
  let answers = held.closest.get(among);
  if (answers === undefined) held.closest.set(among, (answers = new Map()));
  let answer = answers.get(wanted);
  if (answer === undefined) {
    held.compared += names.length;
    answers.set(wanted, (answer = held.compared > MOST_COMPARED ? [] : closestNames(wanted, names, most)));
  }
  return answer;
}
