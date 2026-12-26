/**
 * The days an `open-day` constraint closes (0125). A constraint may name a reading call for them: they are read from the API
 * cache, never copied into state, and never waited for. With no answer yet they close nothing, and the backend checks again.
 * A page shows a constraint's days and bounds through `constraint.<name>`, so a calendar and the rule agree.
 */
import { isDay } from '@inregister/definition/constraints';
import type { Constraint } from '@inregister/definition';
import { today } from '../blocks/dates.ts';
import { ownValue } from '../own.ts';
import type { Cache } from './cache.ts';
import type { Constraints } from './judge.ts';

/** The reading call a constraint takes its days from, if it names one. */
export const callOf = (constraint: Constraint | undefined): string | undefined => {
  const days = constraint?.['days'];
  const call = typeof days === 'object' && days !== null && !Array.isArray(days) ? (days as { call?: unknown }).call : undefined;
  return typeof call === 'string' ? call : undefined;
};

/** The constraints as judging reads them: days that come from a call are what the cache holds at that moment. */
export function withCalledDays(constraints: Constraints, cache: Pick<Cache, 'query' | 'read'>): Constraints {
  return new Proxy(constraints, {
    get(held, name) {
      const constraint = typeof name === 'string' ? ownValue(held, name) : undefined;
      const call = callOf(constraint);
      if (constraint === undefined || call === undefined) return constraint;
      const known = cache.query(call).get().value;
      // Asked for now, so it is there for the next time. A failure is the cache's to report and to try again.
      if (known === undefined) void cache.read(call).catch(() => undefined);
      return { ...constraint, days: known ?? [] };
    },
  });
}

/** Sets a value at a dotted name, making the objects on the way. A name that runs into another's value is left out. */
function place(into: Record<string, unknown>, name: string, value: Readonly<Record<string, unknown>>): void {
  let at = into;
  for (const part of name.split('.')) {
    const next = (at[part] ??= Object.create(null)) as Record<string, unknown>;
    if (typeof next !== 'object' || Object.getPrototypeOf(next) !== null) return;
    at = next;
  }
  Object.assign(at, value);
}

/** What `constraint.<name>` gives a page: the days with their words, or the bound. `said` gives a constraint's words. */
export function constraintDays(constraints: Constraints, said: (name: string, constraint: Constraint) => string | undefined): Readonly<Record<string, unknown>> {
  const tree: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const [name, constraint] of Object.entries(constraints)) {
    const days = constraint['days'];
    if (constraint.rule === 'open-day' && Array.isArray(days)) {
      const reason = said(name, constraint) ?? '';
      place(tree, name, { days: days.filter(one => isDay((one as { date?: unknown }).date)).map(one => ({ ...(one as object), reason })) });
    }
    if (constraint.rule === 'not-past') place(tree, name, { min: today() });
    if (constraint.rule === 'at-least') place(tree, name, { min: constraint['min'] });
    if (constraint.rule === 'at-most') place(tree, name, { max: constraint['max'] });
  }
  return tree;
}
