import { describe, expect, test } from 'bun:test';
import { Glob } from 'bun';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dir, '..', '..', '..');

interface Card {
  readonly name: string;
  readonly level?: string;
  readonly aliases?: readonly string[];
}

const cards = (folder: string): Card[] =>
  [...new Glob(`${folder}/**/*.json`).scanSync(root)].map(file => JSON.parse(readFileSync(join(root, file), 'utf8')) as Card).filter(card => card.level !== undefined);

describe('a recipe\'s other names', () => {
  test('none is a name the product\'s own blocks already go by, so registering it warns of nothing (IR133)', () => {
    const taken = new Map(cards('definition').flatMap(card => [card.name, ...(card.aliases ?? [])].map(name => [name, card.name] as const)));
    const clashes = cards('recipes').flatMap(card => (card.aliases ?? []).filter(alias => (taken.get(alias) ?? card.name) !== card.name).map(alias => `${card.name}: ${alias}`));
    expect(clashes).toEqual([]);
  });
});
