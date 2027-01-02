import { MOST_BRAND_VALUE, MOST_DEEP, MOST_FOLLOWED } from './brand.ts';
import { parseColour } from './measure.ts';
import { ownValue } from './own.ts';
import { stepSetting } from './scales.ts';
import { FONT_SYNTHESIS } from './fonts.ts';
import type { Definition, KindRule, Scale, SettingKind, Tokens } from './types.ts';

/**
 * The kind of value each optional brand setting takes (0129). A kind is a small grammar. A value that does not fit it is
 * refused at the door (IR536), and a setting with no kind is refused too (IR537).
 */

/** Which kinds are measured, and so need a least and a most, or a scale. */
const BOUNDED: Readonly<Record<SettingKind, boolean>> = {
  length: true,
  'length-or-share': true,
  margin: true,
  time: true,
  number: true,
  weight: true,
  tracking: true,
  share: true,
  angle: true,
  shadow: false,
  colour: false,
  easing: false,
  keyword: false,
  font: false,
  stretch: false,
  place: false,
  extent: false,
  gradient: false,
  image: false,
  'icon-set': false,
  synthesis: false,
};

export const SETTING_KINDS = Object.keys(BOUNDED) as readonly SettingKind[];

/** A stretch of values a length may come to, in px, or a plain number. */
interface Span {
  readonly low: number;
  readonly high: number;
  /** False for a plain number, which only multiplies and divides a length. */
  readonly length: boolean;
}

/**
 * The px a unit may come to. A share of the screen is read over screens from 320px to 3840px wide and 240px to 2160px tall,
 * so a value that follows the screen is held at both ends.
 */
const UNITS: Readonly<Record<string, readonly [number, number]>> = {
  px: [1, 1],
  rem: [16, 16],
  em: [16, 16],
  ch: [8, 8],
  pt: [96 / 72, 96 / 72],
  mm: [96 / 25.4, 96 / 25.4],
  cm: [96 / 2.54, 96 / 2.54],
  in: [96, 96],
  vw: [3.2, 38.4],
  '%': [3.2, 38.4],
  vh: [2.4, 21.6],
  dvh: [2.4, 21.6],
  svh: [2.4, 21.6],
  lvh: [2.4, 21.6],
  dvw: [3.2, 38.4],
  vmin: [2.4, 21.6],
  vmax: [3.2, 38.4],
};

const TOKEN = /\s*(?:(\d*\.?\d+)([a-z]+|%)?|([a-z]+)\(|([()+\-*/,]))/iy;

/** Reads a length or a number, with calc(), min(), max() and clamp(). Undefined when it is not one. */
export function spanOf(value: string): Span | undefined {
  const tokens: { number?: number; unit?: string; call?: string; mark?: string }[] = [];
  const text = value.trim().toLowerCase();
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < text.length) {
    const found = TOKEN.exec(text);
    if (found === null) return undefined;
    const [, number, unit, call, mark] = found;
    if (number !== undefined) tokens.push({ number: Number(number), unit: unit ?? '' });
    else if (call !== undefined) tokens.push({ call });
    else tokens.push({ mark: mark ?? '' });
  }
  let at = 0;
  const take = (mark: string): boolean => {
    if (tokens[at]?.mark !== mark) return false;
    at += 1;
    return true;
  };
  const sum = (): Span | undefined => {
    let left = product();
    while (left !== undefined) {
      const sign = take('+') ? 1 : take('-') ? -1 : 0;
      if (sign === 0) break;
      const right = product();
      // A zero stands for a length too.
      if (right === undefined || (left.length !== right.length && !isZero(left) && !isZero(right))) return undefined;
      const [a, b] = sign === 1 ? [right.low, right.high] : [-right.high, -right.low];
      left = { low: left.low + a, high: left.high + b, length: left.length || right.length };
    }
    return left;
  };
  const product = (): Span | undefined => {
    let left = one();
    while (left !== undefined) {
      const by = take('*') ? '*' : take('/') ? '/' : '';
      if (by === '') break;
      const right = one();
      if (right === undefined || (by === '/' && (right.length || right.low === 0 || right.low !== right.high)) || (left.length && right.length)) return undefined;
      const factor = by === '/' ? [1 / right.low] : [right.low, right.high];
      const all = factor.flatMap(times => [left!.low * times, left!.high * times]);
      left = { low: Math.min(...all), high: Math.max(...all), length: left.length || right.length };
    }
    return left;
  };
  const one = (): Span | undefined => {
    if (take('-')) {
      const next = one();
      return next === undefined ? undefined : { low: -next.high, high: -next.low, length: next.length };
    }
    if (take('(')) {
      const inside = sum();
      return take(')') ? inside : undefined;
    }
    const token = tokens[at];
    at += 1;
    if (token?.number !== undefined) {
      if (token.unit === '') return { low: token.number, high: token.number, length: false };
      const per = ownValue(UNITS, token.unit ?? '');
      return per === undefined ? undefined : { low: token.number * per[0], high: token.number * per[1], length: true };
    }
    if (token?.call === undefined || !['calc', 'min', 'max', 'clamp'].includes(token.call)) return undefined;
    const parts: Span[] = [];
    do {
      const part = sum();
      if (part === undefined) return undefined;
      parts.push(part);
    } while (take(','));
    if (!take(')')) return undefined;
    const length = parts.some(part => part.length);
    if (token.call === 'calc') return parts.length === 1 ? parts[0] : undefined;
    if (token.call === 'clamp') {
      const [least, mid, most] = parts;
      if (parts.length !== 3 || least === undefined || mid === undefined || most === undefined) return undefined;
      return { low: Math.max(least.low, Math.min(mid.low, most.low)), high: Math.max(least.high, Math.min(mid.high, most.high)), length };
    }
    const pick = token.call === 'min' ? Math.min : Math.max;
    return { low: pick(...parts.map(part => part.low)), high: pick(...parts.map(part => part.high)), length };
  };
  const whole = sum();
  return at === tokens.length ? whole : undefined;
}

