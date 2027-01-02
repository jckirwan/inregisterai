import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { Tokens } from '@inregister/definition';
import { brandStylesheet } from '../src/web.ts';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));

/** The rules for an open button, with these settings in each brand named. */
const rules = (given: Readonly<Record<string, Tokens>>): string[] =>
  brandStylesheet({ ...SAMPLE, brands: Object.fromEntries(Object.entries(SAMPLE.brands).map(([id, tokens]) => [id, { ...tokens, ...given[id] }])) })
    .split('\n')
    .filter(line => line.includes('.ir-frame-button') && line.includes('[aria-expanded="true"]'));
const every = (tokens: Tokens) => Object.fromEntries(Object.keys(SAMPLE.brands).map(id => [id, tokens]));

describe('the look of an open button (0298)', () => {
  test('writes nothing until a brand asks', () => {
    expect(rules({})).toEqual([]);
    expect(rules(every({ '--button-open-look': 'none' }))).toEqual([]);
  });

  test('one rule for each kind, and none of it gated where every brand asks the same', () => {
    const all = rules(every({ '--button-open-look': 'hover' }));
    expect(all.length).toBe(7);
    for (const one of all) expect(one).toStartWith(':is(.ir-frame-button');
  });

  test('a kind may ask alone, in its own brand, and a part in another brand inside it is not asked for', () => {
    const [only, ...rest] = rules({ b: { '--button-quiet-open-look': 'press' } });
    expect(rest).toEqual([]);
    expect(only).toContain('.ir-emphasis-quiet[aria-expanded="true"]');
    expect(only).toContain('var(--ir-button-press-surface)');
    expect(only).toContain('[data-brand="b"] [data-brand]:not([data-brand="b"]) *');
  });
});
