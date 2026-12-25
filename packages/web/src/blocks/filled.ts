import { INVERSE_SWAPS } from './panel.ts';

/**
 * What a section filled with the action wash points the settings at, for everything inside it (0090). It swaps the same settings
 * an inverse panel swaps (`INVERSE_SWAPS`), each to one of the two colours of the wash: the fill where a panel takes its own fill,
 * the words everywhere else. So a colour added to the panel's list is held here too. The floors hold the pair in every brand (4.5).
 * A panel leaves disabled words alone; on a fill of the brand's colour they take the words' colour as well.
 */
export const FILLED_SWAPS: Readonly<Record<string, string>> = {
  ...Object.fromEntries(
    Object.entries(INVERSE_SWAPS).map(([name, value]) => [name, value === 'var(--inverse-panel)' || value === 'var(--inverse-raised)' ? 'var(--wash-action)' : 'var(--wash-action-text)']),
  ),
  // A ring is a whole edge, not a colour: a button's fill may be lost on this one as it may on a panel (issue 350).
  '--ir-area-ring': 'var(--rule-width) solid var(--wash-action-text)',
  '--ir-area-words': 'var(--wash-action-text)',
  '--color-disabled': 'var(--wash-action-text)',
  // The current item of a navigation follows the fill and its words.
  '--nav-current-surface': 'initial',
  '--nav-current-text': 'initial',
  '--nav-current-mark': 'initial',
};
