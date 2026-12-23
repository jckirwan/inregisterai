import { ownValue } from './own.ts';
import { readFileSync } from 'node:fs';
import { FALLBACK_FONTS, type FontInstance, type FontMetrics, readFontMetrics } from './font-metrics.ts';
import type { Definition, FontAsset, FontFace } from './types.ts';

export type FontRole = 'heading' | 'body' | 'code';

/** What `--font-synthesis` may hold: `auto` (leave it to the site), `none`, or any of weight, style, small-caps and position. */
export const FONT_SYNTHESIS = /^(auto|none|(weight|style|small-caps|position)(\s+(weight|style|small-caps|position))*)$/;

/** The first family in a CSS font stack, without its quotes. */
export function firstFamily(stack: string): string | undefined {
  const first = stack.split(',')[0]?.trim().replace(/^["']|["']$/g, '').trim();
  return first === undefined || first === '' ? undefined : first;
}

/** CSS's names for the device's own fonts, and the design each one asks for. */
const DEVICE_FONTS: Readonly<Record<string, DeviceFont>> = {
  'system-ui': 'default',
  'ui-sans-serif': 'default',
  'ui-serif': 'serif',
  'ui-monospace': 'monospaced',
  'ui-rounded': 'rounded',
};

/** The design of a device font: the interface font as it is, or its serif, monospaced or rounded form. */
export type DeviceFont = 'default' | 'serif' | 'monospaced' | 'rounded';

/**
 * Whether a font stack asks for the device's own font (0071): its first family is one of CSS's names for it, written
 * without quotes, since a quoted name is a family somebody installed. Gives the design asked for. There is no file to
 * register and nothing to measure, so no fallback face, preload or weight check is written for it.
 */
export function deviceFont(stack: string): DeviceFont | undefined {
  const first = (stack.split(',')[0] ?? '').trim().toLowerCase();
  return Object.hasOwn(DEVICE_FONTS, first) ? DEVICE_FONTS[first] : undefined;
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
 * its first face. A file that covers only accented letters has no plain a to z to measure. For italic text, the italic
 * Latin face the same way, and the upright face when the font has no italic at all.
 */
export function measuredFace(font: FontAsset, style: 'normal' | 'italic' = 'normal'): FontFace | undefined {
  const italic = style === 'italic' ? (font.faces.find(face => face.style === 'italic' && face.subset === 'latin') ?? font.faces.find(face => face.style === 'italic')) : undefined;
  return italic ?? font.faces.find(face => face.style === 'normal' && face.subset === 'latin') ?? font.faces.find(face => face.style === 'normal') ?? font.faces[0];
}

/** The faces of a font whose file is stored. A face whose file was dropped cannot be served or measured. */
export function storedFaces(definition: Pick<Definition, 'assetFiles'>, font: FontAsset): FontFace[] {
  return (font.faces ?? []).filter(face => Object.hasOwn(definition.assetFiles, face.file));
}

/** A registered font's measurements, read from its measured face. Nothing when the font or its file is missing or unreadable. */
export function fontMetrics(definition: Pick<Definition, 'fonts' | 'assetFiles'>, name: string, instance: FontInstance = {}, style: 'normal' | 'italic' = 'normal'): FontMetrics | undefined {
  const font = Object.hasOwn(definition.fonts, name) ? definition.fonts[name] : undefined;
  const hash = font === undefined ? undefined : measuredFace({ ...font, faces: storedFaces(definition, font) }, style)?.file;
  if (hash === undefined || !Object.hasOwn(definition.assetFiles, hash)) return undefined;
  const key = `${hash} ${instance.wght ?? ''} ${instance.wdth ?? ''}`;
  if (!measured.has(key)) {
    const stored = ownValue(definition.assetFiles, hash);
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
 * overrides apply after it. Nothing when the numbers cannot make a face a browser would take: a font file is from
 * anyone, so its measurements may be zero, negative or not numbers at all.
 */
export function fallbackFace(metrics: FontMetrics, kind: keyof typeof FALLBACK_FONTS, caps = false, italic = false): FallbackFace | undefined {
  const base = FALLBACK_FONTS[kind];
  const local = italic ? base.italic : base;
  // Text set in capitals is matched on capitals, since a font's capitals and small letters are not wide in the same proportion.
  const own = caps ? metrics.capsWidth : metrics.avgWidth;
  const theirs = caps ? local.metrics.capsWidth : local.metrics.avgWidth;
  const sizeAdjust = own / metrics.unitsPerEm / (theirs / local.metrics.unitsPerEm);
  const face = {
    local: local.local,
    sizeAdjust,
    ascentOverride: metrics.ascent / metrics.unitsPerEm / sizeAdjust,
    descentOverride: Math.abs(metrics.descent) / metrics.unitsPerEm / sizeAdjust,
    lineGapOverride: metrics.lineGap / metrics.unitsPerEm / sizeAdjust,
  };
  const numbers = [face.sizeAdjust, face.ascentOverride, face.descentOverride, face.lineGapOverride];
  return numbers.every(Number.isFinite) && face.sizeAdjust > 0 && face.ascentOverride >= 0 && face.descentOverride >= 0 && face.lineGapOverride >= 0 ? face : undefined;
}

/**
 * What a font's family, width, character range and subset may hold. They are written into a stylesheet as they are, so
 * anything outside these (a quote, a semicolon, a brace) could break out of its rule. The check refuses it at the door,
 * and the generator skips a face that fails it, so one of the two holding is enough.
 */
export const FONT_FAMILY = /^[A-Za-z0-9][A-Za-z0-9 -]*$/;
export const FONT_SUBSET = /^[a-z0-9-]+$/;

/** The widths CSS names by keyword, as percentages. */
export const STRETCH_KEYWORDS: Readonly<Record<string, number>> = {
  'ultra-condensed': 50, 'extra-condensed': 62.5, condensed: 75, 'semi-condensed': 87.5, normal: 100,
  'semi-expanded': 112.5, expanded: 125, 'extra-expanded': 150, 'ultra-expanded': 200,
};

const STRETCH_PERCENT = /^\d+(\.\d+)?%( \d+(\.\d+)?%)?$/;

/** True for a width a font face may have: a percentage, a range of two, or a CSS width keyword. */
export function isFontStretch(value: unknown): boolean {
  return typeof value === 'string' && (STRETCH_PERCENT.test(value) || Object.hasOwn(STRETCH_KEYWORDS, value));
}

const RANGE_ITEM = /^U\+(?:[0-9A-Fa-f]{1,6}(?:-[0-9A-Fa-f]{1,6})?|(?=[0-9A-Fa-f?]{1,6}$)[0-9A-Fa-f]*\?+)$/;

/** True for a list of `U+hex`, `U+hex-hex` and `U+hex?` wildcards, separated by commas. */
export function isUnicodeRange(value: unknown): boolean {
  return typeof value === 'string' && value.split(',').every(item => RANGE_ITEM.test(item.trim()));
}

/** True when everything a face writes into a stylesheet is safe: its file name, weight, style, width, character range and subset. */
export function isSafeFace(face: FontFace): boolean {
  return (
    /^[0-9a-f]{64}$/.test(face.file) &&
    /^\d+(\.\d+)?( \d+(\.\d+)?)?$/.test(face.weight) &&
    (face.style === 'normal' || face.style === 'italic') &&
    (face.stretch === undefined || isFontStretch(face.stretch)) &&
    (face.unicodeRange === undefined || isUnicodeRange(face.unicodeRange)) &&
    (face.subset === undefined || FONT_SUBSET.test(face.subset))
  );
}
