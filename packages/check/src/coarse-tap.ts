import { resolveToken } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { error, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { leastPixels } from './scales.ts';

/**
 * A finger's tap size (0130).
 *
 * IR542 `--tap-min-coarse` is smaller than `--tap-min`, or cannot be read as a size: a reader setting may only make a target larger
 */
export function checkCoarseTap(definition: Definition): Problem[] {
  const out = problemList();
  for (const [brand, tokens] of Object.entries(definition.brands)) {
    const coarse = resolveToken('--tap-min-coarse', tokens, definition.sharedTokens);
    const fine = resolveToken('--tap-min', tokens, definition.sharedTokens);
    if (coarse === undefined || fine === undefined || coarse === fine) continue;
    const [larger, least] = [leastPixels(coarse), leastPixels(fine)];
    if (larger !== undefined && least !== undefined && larger >= least) continue;
    const said = larger === undefined || least === undefined ? `cannot be measured against --tap-min (${fine}), so nothing shows a finger is given at least as much room as a mouse` : `is under --tap-min (${fine}): a finger needs more room than a mouse, never less`;
    out.push(error('IR542', `In brand "${brand}", --tap-min-coarse (${coarse}) ${said}.`, `brands/${brand}.css: --tap-min-coarse`, 'Make --tap-min-coarse at least --tap-min, in px or rem, or leave it out.'));
  }
  return out;
}
