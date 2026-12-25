import { composite, contrastOfColours } from '@inregister/definition';
import type { Colour } from '@inregister/definition';

/**
 * Measuring words over a see-through layer with anything behind it (0107), such as a picture the check cannot see.
 *
 * Laying a colour over another moves each channel one way only, so every possible result lies between the layer over pure
 * black and the layer over pure white. Words lighter or darker than both are worst at the nearer end. Words between the two
 * are as light as the layer over some picture, so they can vanish there, though both ends pass.
 */
const BLACK: Colour = { rgb: [0, 0, 0], alpha: 1 };
const WHITE: Colour = { rgb: [255, 255, 255], alpha: 1 };

export interface Worst {
  readonly ratio: number;
  /** What lies behind where the words are hardest to read. */
  readonly behind: 'pure black' | 'pure white' | 'a picture as light as the words';
}

/** The layers are listed from the one on the picture up to the one the words are on. The words must be solid. */
export function worstOverAnything(words: Colour, layers: readonly Colour[]): Worst {
  const [dark, light] = [BLACK, WHITE].map(behind => layers.reduce((under, layer) => composite(layer, under), behind)) as [Colour, Colour];
  const lightness = (colour: Colour): number => contrastOfColours(colour, BLACK);
  const own = lightness(words);
  if (own >= lightness(dark) && own <= lightness(light)) return { ratio: 1, behind: 'a picture as light as the words' };
  const [onDark, onLight] = [contrastOfColours(words, dark), contrastOfColours(words, light)];
  return onDark < onLight ? { ratio: onDark, behind: 'pure black' } : { ratio: onLight, behind: 'pure white' };
}
