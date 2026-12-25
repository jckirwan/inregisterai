import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

type Loose = Record<string, unknown>;
const change = (turn: (d: { state: Loose; actions: Loose; calls: Loose; owners: Loose }) => void) =>
  checkWith(d => turn({ state: d.owners['trial']!.slices as never, actions: d.owners['trial']!.actions as never, calls: d.contract.calls as never, owners: d.owners as never }));

describe('a slice, an action and a call hold only their own fields (IR676, #375)', () => {
  test('a slice that says "start" is told to say "initial"', () => {
    const found = change(({ state }) => {
      const { initial, ...slice } = state['trial'] as Loose;
      state['trial'] = { ...slice, start: initial };
    }).filter(problem => problem.code === 'IR676');
    expect(found.map(problem => [problem.message, problem.fix])).toEqual([['The slice "trial" has "start", which a slice does not have, so it would not be read.', 'Use "initial" in place of "start".']]);
  });

  test('an action and a call are held the same way, with the nearest field', () => {
    const found = change(({ actions, calls }) => {
      actions['trial.resetBrand'] = { ...(actions['trial.resetBrand'] as Loose), invalidate: [] };
      calls['brand.reset'] = { ...(calls['brand.reset'] as Loose), freshness: 1, whatever: true };
    }).filter(problem => problem.code === 'IR676');
    expect(found.map(problem => problem.fix).sort()).toEqual([
      'Take "whatever" out. A call has "purpose", "backend", "headers", "fixed", "takes", "returns", "visitor", "fresh", "wait" and "changes".',
      'Use "fresh" in place of "freshness".',
      'Use "invalidates" in place of "invalidate".',
    ]);
  });

  test('the sample holds none', () => {
    expect(codes(change(() => {})).filter(code => code === 'IR676')).toEqual([]);
  });
});
