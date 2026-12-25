import { INVERSE_SWAPS } from './panel.ts';

/**
 * What a section filled with the action wash points the settings at, for everything inside it (0090). It swaps the same settings
 * an inverse panel swaps (`INVERSE_SWAPS`), each to one of the two colours of the wash: the fill where a panel takes its own fill,
 * the words everywhere else. So a colour added to the panel's list is held here too. The floors hold the pair in every brand (4.5).
 * A panel leaves disabled words alone; on a fill of the brand's colour they take the words' colour as well.
 */
const swaps = (fill: string, words: string): Readonly<Record<string, string>> => ({
  ...Object.fromEntries(
    Object.entries(INVERSE_SWAPS).map(([name, value]) => [name, value === 'initial' ? value : value === 'var(--inverse-panel)' || value === 'var(--inverse-raised)' ? fill : words]),
  ),
  // A ring is a whole edge, not a colour: a button's fill may be lost on this one as it may on a panel (issue 350).
  '--ir-area-ring': `var(--rule-width) solid ${words}`,
  '--ir-area-words': words,
  '--color-disabled': words,
  // The current item of a navigation and the links beside it follow the fill and its words.
  '--nav-current-surface': 'initial',
  '--nav-current-text': 'initial',
  '--nav-current-mark': 'initial',
  '--side-link-text': 'initial',
  '--ir-under': 'initial',
});

/** The same for a stack that asks for its wash's words inside it (`washwords`). Every wash's pair is floored at 4.5. */
export const washSwaps = (step: string): Readonly<Record<string, string>> => swaps(`var(--wash-${step})`, `var(--wash-${step}-text)`);

export const FILLED_SWAPS = swaps('var(--wash-action)', 'var(--wash-action-text)');

/**
 * The same for a scrim (0107). What draws a surface of its own inside takes the scrim's solid colour, never the see-through
 * layer, so an overlay or a field opened from it is not read over what lies under it.
 */
export const SCRIM_SWAPS = swaps('var(--wash-scrim-color)', 'var(--wash-scrim-text)');
