import { parseColour, resolveToken } from '@inregister/definition';
import type { Definition, Floor, Tokens } from '@inregister/definition';

const MARK = '--inverse-nav-current-mark';
const FILL = '--inverse-nav-current-surface';
const PANEL = '--inverse-panel';

/**
 * What shows the current item of a side navigation on the inverse surface, for a brand that sets its mark (0114). The mark must
 * be seen on the item's fill (3, WCAG 1.4.11). A brand that draws no mark needs a fill that is seen on the panel. Unset, the
 * mark is the panel's words, which their own floor holds.
 */
export function navFloors(definition: Definition, tokens: Tokens): readonly Floor[] {
  const mark = resolveToken(MARK, tokens, definition.sharedTokens) ?? 'initial';
  if (mark === 'initial') return [];
  const unset = { [FILL]: PANEL };
  if (parseColour(mark)?.alpha === 0) {
    return [{ text: FILL, on: PANEL, min: 3, kind: 'non-text', unset, why: `"${MARK}" draws no mark, so the fill alone must show the current item of a navigation in a dark side bar. Or give "${MARK}" a colour that is seen on the fill.` }];
  }
  return [{ text: MARK, on: FILL, min: 3, kind: 'non-text', unset, why: 'The mark down the current item of a navigation in a dark side bar must be seen on its fill.' }];
}
