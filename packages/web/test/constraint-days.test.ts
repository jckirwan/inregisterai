/** What `constraint.<name>` gives a page never fails to be worked out, whatever the names are (0125). */
import { expect, test } from 'bun:test';
import { constraintDays } from '../src/contract/days.ts';

test('a name inside the value of another is left out, and the rest is given', () => {
  const min = { rule: 'at-least', min: 1 };
  const days = { rule: 'open-day', days: [{ date: '2026-12-25' }] };
  const constraints = { 'zed.g': min, 'zed.g.min.a': min, 'day.shut': days, 'day.shut.days.b': min, 'zed.h': min } as never;
  expect(JSON.parse(JSON.stringify(constraintDays(constraints, () => 'Shut')))).toEqual({
    zed: { g: { min: 1 }, h: { min: 1 } },
    day: { shut: { days: [{ date: '2026-12-25', reason: 'Shut' }] } },
  });
});
