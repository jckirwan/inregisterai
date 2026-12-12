/**
 * The names the blocks used before icon sets existed, and the shared name each one now stands for.
 * It mirrors `OLD_NAMES` in `tools/icons/names.ts`, and a test holds the two equal.
 * The icon bundle is keyed by shared name, so a page that still says `close` is looked up as `x`.
 */
export const OLD_ICON_NAMES: Readonly<Record<string, string>> = {
  add: 'plus',
  close: 'x',
  next: 'chevron-right',
  back: 'chevron-left',
  up: 'chevron-up',
  down: 'chevron-down',
  person: 'user',
  warning: 'triangle-exclamation-point',
};
