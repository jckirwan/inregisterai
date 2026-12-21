import { isSitePath } from './address.ts';

/** The most pages a list may say it has. More than this is a mistake, and draws no links. */
const MOST_PAGES = 1_000_000;
/** Refused addresses already said on the console, so one wrong bound value is said once, not on every draw. */
const said = new Set<string>();
/** The most refused addresses kept and said, so a stream of different bad values cannot grow memory or flood the console. */
const MOST_SAID = 50;
import type { HelperName } from '../../../generated/contract/names.ts';

/** The code behind one named helper: the value it is passed, and its args. It must be pure. */
export type HelperCode = (value: unknown, args: Readonly<Record<string, unknown>>) => unknown;

/** Plain data only: the same text, number or yes/no, or lists and groups that hold the same things. */
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const left = a as Readonly<Record<string, unknown>>;
  const right = b as Readonly<Record<string, unknown>>;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length && keys.every(key => Object.hasOwn(right, key) && same(left[key], right[key]));
}

/** A part of `join`: words as they are, a number as its digits, anything else as nothing. */
const words = (value: unknown): string => (typeof value === 'string' ? value.trim() : typeof value === 'number' && Number.isFinite(value) ? String(value) : '');

/** The pages of a long list: the runs of page numbers that are drawn, and whether a gap sits before and after the middle run. */
function pageRuns(current: number, count: number): { first: number[]; middle: number[]; last: number[]; gapStart: boolean; gapEnd: boolean } {
  const range = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index);
  // Seven places once there are more pages than that, so the row keeps its width as the person moves.
  if (count <= 7) return { first: range(1, count), middle: [], last: [], gapStart: false, gapEnd: false };
  if (current <= 4) return { first: range(1, 5), middle: [], last: [count], gapStart: false, gapEnd: true };
  if (current >= count - 3) return { first: [1], middle: [], last: range(count - 4, count), gapStart: true, gapEnd: false };
  return { first: [1], middle: [current - 1, current, current + 1], last: [count], gapStart: true, gapEnd: true };
}

/**
 * The web's code for every helper the definition names.
 *
 * The definition holds each helper's name, shapes and worked cases (`helpers.json`).
 * `satisfies` makes a helper with no code here a type error, and the test runs every worked case against this code.
 */
export const HELPERS = {
  equals: (value, args) => same(value, args['to']),
  // The same hash on every platform: multiply by 31 and add each character's code, in 32 bits, then take the remainder of 8.
  'tone-for': value => {
    let hash = 0;
    for (const character of String(value)) hash = (Math.imul(hash, 31) + (character.codePointAt(0) ?? 0)) >>> 0;
    return `data-${(hash % 8) + 1}`;
  },
  // Left out (nothing, or no value at all) or empty words give the other value; any other value, even 0 or false, is kept.
  or: (value, args) => (value === undefined || value === null || value === '' ? args['else'] : value),
  // The same as `equals`, then one of two values.
  match: (value, args) => (same(value, args['to']) ? args['then'] : args['else']),
  // Words and numbers with a space between them; a part left out or empty is skipped.
  join: (value, args) => [value, args['with'], args['then'], args['last']].map(words).filter(part => part !== '').join(' '),
  // Places count from 1. A place outside the list leaves it as it was.
  moved: (value, args) => {
    const list = Array.isArray(value) ? [...(value as unknown[])] : [];
    const from = Number(args['from']) - 1;
    const to = Number(args['to']) - 1;
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
    const [item] = list.splice(from, 1);
    list.splice(to, 0, item);
    return list;
  },
  // Items whose key is in `by`, in that order, then the rest in their own order.
  ordered: (value, args) => {
    const list = Array.isArray(value) ? (value as unknown[]) : [];
    const by = Array.isArray(args['by']) ? (args['by'] as unknown[]).map(String) : [];
    const keyOf = (item: unknown): string | undefined => (typeof item === 'object' && item !== null && 'key' in item ? String((item as { key: unknown }).key) : undefined);
    const placed = [...new Set(by)].flatMap(key => list.filter(item => keyOf(item) === key).slice(0, 1));
    return [...placed, ...list.filter(item => !placed.includes(item))];
  },
  // The page links of a long list: one part at a time, from the place of the page shown and the number of pages.
  'page-window': (value, args) => {
    // Only a whole number of pages, up to a cap: Infinity, 1e308, NaN, a negative or a fraction draws no links.
    const wanted = typeof args['count'] === 'number' || typeof args['count'] === 'string' ? Number(args['count']) : Number.NaN;
    const count = Number.isSafeInteger(wanted) && wanted >= 1 && wanted <= MOST_PAGES ? wanted : 0;
    const asked = typeof value === 'number' || typeof value === 'string' ? Number(value) : Number.NaN;
    const current = count === 0 ? 0 : Math.min(count, Math.max(1, Number.isSafeInteger(asked) ? asked : 1));
    // Only a path on this site: a script, data or another site's address draws no links at all.
    const base = typeof args['to'] === 'string' && isSitePath(args['to']) ? args['to'] : undefined;
    if (base === undefined) {
      const refused = String(args['to']).slice(0, 80);
      if (said.size < MOST_SAID && !said.has(refused)) {
        said.add(refused);
        console.warn(`InRegisterAi: page-window left out the address ${JSON.stringify(refused)}. Only a path on this site, starting with one /, is used.`);
      }
      return [];
    }
    // The label is the number itself: the page shows it through a formatter, so a language with its own digits writes them (0067).
    const link = (page: number): { key: string; label: number; to: string } => ({ key: String(page), label: page, to: `${base}${page}` });
    const runs = pageRuns(current, count);
    switch (args['part']) {
      case 'first':
        return runs.first.map(link);
      case 'middle':
        return runs.middle.map(link);
      case 'last':
        return runs.last.map(link);
      case 'gap-start':
        return runs.gapStart ? [{ key: 'gap-start' }] : [];
      case 'gap-end':
        return runs.gapEnd ? [{ key: 'gap-end' }] : [];
      case 'previous':
        return current > 1 ? [{ key: 'previous', to: `${base}${current - 1}` }] : [];
      case 'next':
        return current > 0 && current < count ? [{ key: 'next', to: `${base}${current + 1}` }] : [];
      // At an end the way on is not there, but its place can be: the previous before page 1 and the next after the last page.
      case 'previous-off':
        return current === 1 ? [{ key: 'previous-off' }] : [];
      case 'next-off':
        return current > 0 && current === count ? [{ key: 'next-off' }] : [];
      default:
        return [];
    }
  },
} as const satisfies Readonly<Record<HelperName, HelperCode>>;

/** Passes a value through a named helper. A name with no code is a mistake the check should have caught. */
export function runHelper(name: string, value: unknown, args: Readonly<Record<string, unknown>>): unknown {
  const code: HelperCode | undefined = Object.hasOwn(HELPERS, name) ? HELPERS[name as HelperName] : undefined;
  if (code === undefined) throw new Error(`There is no helper named "${name}".`);
  return code(value, args);
}
