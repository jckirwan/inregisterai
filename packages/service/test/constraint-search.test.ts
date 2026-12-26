/**
 * What a person or a tool types to find a rule for an input (0125) reaches the constraint rules, and the cards of the
 * blocks that take input point there.
 */
import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { CONSTRAINT_RULES, loadDefinition } from '@inregister/definition';
import { findKinds } from '../src/door-kinds.ts';

const sample = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));
const rules = (query: string): string[] => {
  const section = findKinds(sample, query).split('Rules a constraint can name (read with get):\n')[1]?.split('\n\n')[0] ?? '';
  return section.split('\n').flatMap(line => (line === '' ? [] : [line.replace(/^- /, '').split(':')[0] ?? '']));
};

describe('find reaches the constraint rules', () => {
  test.each([
    ['passwords match', 'matches'],
    ['password must match', 'matches'],
    ['confirm password', 'matches'],
    ['minimum length', 'min-length'],
  ])('"%s" gives the rule %s', (query, rule) => expect(rules(query)).toEqual([rule]));

  test('"validate a field" gives the rules', () => {
    const found = findKinds(sample, 'validate a field');
    expect(found).toContain('Rules a constraint can name');
    expect(rules('validate a field').length).toBeGreaterThan(5);
  });

  test('a search for a block is not filled with them', () => {
    for (const query of ['text field', 'password', 'field', 'form', 'match']) expect(rules(query)).toEqual([]);
  });

  test('every rule card has words to be searched by', () => {
    for (const card of Object.values(CONSTRAINT_RULES)) expect(card.asks.length).toBeGreaterThan(0);
  });

  test('the text-field and form cards point to constraints', () => {
    for (const name of ['text-field', 'form']) {
      const purpose = sample.entries[name]?.purpose ?? '';
      expect(purpose).toContain('constraint');
      expect(purpose).toContain('"must"');
      expect(purpose).toContain('find "validate a field"');
    }
  });
});
