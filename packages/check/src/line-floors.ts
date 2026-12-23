import { resolveToken } from '@inregister/definition';
import type { Definition, Floor, Tokens } from '@inregister/definition';

const LINE = '--link-line-colour';

/**
 * The floors of the line under a link, for a brand that gives it a colour of its own. The line is what sets a link apart from
 * the words round it (WCAG 1.4.1), so it must be seen (3, WCAG 1.4.11) wherever body words are read. `currentColor`, the
 * default, is the colour of the words, which their own floors already hold.
 */
export function lineFloors(definition: Definition, tokens: Tokens): readonly Floor[] {
  const value = resolveToken(LINE, tokens, definition.sharedTokens);
  if (value === undefined || value.toLowerCase() === 'currentcolor') return [];
  const surfaces = new Set(definition.floors.filter(floor => floor.text === '--color-text' && floor.min >= 4.5).map(floor => floor.on));
  // A see-through fill shows the page or card under it, which is already read.
  return [...surfaces].filter(on => resolveToken(on, tokens, definition.sharedTokens) !== 'transparent').map(on => ({ text: LINE, on, min: 3, kind: 'non-text' as const, why: 'The line under a link is what sets it apart from the words round it, so it must be seen.' }));
}
