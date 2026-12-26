import { describe, expect, test } from 'bun:test';
import { CONSTRAINT_RULES, ruleHolds } from '../src/constraints.ts';

const FIRST = ['required', 'min-length', 'max-length', 'digits', 'email', 'url', 'at-least', 'at-most', 'matches'];

describe('the rules a constraint can name (0125)', () => {
  test('are a closed list, each with a card', () => {
    expect(Object.keys(CONSTRAINT_RULES)).toEqual(expect.arrayContaining(FIRST));
    for (const card of Object.values(CONSTRAINT_RULES)) {
      expect(card.purpose).not.toBe('');
      expect(card.fits.length).toBeGreaterThan(0);
      expect(card.cases.some(one => one.passes)).toBe(true);
      expect(card.cases.some(one => !one.passes)).toBe(true);
    }
  });

  for (const [rule, card] of Object.entries(CONSTRAINT_RULES)) {
    test(`"${rule}" does what its cases say`, () => {
      for (const one of card.cases) expect([one, ruleHolds(rule, one.value, one.args ?? {}, one.inputs ?? {})]).toEqual([one, one.passes]);
    });
  }

  test('a name that is not a rule refuses nothing', () => {
    expect(ruleHolds('constructor', '', {}, {})).toBe(true);
  });
});
