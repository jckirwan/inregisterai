/**
 * Code that a behaviour, a composition or the content layer now owns, found in old code by pattern:
 * overlays built by hand, key and focus handling, local UI state, and values formatted by hand.
 * Pattern based, like the rest of the scan: it reads text, so it works in every ecosystem.
 */
import type { FindingKind } from './types.ts';

/** The behaviour that does a job the code does by hand, by the name the definition gives it. */
export type BehaviourJob = 'dismiss' | 'roving-focus' | 'trap-focus';

export type HandMade =
  | { readonly kind: 'hand-rolled-overlay'; readonly offset: number; readonly what: string }
  | { readonly kind: 'hand-rolled-behaviour'; readonly offset: number; readonly what: string; readonly job: BehaviourJob }
  | { readonly kind: 'local-ui-state'; readonly offset: number; readonly what: string }
  | { readonly kind: 'hand-formatted-value'; readonly offset: number; readonly what: string; readonly use: FormatJob };

/** What a value formatted by hand is: the job a shared formatter would do in its place. */
export type FormatJob = 'number' | 'money' | 'percent' | 'duration' | 'compact' | 'ordinal' | 'list' | 'relative-time' | 'date';

export const BEHAVIOUR_KINDS: readonly FindingKind[] = ['hand-rolled-overlay', 'hand-rolled-behaviour', 'local-ui-state', 'hand-formatted-value'];

