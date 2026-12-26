/**
 * The product's base UI config (0003, 0132): what every brand starts from, kept in `packages/definition/base/brands/`
 * beside the base icons. A definition built on no library stands on it. One built on a release stands on the release's
 * copy of it, in `library/brands/`. Nothing writes these files but a change to the product.
 */
/// <reference path="./css-text.d.ts" />
import floors from '../base/brands/floors.json';
import kinds from '../base/brands/kinds.json';
import neutral from '../base/brands/neutral.css' with { type: 'text' };
import optional from '../base/brands/optional.json';
import scales from '../base/brands/scales.json';
import shared from '../base/brands/shared.css' with { type: 'text' };
import { parseTokens } from './brand.ts';
import { mergeScales } from './scales.ts';
import type { Floor, KindRule, OptionalSetting, ScaleFile, Tokens } from './types.ts';

export interface BaseConfig {
  /** The settings every brand shares, from `shared.css`. */
  readonly sharedTokens: Tokens;
  readonly floors: readonly Floor[];
  readonly optionalSettings: Readonly<Record<string, OptionalSetting>>;
  readonly scales: ScaleFile;
  /** The kind of each setting every brand sets that no scale reads, from `kinds.json` (0129). */
  readonly kinds: Readonly<Record<string, KindRule>>;
}

export const BASE_CONFIG: BaseConfig = {
  sharedTokens: parseTokens(shared).tokens,
  floors: floors as unknown as readonly Floor[],
  optionalSettings: optional as unknown as Record<string, OptionalSetting>,
  scales: scales as unknown as ScaleFile,
  kinds: kinds as unknown as Record<string, KindRule>,
};

/** The one brand the product ships: the reader's own fonts, plain greys, no files. A new project starts from it. */
export const NEUTRAL_BRAND: { readonly id: string; readonly name: string; readonly css: string } = { id: 'neutral', name: 'Neutral', css: neutral };

/**
 * A definition's own scale file over the base. A scale the file holds whole (with `reads`, as a definition written before
 * 0132 does) stands in place of the base's. Any other entry adds steps, as it does over a library.
 */
export function scalesOnBase(base: ScaleFile, own: ScaleFile, problems: string[] = []): ScaleFile {
  const whole = new Set(Object.entries(own.scales ?? {}).filter(([name, scale]) => Object.hasOwn(base.scales, name) && typeof scale.reads === 'string').map(([name]) => name));
  const under = { ...base, scales: Object.fromEntries(Object.entries(base.scales).map(([name, scale]) => [name, whole.has(name) ? own.scales[name]! : scale])) };
  const over = { ...own, scales: Object.fromEntries(Object.entries(own.scales ?? {}).filter(([name]) => !whole.has(name))) };
  const merged = mergeScales(under, over, problems);
  // A whole copy of the base file carries the base's renames too, and each is said once.
  return { ...merged, renames: [...new Map((merged.renames ?? []).map(one => [JSON.stringify(one), one])).values()] };
}

/** The base floors and a definition's own. An own floor that says what a base one says is dropped, so a copy is not held twice. */
export function floorsOnBase(base: readonly Floor[], own: readonly Floor[]): readonly Floor[] {
  const key = (floor: Floor): string => JSON.stringify([floor.text, floor.on, floor.min, floor.kind]);
  const held = new Set(base.map(key));
  return [...base, ...own.filter(floor => !held.has(key(floor)))];
}
