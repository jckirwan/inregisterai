import { readFileSync } from 'node:fs';
import { FALLBACK_FONTS, type FontInstance, type FontMetrics, readFontMetrics } from './font-metrics.ts';
import type { Definition, FontAsset, FontFace } from './types.ts';

export type FontRole = 'heading' | 'body' | 'code';

/** The first family in a CSS font stack, without its quotes. */
export function firstFamily(stack: string): string | undefined {
  const first = stack.split(',')[0]?.trim().replace(/^["']|["']$/g, '').trim();
  return first === undefined || first === '' ? undefined : first;
}

/**
 * The registered font a brand draws one kind of text in: the font whose family comes first in the brand's
 * `--font-<role>` setting (or the shared one). Nothing when that family is not registered, such as a system font.
 */
export function brandFont(definition: Pick<Definition, 'brands' | 'sharedTokens' | 'fonts'>, brand: string, role: FontRole): string | undefined {
  const setting = `--font-${role}`;
  const tokens = Object.hasOwn(definition.brands, brand) ? definition.brands[brand] : undefined;
  const stack = (tokens !== undefined && Object.hasOwn(tokens, setting) ? tokens[setting] : undefined) ?? (Object.hasOwn(definition.sharedTokens, setting) ? definition.sharedTokens[setting] : undefined);
  const family = stack === undefined ? undefined : firstFamily(stack);
  if (family === undefined) return undefined;
  return Object.entries(definition.fonts).find(([, font]) => font.family === family)?.[0];
}

const measured = new Map<string, FontMetrics | undefined>();

/**
 * The face text is measured from: upright and Latin when the font has one, since English text sets the widths; else
 * its first face. A file that covers only accented letters has no plain a to z to measure.
 */
export function measuredFace(font: FontAsset): FontFace | undefined {
  return font.faces.find(face => face.style === 'normal' && face.subset === 'latin') ?? font.faces.find(face => face.style === 'normal') ?? font.faces[0];
}

/** A registered font's measurements, read from its measured face. Nothing when the font or its file is missing or unreadable. */
export function fontMetrics(definition: Pick<Definition, 'fonts' | 'assetFiles'>, name: string, instance: FontInstance = {}): FontMetrics | undefined {
  const font = Object.hasOwn(definition.fonts, name) ? definition.fonts[name] : undefined;
  const hash = font === undefined ? undefined : measuredFace(font)?.file;
  if (hash === undefined || !Object.hasOwn(definition.assetFiles, hash)) return undefined;
  const key = `${hash} ${instance.wght ?? ''} ${instance.wdth ?? ''}`;
  if (!measured.has(key)) {
    const stored = definition.assetFiles[hash];
    let metrics: FontMetrics | undefined;
    try {
      metrics = stored === undefined ? undefined : readFontMetrics(new Uint8Array(readFileSync(stored.path)), instance);
    } catch {
      metrics = undefined;
    }
    measured.set(key, metrics);
  }
  return measured.get(key);
}

/** How a local font is sized and shifted so it takes the same room as the font it stands in for. */
export interface FallbackFace {
  readonly local: string;
  /** Each a ratio: 1 is 100%. */
  readonly sizeAdjust: number;
  readonly ascentOverride: number;
  readonly descentOverride: number;
  readonly lineGapOverride: number;
}

/**
 * The fallback face for a font with these measurements. The local font is scaled so its letters are as wide on
 * average, then its line is given the font's own ascent, descent and gap, divided by that scale because the
 * overrides apply after it.
 */
export function fallbackFace(metrics: FontMetrics, kind: keyof typeof FALLBACK_FONTS, caps = false): FallbackFace {
  const local = FALLBACK_FONTS[kind];
  // Text set in capitals is matched on capitals, since a font's capitals and small letters are not wide in the same proportion.
  const own = caps ? metrics.capsWidth : metrics.avgWidth;
  const theirs = caps ? local.metrics.capsWidth : local.metrics.avgWidth;
  const sizeAdjust = own / metrics.unitsPerEm / (theirs / local.metrics.unitsPerEm);
  return {
    local: local.local,
    sizeAdjust,
    ascentOverride: metrics.ascent / metrics.unitsPerEm / sizeAdjust,
    descentOverride: Math.abs(metrics.descent) / metrics.unitsPerEm / sizeAdjust,
    lineGapOverride: metrics.lineGap / metrics.unitsPerEm / sizeAdjust,
  };
}
