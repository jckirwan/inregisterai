/**
 * The groups `bun run a11y` runs side by side, each in its own browser, and CI runs each on its own machine (the `a11y` job
 * in `.github/workflows/checks.yml` lists the same names). Every section of `a11y.mjs`, in every brand, is in exactly one
 * group, which `tools/a11y/groups.test.ts` holds.
 *
 * They are balanced by how long each section took on its own (seconds, on a laptop): live 640, states 251, axe 204,
 * part 175, checks 102, panels 62, layout 57, bands 32, brand 14, redraw 13, controls 11, print 9, motion 2. A long section
 * that runs brand by brand is shared out by brand (`brands`), so no group takes much over three and a half minutes.
 * They are listed longest first, which is the order they start in.
 */
export type Group = { sections: readonly string[]; brands?: readonly string[] };

export const BRANDS = ['a', 'b', 'c'] as const;

export const GROUPS: Readonly<Record<string, Group>> = {
  'live-a': { sections: ['live'], brands: ['a'] },
  'live-b': { sections: ['live'], brands: ['b'] },
  'live-c': { sections: ['live'], brands: ['c'] },
  checks: { sections: ['checks', 'panels', 'layout'] },
  axe: { sections: ['axe'] },
  part: { sections: ['part'] },
  'states-ab': { sections: ['states'], brands: ['a', 'b'] },
  'states-c': { sections: ['states'], brands: ['c'] },
  small: { sections: ['bands', 'brand', 'redraw', 'controls', 'print', 'motion', 'set', 'dark', 'contrast'] },
};
