/**
 * Every atom has a set of looks that ships as a recipe, or a line in docs/variants.md that says why it has none (0063). The
 * gap map points at that list, so a new atom, a new set or a lost one must not leave it untrue.
 */
import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { variantKeys, withVariantSettings } from '@inregister/definition';
import type { VariantCard } from '@inregister/definition';
import { ROOT, SAMPLE, WHOLE_CHECK_LIMIT, checkWith } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const recipes = join(ROOT, 'recipes');
const sets: VariantCard[] = readdirSync(recipes)
  .map(name => join(recipes, name, 'blocks'))
  .filter(folder => existsSync(folder))
  .flatMap(folder => readdirSync(folder).filter(file => file.endsWith('.json')).map(file => ({ ...(JSON.parse(readFileSync(join(folder, file), 'utf8')) as VariantCard), file: join(folder, file) })))
  .filter(card => card.kind === 'variants');

const atoms = readdirSync(join(ROOT, 'definition/atoms')).map(file => file.replace(/\.json$/, '')).sort();
const guide = readFileSync(join(ROOT, 'docs/variants.md'), 'utf8');

/** The rows of the table under a heading of the guide: the atom, and what is said of it. */
function rows(heading: string): Map<string, string> {
  const part = guide.split(`\n## ${heading}\n`)[1]?.split('\n## ')[0];
  if (part === undefined) throw new Error(`docs/variants.md has no "${heading}"`);
  return new Map([...part.matchAll(/^\| `([a-z-]+)` \| (.+) \|$/gm)].map(match => [match[1] ?? '', match[2] ?? '']));
}

describe('variants: every atom has looks, or a reason for none', () => {
  const withLooks = rows('The sets that ship');
  const without = rows('Atoms with no set, and why');

  test('every atom is in one list, and in one only', () => {
    expect([...withLooks.keys(), ...without.keys()].sort()).toEqual(atoms);
  });

  test('the first list is the sets that ship, look for look', () => {
    const shipped = new Map<string, string[]>();
    for (const set of sets.filter(one => atoms.includes(one.block))) shipped.set(set.block, [...(shipped.get(set.block) ?? []), ...variantKeys(set)]);
    const written = [...withLooks].map(([atom, looks]) => [atom, [...looks.matchAll(/`([^`]+)`/g)].map(match => match[1] ?? '').sort()]);
    expect(written).toEqual([...shipped].sort(([a], [b]) => (a < b ? -1 : 1)).map(([atom, looks]) => [atom, looks.sort()]));
  });

  test('every set that ships passes the check, all of them registered together', () => {
    const problems = checkWith(definition => {
      definition.variants = Object.fromEntries(sets.map(set => [set.name, structuredClone(set)])) as never;
      withVariantSettings(definition.entries as never, definition.variants as never);
    });
    expect(problems).toEqual([]);
  });

  test('every set says as, and every set and look says what it is for', () => {
    for (const set of sets) {
      expect({ set: set.name, as: typeof set.as }).toEqual({ set: set.name, as: 'string' });
      for (const [look, body] of Object.entries(set.variants)) expect({ look: `${set.name}: ${look}`, says: (body.purpose ?? '') !== '', sets: Object.keys(body.settings).length > 0 }).toEqual({ look: `${set.name}: ${look}`, says: true, sets: true });
    }
  });

  test('no two looks of a set are alike', () => {
    for (const set of sets) {
      const looks = Object.values(set.variants).map(body => JSON.stringify(Object.entries(body.settings).sort(([a], [b]) => (a < b ? -1 : 1))));
      expect({ set: set.name, different: new Set(looks).size }).toEqual({ set: set.name, different: looks.length });
    }
  });

  test('a look never sets two things its atom says fight each other', () => {
    const fights = sets.flatMap(set =>
      Object.entries(set.variants).flatMap(([look, body]) =>
        (SAMPLE.entries[set.block]?.together ?? []).flatMap(rule => {
          const refused: unknown = (rule as { refuses?: unknown }).refuses;
          return typeof rule.if === 'string' && typeof refused === 'string' && Object.hasOwn(body.settings, rule.if) && Object.hasOwn(body.settings, refused) ? [`${set.name}: ${look} sets ${rule.if} and ${refused}`] : [];
        }),
      ),
    );
    expect(fights).toEqual([]);
  });
});
