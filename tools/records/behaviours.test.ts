/**
 * Holds the list of behaviours in record 0165 to what the product has: every behaviour has a row, every row has one outcome, and
 * every behaviour, atom and recipe a row names is there.
 */
import { describe, expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dir, '..', '..');
const record = readFileSync(join(root, 'docs', 'decisions', '0165-the-whole-list-of-behaviours.md'), 'utf8');

interface Row {
  readonly number: number;
  readonly outcome: string;
  readonly where: string;
}

const rows: Row[] = record.split('\n').flatMap(line => {
  const [, number, , outcome, where] = line.split('|').map(cell => cell.trim());
  return number !== undefined && /^\d+$/.test(number) ? [{ number: Number(number), outcome: outcome ?? '', where: where ?? '' }] : [];
});

/** The names a text gives after a word, as in "atom `button`". */
const named = (text: string, kind: string): string[] => [...text.matchAll(new RegExp(`${kind} \`([a-z-]+)\``, 'gi'))].map(found => found[1] as string);

describe('the list of behaviours (0165)', () => {
  test('has its rows each once and in order', () => {
    expect(rows.length).toBeGreaterThanOrEqual(88);
    expect(rows.map(row => row.number)).toEqual(Array.from({ length: rows.length }, (_, index) => index + 1));
  });

  test('gives every row one of four outcomes, and counts them right', () => {
    for (const outcome of ['Built before', 'Built here', 'Done elsewhere', 'Left out']) {
      const said = new RegExp(`\\*\\*${outcome}\\*\\* \\((\\d+)\\)`).exec(record)?.[1];
      expect({ outcome, count: rows.filter(row => row.outcome === outcome).length }).toEqual({ outcome, count: Number(said) });
    }
    expect(rows.filter(row => !['Built before', 'Built here', 'Done elsewhere', 'Left out'].includes(row.outcome))).toEqual([]);
    expect(rows.filter(row => row.where === '')).toEqual([]);
  });

  test('names every behaviour the product has, and none it has not', () => {
    const cards = readdirSync(join(root, 'definition', 'behaviours')).map(file => file.replace('.json', '')).sort();
    expect([...new Set(named(record, 'behaviour'))].sort()).toEqual(cards);
  });

  test('names only atoms and recipes that are there', () => {
    expect(named(record, 'atom').filter(name => !existsSync(join(root, 'definition', 'atoms', `${name}.json`)))).toEqual([]);
    expect(named(record, 'recipe').filter(name => !existsSync(join(root, 'recipes', name, 'recipe.json')))).toEqual([]);
  });

  test('every behaviour built here is used by the recipe its row names', () => {
    const built = rows.filter(row => row.outcome === 'Built here');
    const unused = built.flatMap(row => {
      const cards = named(row.where, 'recipe').flatMap(name => {
        const folder = join(root, 'recipes', name, 'blocks');
        return readdirSync(folder).map(file => readFileSync(join(folder, file), 'utf8'));
      });
      const names = named(row.where, 'behaviour');
      return names.length > 0 && names.every(name => cards.some(card => card.includes(`"${name}"`))) ? [] : [row.number];
    });
    expect(unused).toEqual([]);
  });
});
