import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RESERVED } from '../src/shorthand.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');

describe('the names a placed block keeps for itself', () => {
  test('no card has a setting, a word or a slot with one, which no use could write', () => {
    const taken = new Set<string>(RESERVED);
    const found: string[] = [];
    let cards = 0;
    for (const pattern of ['definition/atoms/*.json', 'definition/compositions/*.json', 'recipes/*/blocks/*.json']) {
      for (const file of new Bun.Glob(pattern).scanSync(ROOT)) {
        cards += 1;
        const card = JSON.parse(readFileSync(join(ROOT, file), 'utf8')) as { props?: object; text?: object; slots?: readonly string[] };
        const settings = [...Object.keys(card.props ?? {}), ...Object.keys(card.text ?? {})].map(name => name.replace(/\?$/, ''));
        // `children` as a slot is what the reserved key fills.
        const slots = (card.slots ?? []).filter(slot => slot !== 'children');
        for (const name of [...settings, ...slots]) if (taken.has(name) || name.startsWith('on ')) found.push(`${file}: ${name}`);
      }
    }
    expect(cards).toBeGreaterThan(50);
    expect(found).toEqual([]);
  });
});