const OVERLAYS: readonly { pattern: RegExp; what: string }[] = [
  { pattern: /\bcreatePortal\s*\(/g, what: 'An overlay built by hand with a portal.' },
  { pattern: /\baria-modal\s*=/g, what: 'An overlay built by hand: a modal marked with aria-modal.' },
  { pattern: /\brole\s*=\s*\{?\s*["'](?:alert)?dialog["']/g, what: 'An overlay built by hand: an element with the dialog role.' },
  { pattern: /<dialog[\s>]/g, what: 'An overlay built by hand with a <dialog> element.' },
  { pattern: /\.showModal\s*\(/g, what: 'An overlay opened by hand with showModal.' },
];

const KEYS: readonly { pattern: RegExp; what: string; job: BehaviourJob }[] = [
  { pattern: /(?:\bkey\s*===?\s*|\bcase\s+)["'](?:Escape|Esc)["']|\bkeyCode\s*===?\s*27\b/g, what: 'The Escape key handled by hand.', job: 'dismiss' },
  { pattern: /(?:\bkey\s*===?\s*|\bcase\s+)["']Arrow(?:Up|Down|Left|Right)["']|\bkeyCode\s*===?\s*(?:37|38|39|40)\b/g, what: 'Arrow keys handled by hand.', job: 'roving-focus' },
  { pattern: /(?:\bkey\s*===?\s*|\bcase\s+)["']Tab["']|\bkeyCode\s*===?\s*9\b/g, what: 'The Tab key handled by hand to keep focus inside.', job: 'trap-focus' },
];

const STATE_WORD = /^(?:is|show|set|has)?(?:open|opened|expanded|collapsed|visible|shown|selected|active|current|tab|step|menu|modal|dialog|popover|drawer|hovered|focused|checked)(?:[A-Z]\w*)?$/i;
const SHOWS = /^(?:show|hide|toggle)[A-Z]\w*$/;

/** The text just after a match, where an `Intl` call's options say what it writes. */
const AFTER = 160;

/** What an `Intl.NumberFormat` writes, from the options that follow it. */
function numberJob(source: string, end: number): FormatJob {
  const options = source.slice(end, end + AFTER);
  if (/\bcurrency\b/.test(options)) return 'money';
  if (/['"]percent['"]/.test(options)) return 'percent';
  if (/['"]compact['"]/.test(options)) return 'compact';
  return 'number';
}

const FORMATS: readonly { pattern: RegExp; label: (match: RegExpExecArray) => string; use: (match: RegExpExecArray, source: string) => FormatJob }[] = [
  {
    pattern: /\bIntl\.(NumberFormat|DateTimeFormat|RelativeTimeFormat|ListFormat|PluralRules)\b/g,
    label: m => `Intl.${m[1] ?? ''}`,
    use: (m, source) => {
      const end = m.index + m[0].length;
      if (m[1] === 'NumberFormat') return numberJob(source, end);
      if (m[1] === 'RelativeTimeFormat') return 'relative-time';
      if (m[1] === 'ListFormat') return 'list';
      if (m[1] === 'PluralRules') return /['"]ordinal['"]/.test(source.slice(end, end + AFTER)) ? 'ordinal' : 'number';
      return 'date';
    },
  },
  { pattern: /\.toLocale(Date|Time)?String\s*\(/g, label: m => `toLocale${m[1] ?? ''}String`, use: m => (m[1] === undefined ? 'number' : 'date') },
  // Digits after the point chosen in code: the formatter's precision does it for each language.
  { pattern: /\.to(Fixed|Precision)\s*\(/g, label: m => `to${m[1] ?? ''}`, use: () => 'number' },
  // Items joined with a comma by hand: a language joins its own lists, "a, b and c" or "a, b y c".
  { pattern: /\.join\(\s*(["'`]), ?\1\s*\)/g, label: () => 'join(", ")', use: () => 'list' },
];

/** A unit joined to a value by hand, and the formatter that writes it for each language. */
const UNITS: readonly { pattern: RegExp; use: FormatJob }[] = [
  // `${share}%`, value + '%'. A percent in a style (a width, a place) is a size, not words, and is left alone.
  { pattern: /\$\{[^{}`]*\}\s?%|\+\s*["']\s?%["']/g, use: 'percent' },
  // `$${price}`, '€' + price, `${price} USD`.
  { pattern: /[$€£¥]\$\{[^{}`]*\}|["'][$€£¥]["']\s*\+|\$\{[^{}`]*\}\s?(?:USD|EUR|GBP|NZD|AUD|CAD|JPY)\b/g, use: 'money' },
  // `${hours}h ${minutes}m`, value + ' hrs', `${n} min`.
  { pattern: /\$\{[^{}`]*\}\s?(?:h|hrs?|hours?|mins?|minutes?)\b|\+\s*["']\s?(?:h|hrs?|hours?|mins?|minutes?)\s?["']/g, use: 'duration' },
  // `${n / 1000}k`, value + 'M'.
  { pattern: /\$\{[^{}`]*\}(?:k|K|M|B|bn)\b|\+\s*["'](?:k|K|M)["']/g, use: 'compact' },
  // `${place}${suffix}` from a list of English endings, or `${n}st`.
  { pattern: /\[\s*["']th["']\s*,\s*["']st["']\s*,\s*["']nd["']\s*,\s*["']rd["']|\$\{[^{}`]*\}(?:st|nd|rd|th)\b/g, use: 'ordinal' },
];

/** Style words: a percent or a unit next to one of these is a size in a style, not words a person reads. */
const STYLE_LINE = /\b(?:width|height|left|right|top|bottom|inset|margin|padding|translate[XYZ]?|basis|flexBasis|gap|transform|backgroundPosition|background-position|opacity|scale|rotate|gridTemplate\w*|clipPath|clip-path|maxWidth|maxHeight|minWidth|minHeight|max-width|max-height|min-width|min-height)\b/;

function lineAround(source: string, offset: number): string {
  const start = source.lastIndexOf('\n', offset) + 1;
  const end = source.indexOf('\n', offset);
  return source.slice(start, end === -1 ? source.length : end);
}

function every(source: string, pattern: RegExp): RegExpExecArray[] {
  const hits: RegExpExecArray[] = [];
  pattern.lastIndex = 0;
  for (let match = pattern.exec(source); match !== null; match = pattern.exec(source)) hits.push(match);
  return hits;
}

/** What the code does by hand that a behaviour, a composition or a formatter now owns. `source` has its comments blanked. */
export function findHandMade(source: string): HandMade[] {
  const found: HandMade[] = [];
  for (const { pattern, what } of OVERLAYS) for (const m of every(source, pattern)) found.push({ kind: 'hand-rolled-overlay', offset: m.index, what });
  for (const { pattern, what, job } of KEYS) for (const m of every(source, pattern)) found.push({ kind: 'hand-rolled-behaviour', offset: m.index, what, job });
  // A React state hook or a Vue ref that holds a toggle or a choice, named for what it shows.
  const state = /\bconst\s*\[\s*(\w+)\s*,\s*\w+\s*\]\s*=\s*useState(?:<[^>()]*>)?\(\s*(?:true|false|null|-?\d+|["'][\w-]*["'])?\s*\)|\bconst\s+(\w+)\s*=\s*ref\(\s*(?:true|false)\s*\)/g;
  for (const m of every(source, state)) {
    const name = m[1] ?? m[2] ?? '';
    if (STATE_WORD.test(name) || SHOWS.test(name)) {
      found.push({ kind: 'local-ui-state', offset: m.index, what: `State for what is shown or chosen, held by hand: ${name}.` });
    }
  }
  for (const { pattern, label, use } of FORMATS) for (const m of every(source, pattern)) found.push({ kind: 'hand-formatted-value', offset: m.index, what: `A value formatted by hand with ${label(m)}.`, use: use(m, source) });
  for (const { pattern, use } of UNITS) {
    for (const m of every(source, pattern)) {
      if (STYLE_LINE.test(lineAround(source, m.index))) continue;
      found.push({ kind: 'hand-formatted-value', offset: m.index, what: `A value joined to its unit by hand: ${m[0].replace(/\s+/g, ' ').slice(0, 40)}.`, use });
    }
  }
  return found;
}
