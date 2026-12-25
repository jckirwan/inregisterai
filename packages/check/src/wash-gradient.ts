import { composite, parseColour, resolveToken } from '@inregister/definition';
import type { Tokens } from '@inregister/definition';

/**
 * The action wash drawn from one colour to another (0111). The product writes the gradient, mixed in sRGB; a brand gives the
 * second colour and one of these directions.
 */
export const WASH_DIRECTIONS: readonly string[] = ['to bottom', 'to right', 'to bottom right', 'to bottom left'];

/** How many even parts the way from one colour to the other is measured in. */
const PARTS = 100;

export interface WashPoint {
  /** How far along, from 0 to 100. */
  readonly at: number;
  readonly colour: string;
}

/**
 * Colours along a brand's action wash, both ends and the points between. Nothing for a wash of one colour, or one whose
 * colours cannot be measured, which IR534 or the floors say. Red to green is darker in the middle than at either end, so
 * the ends alone prove nothing.
 */
export function washPoints(tokens: Tokens, shared: Tokens): readonly WashPoint[] | undefined {
  const [from, to] = ['--wash-action', '--wash-action-end'].map(name => parseColour(resolveToken(name, tokens, shared) ?? ''));
  if (from === undefined || to === undefined || from.alpha < 1 || to.alpha < 1) return undefined;
  return Array.from({ length: PARTS + 1 }, (_unused, step) => ({ at: (step * 100) / PARTS, colour: `rgb(${composite({ rgb: to.rgb, alpha: step / PARTS }, from).rgb.join(' ')})` }));
}
