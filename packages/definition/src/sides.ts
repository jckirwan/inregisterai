/**
 * A brand's sides (0130): a side holds only what differs from its brand for one reader setting. It is still the same brand.
 * `brands/<brand>.dark.css` is the dark side, `<brand>.more-contrast.css` what differs for a reader who asks for more
 * contrast, and `<brand>.dark.more-contrast.css` the same on the dark side.
 */
import { fillOptional, writtenSettings } from './optional.ts';
import { ownValue } from './own.ts';
import type { Definition, Tokens } from './types.ts';

/** The sides a brand may have. */
export const SIDE_NAMES = ['dark', 'more-contrast', 'dark.more-contrast'] as const;
export type SideName = (typeof SIDE_NAMES)[number];

/** By side, then by brand, what the side's file writes. */
export type BrandSides = Readonly<Partial<Record<SideName, Readonly<Record<string, Tokens>>>>>;

/** How a side's file is named, after the brand's own name. */
export const SIDE_FILE = /^(.+?)\.(dark\.more-contrast|dark|more-contrast)\.css$/;

export const sideFile = (brand: string, side: SideName): string => `brands/${brand}.${side}.css`;

/** How a side is named in a sentence, such as `the dark side of brand "a"`. */
export const SIDE_WORDS: Readonly<Record<SideName, string>> = { dark: 'dark side', 'more-contrast': 'more contrast side', 'dark.more-contrast': 'dark more contrast side' };

/** The variant of an image a brand's dark side shows, such as `a.dark`. */
export const darkPictureKey = (brand: string): string => `${brand}.dark`;

export function sideOf(definition: Pick<Definition, 'sides'>, brand: string, side: SideName): Tokens | undefined {
  return ownValue(ownValue(definition.sides, side), brand);
}

/**
 * The definition as a reader of one side sees one brand: the side laid over what the brand writes, then filled as any brand
 * is. A brand with no such side is given as it is. The dark more contrast side lies over the dark side, so a reader who asks
 * for both, of a brand with no file for both, sees the dark side.
 */
export function withSide(definition: Definition, brand: string, side: SideName): Definition {
  const under = side === 'dark.more-contrast' ? withSide(definition, brand, 'dark') : definition;
  const differs = sideOf(definition, brand, side);
  const own = ownValue(under.brands, brand);
  if (differs === undefined || own === undefined) return under;
  const full = fillOptional({ ...writtenSettings(own, ownValue(under.filled, brand)), ...differs }, under.sharedTokens, under.optionalSettings);
  return { ...under, brands: { ...under.brands, [brand]: full.tokens }, filled: { ...under.filled, [brand]: full.filled } };
}
