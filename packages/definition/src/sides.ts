/**
 * A brand's sides (0130): a side holds only what differs from its brand for one reader setting. It is still the same brand.
 * `brands/<brand>.dark.css` is the dark side.
 */
import { fillOptional, writtenSettings } from './optional.ts';
import { ownValue } from './own.ts';
import type { Definition, Tokens } from './types.ts';

/** The sides a brand may have. */
export const SIDE_NAMES = ['dark'] as const;
export type SideName = (typeof SIDE_NAMES)[number];

/** By side, then by brand, what the side's file writes. */
export type BrandSides = Readonly<Partial<Record<SideName, Readonly<Record<string, Tokens>>>>>;

/** How a side's file is named, after the brand's own name. */
export const SIDE_FILE = /^(.+)\.(dark)\.css$/;

export const sideFile = (brand: string, side: SideName): string => `brands/${brand}.${side}.css`;

/** The variant of an image a brand's dark side shows, such as `a.dark`. */
export const darkPictureKey = (brand: string): string => `${brand}.dark`;

export function sideOf(definition: Pick<Definition, 'sides'>, brand: string, side: SideName): Tokens | undefined {
  return ownValue(ownValue(definition.sides, side), brand);
}

/**
 * The definition as a reader of one side sees one brand: the side laid over what the brand writes, then filled as any brand
 * is. A brand with no such side is given as it is.
 */
export function withSide(definition: Definition, brand: string, side: SideName): Definition {
  const differs = sideOf(definition, brand, side);
  const own = ownValue(definition.brands, brand);
  if (differs === undefined || own === undefined) return definition;
  const full = fillOptional({ ...writtenSettings(own, ownValue(definition.filled, brand)), ...differs }, definition.sharedTokens, definition.optionalSettings);
  return { ...definition, brands: { ...definition.brands, [brand]: full.tokens }, filled: { ...definition.filled, [brand]: full.filled } };
}
