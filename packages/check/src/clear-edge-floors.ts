import { ownValue, parseColour, resolveToken } from '@inregister/definition';
import type { Definition, Floor, Tokens } from '@inregister/definition';
import { pressShare, pressedFill } from './press-floors.ts';

/** Where a button may stand besides the page. */
const GROUNDS = ['--color-raised', '--color-overlay'];

/**
 * The fill to measure in place of an edge (0296): the floor names one, the brand makes the edge fully clear, and the fill is
 * solid. Nothing for any other edge, so a pale or half clear one, and one round a see-through fill, is measured as it is.
 */
export function clearEdgeFill(floor: Floor, tokens: Tokens, shared: Tokens): string | undefined {
  if (floor.clear === undefined) return undefined;
  const colourOf = (name: string) => parseColour(resolveToken(name, tokens, shared) ?? '');
  return colourOf(floor.text)?.alpha === 0 && colourOf(floor.clear)?.alpha === 1 ? floor.clear : undefined;
}

/**
 * The floors of a fill that stands in for a clear edge, besides the page's own: on a card and a layer over the page, and where
 * the button was pressed, under the brand's `--press-wash`. None for a brand whose edges are drawn.
 */
export function clearEdgeFloors(definition: Definition, tokens: Tokens): { readonly tints: Tokens; readonly floors: readonly Floor[] } {
  const shared = definition.sharedTokens;
  const share = pressShare(tokens, shared);
  const tints: Record<string, string> = {};
  const floors: Floor[] = [];
  for (const edge of definition.floors) {
    const fill = clearEdgeFill(edge, tokens, shared);
    if (fill === undefined) continue;
    const { clear: _named, ...floor } = edge;
    for (const on of GROUNDS) if (ownValue(tokens, on) !== undefined || ownValue(shared, on) !== undefined) floors.push({ ...floor, text: fill, on, why: `The edge of this button is fully clear, so its fill is what marks it. ${floor.why}` });
    if (share === 0) continue;
    const pressed = `a pressed button on ${fill}`;
    tints[pressed] = pressedFill(`var(${fill.replace(/-surface$/, '-text')})`, `var(${fill})`, share);
    floors.push({ ...floor, text: pressed });
  }
  return { tints, floors };
}