const isZero = (span: Span): boolean => span.low === 0 && span.high === 0;

/** A length within the least and most. A plain 0 is a length. */
function lengthWithin(value: string, least: string, most: string): boolean {
  const span = spanOf(value);
  const [low, high] = [spanOf(least), spanOf(most)];
  if (span === undefined || low === undefined || high === undefined || (!span.length && !isZero(span))) return false;
  return span.low >= low.low - 0.001 && span.high <= high.high + 0.001;
}

/** A number with one of these units, between the least and most written the same way. A plain 0 needs no unit. */
function amountWithin(value: string, least: string, most: string, units: Readonly<Record<string, number>>): boolean {
  const read = (text: string): number | undefined => {
    const found = /^(-?\d*\.?\d+)([a-z%]*)$/i.exec(text.trim());
    if (found === null) return undefined;
    if (found[2] === '' && Number(found[1]) === 0) return 0;
    const per = ownValue(units, (found[2] ?? '').toLowerCase());
    return per === undefined ? undefined : Number(found[1]) * per;
  };
  const [got, low, high] = [read(value), read(least), read(most)];
  return got !== undefined && low !== undefined && high !== undefined && got >= low && got <= high;
}

function numberWithin(value: string, least: string, most: string): boolean {
  const span = spanOf(value);
  return span !== undefined && !span.length && span.low >= Number(least) - 0.001 && span.high <= Number(most) + 0.001;
}

/** The arguments of a call, split at the commas that are not inside brackets. */
function commaParts(inside: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let at = 0; at < inside.length; at += 1) {
    if (inside[at] === '(') depth += 1;
    else if (inside[at] === ')') depth -= 1;
    else if (inside[at] === ',' && depth === 0) {
      parts.push(inside.slice(start, at).trim());
      start = at + 1;
    }
  }
  parts.push(inside.slice(start).trim());
  return parts;
}

