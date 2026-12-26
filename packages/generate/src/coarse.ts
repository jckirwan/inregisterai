/**
 * The tap size for a finger (`--tap-min-coarse`, 0130): where a brand sets one larger than its `--tap-min`, a screen whose
 * pointer is coarse reads it in its place. Written only for such a brand, and as its final value, since the setting it
 * takes the place of may be what it points at.
 */
import { resolveToken } from '@inregister/definition';
import type { Definition } from '@inregister/definition';

/** The setting, which the stylesheet reads here and not in the brand's own block. */
export const COARSE_TAP = '--tap-min-coarse';

export function coarseStylesheet(definition: Definition, gates: (brand: string) => readonly string[]): string {
  const rules = definition.manifest.brands.flatMap(id => {
    const tokens = definition.brands[id] ?? {};
    const coarse = resolveToken(COARSE_TAP, tokens, definition.sharedTokens);
    if (coarse === undefined || coarse === resolveToken('--tap-min', tokens, definition.sharedTokens)) return [];
    return [`${gates(id).join(',\n')} {\n  --tap-min: ${coarse};\n}\n`];
  });
  return rules.length === 0 ? '' : `/* A larger tap size where the pointer is a finger (0130). */\n@media screen and (pointer: coarse) {\n${rules.join('')}}\n`;
}
