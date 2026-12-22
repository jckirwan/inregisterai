import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition, SHIPPED_HELPERS } from '@inregister/definition';
import { applySets, initialState, stateAt, withStateAt } from '../src/contract/store.ts';
import { HELPERS, runHelper } from '../src/helpers.ts';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));

describe('named helpers on the web', () => {
  test('the web has code for exactly the helpers the definition names', () => {
    expect(Object.keys(HELPERS).sort()).toEqual(Object.keys(SAMPLE.helpers).sort());
  });

  test('the web has code for exactly the helpers the product ships (0069, IR318)', () => {
    expect(Object.keys(HELPERS).sort()).toEqual([...SHIPPED_HELPERS].sort());
  });

  for (const [name, helper] of Object.entries(SAMPLE.helpers)) {
    helper.cases.forEach((example, index) => {
      test(`${name}, case ${index + 1}: ${JSON.stringify(example.value)} with ${JSON.stringify(example.args ?? {})} gives ${JSON.stringify(example.gives)}`, () => {
        expect(runHelper(name, example.value, example.args ?? {}, example.language)).toEqual(example.gives);
      });
    });
  }

  test('a helper with no code is refused loudly', () => {
    expect(() => runHelper('isSame', 'a', { to: 'a' })).toThrow('There is no helper named "isSame".');
  });
});

describe('carrying out an action\'s "sets"', () => {
  const start = initialState(SAMPLE.contract.state);

  test('the sample action sets the chosen plan from what it was given', () => {
    const sets = SAMPLE.contract.actions['session.choosePlan']?.sets;
    const next = applySets(start, sets, { args: { plan: 'pro' } });
    expect(stateAt(next, 'session.chosenPlan')).toBe('pro');
    expect(stateAt(start, 'session.chosenPlan')).toBe('');
  });

  test('a value can be a literal, or come from what the call gave back', () => {
    const next = applySets(start, { 'session.chosenPlan': { $bind: 'result.plan.id' } }, { args: {}, result: { plan: { id: 'team' } } });
    expect(stateAt(next, 'session.chosenPlan')).toBe('team');
    expect(stateAt(applySets(next, { 'session.chosenPlan': '' }, { args: {} }), 'session.chosenPlan')).toBe('');
  });

  test('no sets means the very same state', () => {
    expect(applySets(start, undefined, { args: {} })).toBe(start);
  });

  test('setting one path leaves the rest alone', () => {
    const next = withStateAt({ a: { x: 1, y: 2 }, b: { z: 3 } }, 'a.x', 9);
    expect(next).toEqual({ a: { x: 9, y: 2 }, b: { z: 3 } });
  });
});
