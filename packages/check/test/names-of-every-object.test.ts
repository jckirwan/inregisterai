/**
 * A name every object has, such as `constructor`, is read as a name nobody gave. Each name in these cards is swapped for it
 * in turn, and the check must say the same as it says for a name that is plainly not there: never pass it, never throw.
 */
import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { check } from '../src/index.ts';
import { SAMPLE, WHOLE_CHECK_LIMIT, codes } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT * 3);

type Holder = Record<string, unknown>;
interface Spot {
  readonly path: readonly string[];
  /** The name is the key itself, and not a value written under it. */
  readonly key: boolean;
}

/** The sample with only what the cards below use, so one check is quick. */
function small(): Mutable<Definition> {
  const copy = structuredClone(SAMPLE) as Mutable<Definition>;
  const keep = ['tabs'];
  for (const [name, card] of Object.entries(copy.entries)) if (card.kind !== 'coded' && !keep.includes(name)) delete copy.entries[name];
  copy.words = { en: copy.words['en'] ?? {} };
  copy.manifest.languages = ['en'];
  copy.brands = { a: copy.brands['a'] ?? {} };
  copy.manifest.brands = ['a'];
  return copy;
}

/** Every name written in a card, one for each kind of place it is written in. */
function spots(value: unknown, seen: Set<string>, path: readonly string[] = []): Spot[] {
  const once = (spot: Spot): Spot[] => {
    const kind = `${spot.key} ${spot.path.filter(part => !/^\d+$/.test(part)).slice(-2).join('.')}`;
    if (seen.has(kind) || /purpose|description|aliases/.test(kind)) return [];
    seen.add(kind);
    return [spot];
  };
  if (typeof value === 'string') return once({ path, key: false });
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, inner]) => [...(Array.isArray(value) ? [] : once({ path: [...path, key], key: true })), ...spots(inner, seen, [...path, key])]);
}

function swapped(card: Holder, spot: Spot, name: string): Holder {
  const copy = structuredClone(card);
  const last = spot.path[spot.path.length - 1] as string;
  let holder = copy;
  for (const part of spot.path.slice(0, -1)) holder = holder[part] as Holder;
  if (!spot.key) holder[last] = String(holder[last]).replace(/[^.]*$/, name);
  else {
    const entries = Object.entries(holder);
    for (const [key] of entries) delete holder[key];
    for (const [key, value] of entries) holder[key === last ? name : key] = value;
  }
  return copy;
}

describe('a name every object has is a name nobody gave', () => {
  const definition = small();
  const seen = new Set<string>();
  const places: [string, Holder, string][] = [
    ['a composition', definition.entries as Holder, 'tabs'],
    ['the actions', definition.contract as unknown as Holder, 'actions'],
  ];
  for (const [what, holder, name] of places) {
    test(what, () => {
      const card = holder[name] as Holder;
      const found = spots(card, seen);
      expect(found.length).toBeGreaterThan(5);
      try {
        for (const spot of found) {
          const said = (odd: string): string[] => {
            holder[name] = swapped(card, spot, odd);
            // Taking a needed key away can stop the check itself. It must then stop the same way for both names.
            try {
              // Such a name cannot be a file's, which is said of it alone (IR190).
              return codes(check(definition as Definition)).filter(code => code !== 'IR190').sort();
            } catch (problem) {
              return [String(problem)];
            }
          };
          expect({ spot, said: said('constructor') }).toEqual({ spot, said: said('nosuchname') });
        }
      } finally {
        holder[name] = card;
      }
    });
  }
});