const COLOUR_CALL = /^(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([a-z0-9\s.%,/+-]*\)$/;

/** One colour, as CSS writes it. `words` also allows `var(--name)`, for a value read before its settings are followed. */
export function isColour(value: string, words = false): boolean {
  const text = value.trim().toLowerCase();
  if (text === 'currentcolor' || parseColour(text) !== undefined || COLOUR_CALL.test(text)) return true;
  if (words && /^var\(\s*--[\w-]+\s*\)$/.test(text)) return true;
  const inside = /^color-mix\((.*)\)$/.exec(text)?.[1];
  if (inside === undefined) return false;
  const [space, ...colours] = commaParts(inside);
  return /^in [a-z0-9-]+( [a-z]+ hue)?$/.test(space ?? '') && colours.length === 2 && colours.every(one => isColour(one.replace(/\s+\d*\.?\d+%$/, ''), words));
}

/** The colour stops of a `linear-gradient(...)`, or undefined when the value is not one made of colours and places only. */
export function gradientStops(value: string): string[] | undefined {
  const inside = /^linear-gradient\((.*)\)$/s.exec(value.trim())?.[1];
  if (inside === undefined) return undefined;
  const parts = commaParts(inside);
  if (/^(to (left|right|top|bottom)( (left|right|top|bottom))?|-?\d*\.?\d+(deg|turn|rad|grad))$/.test(parts[0] ?? '')) parts.shift();
  const stops = parts.map(part => part.replace(/(\s+-?\d*\.?\d+%){1,2}$/, ''));
  return stops.length >= 2 && stops.every(stop => isColour(stop, true)) ? stops : undefined;
}

/** A card's border picture: a registered image's name, then how it is cut and repeated. */
export interface BorderImage {
  readonly image: string;
  /** What follows the name, written after the address as it is. */
  readonly rest: string;
}

const BORDER_IMAGE = /^([a-z0-9]+(?:-[a-z0-9]+)*)((?:\s+\d*\.?\d+%?){0,4}(?:\s+fill)?(?:\s+(?:stretch|repeat|round|space)){0,2})$/;

export function borderImage(value: string): BorderImage | undefined {
  const found = BORDER_IMAGE.exec(value.trim());
  return found === null || found[1] === 'none' ? undefined : { image: found[1] as string, rest: (found[2] ?? '').trim() };
}

const PLACE_PART = /^(left|center|right|top|bottom|0|-?\d*\.?\d+(%|px|rem|em|vw|vh|vmin|vmax|dvh|svh|lvh))$/;
const SIZE_PART = /^(0|\d*\.?\d+(px|rem|em|vw|vh|vmin|vmax|dvh|svh|lvh))$/;

/** A position, such as `20% 0%` or `right top`. */
export function isPlace(value: string): boolean {
  const parts = value.trim().split(/\s+/);
  return parts.length <= 2 && parts.every(part => PLACE_PART.test(part));
}

/** One length (a circle), or two lengths or percentages (an ellipse, across then down). */
export function isExtent(value: string): boolean {
  const parts = value.trim().split(/\s+/);
  if (parts.length === 1) return SIZE_PART.test(parts[0] ?? '');
  return parts.length === 2 && parts.every(part => SIZE_PART.test(part) || /^\d*\.?\d+%$/.test(part));
}

const EASING = /^(linear|ease|ease-in|ease-out|ease-in-out|step-start|step-end|steps\(\s*\d+\s*(,\s*(start|end|jump-start|jump-end|jump-none|jump-both)\s*)?\))$/;
const BEZIER = /^cubic-bezier\(\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*\)$/;

function isEasing(value: string): boolean {
  if (EASING.test(value)) return true;
  const found = BEZIER.exec(value);
  if (found === null) return false;
  const [x1, y1, x2, y2] = found.slice(1).map(Number) as [number, number, number, number];
  return [x1, x2].every(x => x >= 0 && x <= 1) && [y1, y2].every(y => y >= -2 && y <= 3);
}

const FAMILY = /^("[^"]*"|'[^']*'|-?[A-Za-z][\w-]*( [A-Za-z][\w-]*)*)$/;
const STRETCH_WORD = /^(normal|(ultra-|extra-|semi-)?(condensed|expanded))$/;

/** The colour of a shadow, at either end of it, and its two to four lengths. */
function isShadow(value: string): boolean {
  if (value === 'none') return true;
  return commaParts(value).every(layer => {
    const words: string[] = [];
    let depth = 0;
    let word = '';
    for (const char of layer) {
      if (char === '(') depth += 1;
      else if (char === ')') depth -= 1;
      if (depth === 0 && /\s/.test(char)) {
        if (word !== '') words.push(word);
        word = '';
      } else word += char;
    }
    if (word !== '') words.push(word);
    const inset = words.indexOf('inset');
    if (inset !== -1) words.splice(inset, 1);
    const isLength = (one: string): boolean => spanOf(one) !== undefined && (spanOf(one)!.length || isZero(spanOf(one)!));
    const colours = words.filter(one => !isLength(one));
    // The colour comes before the lengths or after them, never between.
    if (colours.length > 1 || (colours.length === 1 && (!isColour(colours[0]!) || (words[0] !== colours[0] && words.at(-1) !== colours[0])))) return false;
    const lengths = words.length - colours.length;
    return lengths >= 2 && lengths <= 4;
  });
}

/** The settings one step of a scale reads: its own, each with a suffix where steps are groups, and those its floors name. */
export function stepReads(scale: Scale, step: string | number): string[] {
  const own = stepSetting(scale, step);
  const named = (scale.floors ?? []).flatMap(floor => [floor.text ?? '{setting}', floor.on].filter(one => one.includes('{setting}')).map(one => one.replaceAll('{setting}', () => own)));
  return [...new Set([...(scale.suffixes ?? ['']).map(suffix => `${own}${suffix}`), ...named])];
}

/**
 * Every setting that is held, and each rule it is held to: the kind of each scale whose steps read it, or else what its
 * optional entry says, or else what `kinds.json` says. A value must fit every rule.
 */
export function heldKinds(definition: Definition): Map<string, KindRule[]> {
  const held = new Map<string, KindRule[]>();
  for (const scale of Object.values(definition.scales)) {
    if (scale.kind === undefined || kindFault(scale, definition, true) !== undefined) continue;
    const { kind, least, most, values } = scale;
    const rule: KindRule = { kind, ...(least === undefined ? {} : { least }), ...(most === undefined ? {} : { most }), ...(values === undefined ? {} : { values }) };
    for (const name of scale.steps.flatMap(step => stepReads(scale, step))) {
      const rules = held.get(name) ?? [];
      if (!rules.some(one => JSON.stringify(one) === JSON.stringify(rule))) held.set(name, [...rules, rule]);
    }
  }
  for (const [name, setting] of Object.entries(definition.optionalSettings)) {
    if (!held.has(name) && kindFault(setting, definition) === undefined) held.set(name, [setting]);
  }
  for (const [name, rule] of Object.entries(definition.settingKinds ?? {})) {
    if (!held.has(name) && kindFault(rule, definition, true) === undefined) held.set(name, [rule]);
  }
  for (const scale of Object.values(definition.scales)) {
    for (const [template, like] of Object.entries(scale.companions ?? {})) {
      const rules = held.get(like);
      if (rules === undefined) continue;
      for (const step of scale.steps) {
        const name = template.replace('{step}', () => String(step));
        if (!held.has(name)) held.set(name, rules);
      }
    }
  }
  return held;
}

/**
 * What is wrong with a description of a kind, or undefined when it is whole. An optional shadow names a step of the shadow
 * scale. A scale's steps and a setting of `kinds.json` (`typed`) may be a shadow itself.
 */
export function kindFault(setting: KindRule, definition: Definition, typed = false): string | undefined {
  const { kind, scale, least, most, step, values } = setting;
  if (kind === undefined) return 'says no kind';
  if (!Object.hasOwn(BOUNDED, kind)) return `says the kind "${String(kind)}", which is not one`;
  if (scale !== undefined && !Object.hasOwn(definition.scales, scale)) return `names the scale "${scale}", which is not one`;
  if (kind === 'shadow' && scale === undefined && !typed) return 'is a shadow and names no scale';
  if (kind === 'keyword' && (values === undefined || values.length === 0)) return 'is a keyword and lists no values';
  if (step !== undefined) {
    if (kind !== 'length' && kind !== 'length-or-share') return 'has a step and is not a length';
    if (scale !== undefined) return 'names a scale and a step, and takes only one of them';
    if ((stepSize(step) ?? 0) <= 0) return `has the step "${step}", which is not a length over 0 in a fixed unit`;
  }
  if (!BOUNDED[kind] || scale !== undefined) return undefined;
  if (least === undefined || most === undefined) return `is a ${kind} and says no least and most, and no scale`;
  return spanOrAmount(least) && spanOrAmount(most) ? undefined : 'has a least or a most that is not an amount';
}

const spanOrAmount = (text: string): boolean => /^-?\d*\.?\d+[a-z%]*$/.test(text);

/** Whether a value, with every `var()` followed, fits the kind. */
function fits(value: string, setting: KindRule, definition: Definition): boolean {
  const text = value.trim();
  const least = setting.least ?? '';
  const most = setting.most ?? '';
  const percent = { '%': 1 };
  switch (setting.kind) {
    case 'length':
      return lengthWithin(text, least, most);
    case 'length-or-share':
      return amountWithin(text, '0%', '100%', percent) || lengthWithin(text, least, most);
    case 'margin': {
      const parts = text.split(/\s+/);
      return parts.length <= 4 && parts.every(part => lengthWithin(part, least, most));
    }
    case 'time':
      return amountWithin(text, least, most, { ms: 1, s: 1000 });
    case 'number':
    case 'weight':
      return numberWithin(text, least, most);
    case 'tracking':
      return amountWithin(text, least, most, { em: 1 });
    case 'share':
      return amountWithin(text, least, most, percent);
    case 'angle':
      return amountWithin(text, least, most, { deg: 1 });
    case 'shadow':
      return isShadow(text);
    case 'colour':
      return isColour(text);
    case 'easing':
      return isEasing(text);
    case 'keyword':
      return false;
    case 'font':
      return commaParts(text).every(one => FAMILY.test(one));
    case 'stretch':
      return STRETCH_WORD.test(text) || amountWithin(text, '50%', '200%', percent);
    case 'place':
      return isPlace(text);
    case 'extent':
      return isExtent(text);
    case 'gradient':
      return gradientStops(text) !== undefined;
    case 'image': {
      const read = borderImage(text);
      return read !== undefined && Object.hasOwn(definition.images, read.image);
    }
    case 'icon-set':
      return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(text);
    case 'synthesis':
      return FONT_SYNTHESIS.test(text);
    default:
      return false;
  }
}

/** Whether a value is a step of the scale, itself or through the settings it points at, such as `var(--card-shadow)`. */
function isStep(value: string, scaleName: string, definition: Definition, tokens: Tokens, seen: readonly string[] = []): boolean {
  const scale = ownValue(definition.scales, scaleName);
  if (scale === undefined) return false;
  if (scaleName === 'space' && /^0(px|rem|em)?$/.test(value.trim())) return true;
  const target = /^var\(\s*(--[\w-]+)\s*\)$/.exec(value.trim())?.[1];
  if (target === undefined) return false;
  if (scale.steps.some(step => stepSetting(scale, step) === target)) return true;
  const next = ownValue(tokens, target) ?? ownValue(definition.sharedTokens, target);
  return next !== undefined && seen.length <= MOST_DEEP && !seen.includes(target) && isStep(next, scaleName, definition, tokens, [...seen, target]);
}

/**
 * A value with every `var()` followed, a fallback too: `var(--a, 4px)` is `--a` where it is set, and 4px where it is not.
 * `undefined` when a pointer with no fallback leads nowhere, or round in a circle. `null` when it grows past what a value
 * may be, or is followed through more pointers than one value may be (`left`).
 */
function follow(value: string, tokens: Tokens, shared: Tokens, left: { count: number }, seen: readonly string[] = []): string | undefined | null {
  if (value.length > MOST_BRAND_VALUE || seen.length > MOST_DEEP) return null;
  const at = value.indexOf('var(');
  if (at === -1) return value;
  left.count -= 1;
  if (left.count < 0) return null;
  let depth = 0;
  let end = at + 3;
  for (; end < value.length; end += 1) {
    if (value[end] === '(') depth += 1;
    else if (value[end] === ')' && (depth -= 1) === 0) break;
  }
  const [name = '', ...fallback] = commaParts(value.slice(at + 4, end));
  if (seen.includes(name)) return undefined;
  const set = ownValue(tokens, name) ?? ownValue(shared, name);
  const inner = set !== undefined ? follow(set, tokens, shared, left, [...seen, name]) : fallback.length > 0 ? follow(fallback.join(', '), tokens, shared, left, seen) : undefined;
  if (typeof inner !== 'string') return inner;
  const rest = follow(value.slice(end + 1), tokens, shared, left, seen);
  if (typeof rest !== 'string') return rest;
  return at + inner.length + rest.length > MOST_BRAND_VALUE ? null : `${value.slice(0, at)}${inner}${rest}`;
}

/**
 * A value with every `var()` followed, a fallback too, within the limits a brand value is held to: `null` past them, `undefined`
 * where a pointer leads nowhere.
 */
export function followValue(value: string, tokens: Tokens, shared: Tokens): string | undefined | null {
  return follow(value, tokens, shared, { count: MOST_FOLLOWED });
}

/**
 * Whether one brand may write this value under this rule. The setting's default, where it has one, is always taken. A value
 * whose pointers lead nowhere is left to the rules about pointers (IR503, IR504). One that is too long, as written or with
 * its pointers followed, is never taken.
 */
export function settingTakes(rule: KindRule, value: string, definition: Definition, tokens: Tokens, fallback?: string): boolean {
  if (value.length > MOST_BRAND_VALUE) return false;
  const text = value.trim();
  const taken = (one: string): boolean => one === fallback?.trim() || rule.values?.includes(one) === true;
  if (taken(text)) return true;
  if (rule.scale !== undefined) return isStep(text, rule.scale, definition, tokens);
  if (!text.includes('var(')) return fits(text, rule, definition);
  const resolved = follow(text, tokens, definition.sharedTokens, { count: MOST_FOLLOWED });
  if (resolved === null) return false;
  return resolved === undefined || taken(resolved.trim()) || fits(resolved, rule, definition);
}

/** Units a length is typed in that come to the same px everywhere. `em`, `ch` and a share of the screen do not, so no step holds them. */
const TYPED = /(?<![\w.])(\d*\.?\d+)(px|rem|pt|mm|cm|in)\b/gi;

/** A length in a fixed unit, in px, or undefined when it is not one. */
function stepSize(text: string): number | undefined {
  const found = [...text.trim().matchAll(TYPED)];
  const [whole, amount, unit] = found[0] ?? [];
  return found.length === 1 && whole === text.trim() ? Number(amount) * (ownValue(UNITS, (unit ?? '').toLowerCase())?.[0] ?? 0) : undefined;
}

/** A length typed between two steps, and the steps either side of it, in the unit it is typed in. */
export interface OffStep {
  readonly typed: string;
  readonly near: readonly [string, string];
}

/**
 * The first length typed in a value that is not a whole number of the rule's steps (0138), or undefined. Only what is typed
 * is read: `var(--space-2)` is held where that setting is written. The setting's default is always taken.
 */
export function offStep(rule: KindRule, value: string, fallback?: string): OffStep | undefined {
  const size = rule.step === undefined ? undefined : stepSize(rule.step);
  if (size === undefined || size <= 0 || value.length > MOST_BRAND_VALUE || value.trim() === fallback?.trim()) return undefined;
  for (const [typed, amount, unit] of value.replace(/--[\w-]+/g, '').matchAll(TYPED)) {
    const per = ownValue(UNITS, (unit ?? '').toLowerCase())?.[0] ?? 1;
    const steps = (Number(amount) * per) / size;
    if (Math.abs(steps - Math.round(steps)) < 0.001) continue;
    const written = (count: number): string => `${Number(((count * size) / per).toFixed(4))}${unit}`;
    return { typed, near: [written(Math.floor(steps)), written(Math.ceil(steps))] };
  }
  return undefined;
}

/** What the kind takes, in words, for the fix. */
export function kindWords(setting: KindRule, definition: Definition): string {
  const { kind, scale, least, most, step, values } = setting;
  const also = values === undefined || values.length === 0 || kind === 'keyword' ? '' : `, or ${values.join(' or ')}`;
  const range = `from ${least} to ${most}${step === undefined ? '' : `, in steps of ${step}`}`;
  if (scale !== undefined) {
    const found = ownValue(definition.scales, scale);
    const steps = found === undefined ? [] : found.steps.map(step => `var(${stepSetting(found, step)})`);
    return `a step of the ${scale} scale (${steps.join(', ')})${also}`;
  }
  const words: Record<SettingKind, string> = {
    length: `a length ${range}`,
    'length-or-share': `a share from 0% to 100%, or a length ${range}`,
    margin: `one to four lengths, each ${range}`,
    time: `a time ${range}`,
    number: `a plain number ${range}`,
    weight: `a font weight ${range}`,
    tracking: `a letter spacing in em ${range}`,
    share: `a percentage ${range}`,
    angle: `an angle ${range}`,
    shadow: 'a shadow, such as 0 2px 8px rgb(0 0 0 / 0.2), or none',
    colour: 'a colour',
    easing: 'a timing function, such as cubic-bezier(0.2, 0, 0, 1)',
    keyword: `one of ${(values ?? []).join(', ')}`,
    font: 'a font stack, such as "Archivo", system-ui, sans-serif',
    stretch: 'normal, a width keyword or a percentage from 50% to 200%',
    place: 'a place, such as 20% 0% or right top',
    extent: 'one length, or two lengths or percentages',
    gradient: 'a linear-gradient() of colours, such as linear-gradient(to right, #123a63, #2447f9)',
    image: `the name of a registered image, then how it is cut, such as frame 30 stretch${Object.keys(definition.images).length === 0 ? '' : ` (registered: ${Object.keys(definition.images).join(', ')})`}`,
    'icon-set': 'the name of an icon set',
    synthesis: 'auto, none, or a list of weight, style, small-caps and position',
  };
  return `${kind === undefined ? 'a value' : words[kind]}${also}`;
}
