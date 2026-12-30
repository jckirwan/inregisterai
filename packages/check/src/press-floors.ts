import { resolveToken } from '@inregister/definition';
import type { Definition, Floor, Tokens } from '@inregister/definition';

const SHARE = '--press-wash';

/** How much of its words' colour a brand lays on a pressed button, as a percentage, or 0 where it lays none. */
export function pressShare(tokens: Tokens, shared: Tokens): number {
  const share = Number.parseFloat(resolveToken(SHARE, tokens, shared) ?? '0');
  return Number.isFinite(share) ? Math.max(0, share) : 0;
}

/** A button's fill where it was pressed: the brand's share of the words over it, at its strongest. */
export const pressedFill = (words: string, fill: string, share: number): string => (share === 0 ? fill : `color-mix(in srgb, ${words} ${share}%, ${fill})`);

/**
 * The floors of a button where it was pressed (`press-point.ts` in the web target): the words of every kind of button, at rest,
 * under a pointer and pressed, on its fill with the brand's `--press-wash` over it. None for a brand that draws no wash, so what
 * is already held is not said twice. A tone on a button, and a button in a dark area, are held in `button-floors.ts`.
 */
export function pressFloors(definition: Definition, brand: Tokens): { readonly tints: Tokens; readonly floors: readonly Floor[] } {
  const share = pressShare(brand, definition.sharedTokens);
  if (share === 0) return { tints: {}, floors: [] };
  const tints: Record<string, string> = {};
  const floors: Floor[] = [];
  for (const floor of definition.floors) {
    if (floor.min < 4.5 || !/^--(inverse-)?button(-[a-z]+)*-surface$/.test(floor.on)) continue;
    const on = `a pressed button on ${floor.on}`;
    tints[on] = pressedFill(`var(${floor.text})`, `var(${floor.on})`, share);
    floors.push({ ...floor, on, why: `The words of a button must be readable where it was pressed. A smaller "${SHARE}" makes the wash weaker.` });
  }
  return { tints, floors };
}
