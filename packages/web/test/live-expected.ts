/** What `live-scenario.ts` must see, in the real browser and in the fake DOM alike. Kept apart so a runner can read it without a DOM. */

/** What each host must show after each step, in the real browser and in the fake DOM alike. */
export const LIVE_EXPECTED: Readonly<Record<string, unknown>> = {
  beside: { same: true, focused: true, typed: 'typed note', shown: true },
  when: { same: true, focused: true, typed: 'typed inner', noteKept: 'typed note' },
  reorder: { order: 'c,a,b', sameItems: true, focused: true, typed: 'typed b' },
  remove: { order: 'c,b', sameItems: true, gone: true, focused: true, typed: ['typed b', 'typed c'] },
  composite: { same: true, focused: true, typed: 'ada@example.com', rows: 2 },
  language: { same: true, focused: true, typed: ['typed note', 'ada@example.com'], lang: 'fr', label: 'Note (fr)' },
};

/** The hosts, by the name a report gives each. */
export const LIVE_HOSTS = ['plain', 'react', 'vue'] as const;
