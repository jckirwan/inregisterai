/**
 * The focus ring a brand draws (0184). Unset, the ring is the tier edge width in the text colour, which the floors on
 * `--color-text` already hold. A brand that sets a width, a colour or a softness of its own is held here:
 *
 * IR558 `--focus-ring-width` is under 2px, or is not one plain length
 * IR559 the ring, in its colour and softness, is under 3:1 against a surface it is drawn on (WCAG 1.4.11, 2.4.7)
 */
import { measureContrast, resolveToken, type Definition } from '@inregister/definition';
import { error, type Problem } from './problem.ts';

export const LEAST_RING_WIDTH = 2;
export const LEAST_RING_CONTRAST = 3;
const SURFACES = ['--color-surface', '--color-raised', '--color-overlay', '--field-surface'] as const;
const WIDTH = /^(\d*\.?\d+)(px|rem)$/;

export function checkFocusRing(id: string, tokens: Readonly<Record<string, string>>, shared: Definition['sharedTokens'], out: Problem[]): void {
  const read = (name: string): string | undefined => {
    const value = resolveToken(name, tokens, shared);
    return value === 'initial' ? undefined : value;
  };
  const width = read('--focus-ring-width');
  if (width !== undefined) {
    const match = WIDTH.exec(width.trim());
    const px = match === null ? undefined : Number(match[1]) * (match[2] === 'rem' ? 16 : 1);
    if (px === undefined || px < LEAST_RING_WIDTH) out.push(error('IR558', `In brand "${id}", --focus-ring-width (${width}) is not a plain length of at least ${LEAST_RING_WIDTH}px, so a person using the keyboard may not see where they are.`, `brands/${id}.css: --focus-ring-width`, `Write --focus-ring-width in px or rem, at least ${LEAST_RING_WIDTH}px, such as 2px.`));
  }
  const own = read('--focus-ring-color');
  const softness = read('--focus-ring-softness') ?? '0%';
  if (own === undefined && /^0(\.0+)?%$/.test(softness.trim())) return;
  const colour = own ?? read('--color-text');
  if (colour === undefined) return;
  // What a picked card holds is ringed in the card's own words, on the card's own fill (0184).
  const chosen = read('--chosen-text');
  const pairs = [...SURFACES.map(surface => [surface, colour] as const), ...(chosen === undefined ? [] : [['--chosen-surface', chosen] as const])];
  for (const [surface, colour] of pairs) {
    const behind = read(surface);
    if (behind === undefined) continue;
    const result = measureContrast(`color-mix(in srgb, ${colour}, ${behind} ${softness})`, behind, read('--color-surface'));
    if (result.kind !== 'ratio' || result.ratio >= LEAST_RING_CONTRAST) continue;
    out.push(error('IR559', `In brand "${id}", the focus ring (${colour}${softness === '0%' ? '' : ` softened by ${softness}`}) on "${surface}" (${behind}) has a contrast of ${result.ratio.toFixed(2)}. The least allowed is ${LEAST_RING_CONTRAST}.`, `brands/${id}.css: --focus-ring-color on ${surface}`, `Pick a --focus-ring-color further from the surface, or a smaller --focus-ring-softness, until the ring reaches ${LEAST_RING_CONTRAST}.`));
    return;
  }
}
