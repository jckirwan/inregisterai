/** The helpers of a long list shown a page at a time (0284). */
import { isSitePath } from '../address.ts';
import { spend } from '../work.ts';
import { asNumber, keyOf, listOf, nameOf, sayOnce, sortedTree, words, type HelperCode } from './parts.ts';

/** The most pages a list may say it has. More than this is a mistake, and draws no links. */
const MOST_PAGES = 1_000_000;

/** The most links the `all` part of page-window writes. */
const MOST_ALL = 500;

/** How many items are on a page: a whole number above 0, else 0, which is every item on one page. */
const pageSize = (size: unknown): number => {
  const wanted = typeof size === 'number' || typeof size === 'string' ? Number(size) : Number.NaN;
  return Number.isSafeInteger(wanted) && wanted > 0 ? wanted : 0;
};

/** The pages of a long list: the runs of page numbers that are drawn, and whether a gap sits before and after the middle run. */
function pageRuns(current: number, count: number, run: 4 | 5): { first: number[]; middle: number[]; last: number[]; gapStart: boolean; gapEnd: boolean } {
  const range = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index);
  // `run` is how many pages an end shows. With five there are seven places once there are more pages than that, so the row
  // keeps its width as the person moves. With four every page is shown up to five.
  if (count <= (run === 5 ? 7 : 5)) return { first: range(1, count), middle: [], last: [], gapStart: false, gapEnd: false };
  if (current < run) return { first: range(1, run), middle: [], last: [count], gapStart: false, gapEnd: true };
  if (current > count - run + 1) return { first: [1], middle: [], last: range(count - run + 1, count), gapStart: true, gapEnd: false };
  return { first: [1], middle: [current - 1, current, current + 1], last: [count], gapStart: true, gapEnd: true };
}

/** The most pages `siblings` or `boundaries` may ask for beside a page or at an end. */
const MOST_BESIDE = 10;

/** As `pageRuns`, with so many pages beside the one shown and so many at each end (0211). The row keeps its width as the person moves. */
function pageRunsBy(current: number, count: number, siblings: number, ends: number): ReturnType<typeof pageRuns> {
  const range = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index);
  const from = Math.max(Math.min(current - siblings, count - ends - siblings * 2 - 1), ends + 2);
  const to = Math.min(Math.max(current + siblings, ends + siblings * 2 + 2), count - ends - 1);
  const gapStart = from > ends + 2;
  const gapEnd = to < count - ends - 1;
  // Where only one page would be left out, the page itself is drawn and not a gap.
  const middle = new Set([...(gapStart ? [] : [ends + 1]), ...range(from, to), ...(gapEnd ? [] : [count - ends])]);
  return {
    first: range(1, Math.min(ends, count)),
    middle: [...middle].filter(page => page > ends && page <= count - ends).sort((one, other) => one - other),
    last: range(Math.max(count - ends + 1, ends + 1), count),
    gapStart,
    gapEnd,
  };
}

/** A count of pages a setting asks for, from 0 to `MOST_BESIDE`, or 1 when it is left out. */
const beside = (value: unknown): number => (value === undefined || value === null ? 1 : Math.min(MOST_BESIDE, Math.max(0, Math.trunc(asNumber(value)) || 0)));


/** Each by its name. */
export const HELPERS = {
  'page-window': (value, args) => {
    // Only a whole number of pages, up to a cap: Infinity, 1e308, NaN, a negative or a fraction draws no links.
    const wanted = typeof args['count'] === 'number' || typeof args['count'] === 'string' ? Number(args['count']) : Number.NaN;
    const count = Number.isSafeInteger(wanted) && wanted >= 1 && wanted <= MOST_PAGES ? wanted : 0;
    const asked = typeof value === 'number' || typeof value === 'string' ? Number(value) : Number.NaN;
    const current = count === 0 ? 0 : Math.min(count, Math.max(1, Number.isSafeInteger(asked) ? asked : 1));
    // Only a path on this site: a script, data or another site's address draws no links at all.
    const base = typeof args['to'] === 'string' && isSitePath(args['to']) ? args['to'] : undefined;
    if (base === undefined) {
      sayOnce('page-window was handed an address it cannot use, so it draws no links. Only a path on this site, starting with one /, is used.', 'warn');
      return [];
    }
    spend(8 * base.length);
    // The label is the number itself: the page shows it through a formatter, so a language with its own digits writes them (0067).
    const link = (page: number): { key: string; label: number; page: number; to: string } => ({ key: String(page), label: page, page, to: `${base}${page}` });
    // A setting a composition leaves out may arrive as nothing at all, so both count as not given.
    const sized = (args['siblings'] ?? null) !== null || (args['boundaries'] ?? null) !== null;
    const runs = sized && count > 0 ? pageRunsBy(current, count, beside(args['siblings']), beside(args['boundaries'])) : pageRuns(current, count, asNumber(args['run']) === 4 ? 4 : 5);
    switch (args['part']) {
      // Every page, for a row that leaves none out (0275). A row of thousands of links is no use to anyone, so it is capped.
      case 'all':
        return Array.from({ length: Math.min(count, MOST_ALL) }, (_, at) => link(at + 1));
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
        return current > 1 ? [{ key: 'previous', page: current - 1, to: `${base}${current - 1}` }] : [];
      case 'next':
        return current > 0 && current < count ? [{ key: 'next', page: current + 1, to: `${base}${current + 1}` }] : [];
      // At an end the way on is not there, but its place can be: the previous before page 1 and the next after the last page.
      case 'previous-off':
        return current === 1 ? [{ key: 'previous-off' }] : [];
      case 'next-off':
        return current > 0 && current === count ? [{ key: 'next-off' }] : [];
      default:
        return [];
    }
  },
  // A grid's rows: by one column (numbers as numbers, words by their letters, ties in their order), then one page of them.
  'grid-rows': (value, args) => {
    const rows = [...listOf(value)];
    const columns = listOf(args['columns']);
    const by = nameOf(args['by'] ?? '');
    const at = by === '' ? -1 : columns.findIndex(column => keyOf(column) === by);
    const turn = args['direction'] === 'ascending' ? 1 : args['direction'] === 'descending' ? -1 : 0;
    const cell = (row: unknown): unknown => (typeof row === 'object' && row !== null && Array.isArray((row as { cells?: unknown }).cells) ? (row as { cells: unknown[] }).cells[at] : undefined);
    const compare = (a: unknown, b: unknown): number => {
      spend(4);
      if (typeof a === 'number' && typeof b === 'number') return a - b;
      const left = words(a);
      const right = words(b);
      return left < right ? -1 : left > right ? 1 : 0;
    };
    const level = nameOf(args['level'] ?? '');
    const sorting = (one: unknown, other: unknown): number => turn * compare(cell(one), cell(other));
    const ordered =
      at < 0 || turn === 0
        ? rows
        : level !== ''
          ? sortedTree(rows, level, sorting)
          : rows.map((row, index) => ({ row, index })).sort((a, b) => sorting(a.row, b.row) || a.index - b.index).map(one => one.row);
    const size = pageSize(args['size']);
    const pages = size === 0 ? 1 : Math.max(1, Math.ceil(ordered.length / size));
    const page = Math.min(pages, Math.max(1, Math.trunc(asNumber(args['page'])) || 1));
    const shown = size === 0 ? ordered : ordered.slice((page - 1) * size, page * size);
    switch (args['part']) {
      case 'rows':
        return shown;
      case 'keys':
        return shown.flatMap(row => (keyOf(row) === undefined ? [] : [keyOf(row) as string]));
      default:
        return [];
    }
  },
  'grid-pages': (value, args) => {
    const rows = Array.isArray(value) ? (value as unknown[]) : [];
    const size = pageSize(args['size']);
    return size === 0 ? 1 : Math.max(1, Math.ceil(rows.length / size));
  },
  // The first or last record a page shows, for a line such as "11-20 of 95". Both are 0 when there is nothing to show.
  'page-range': (value, args) => {
    const size = pageSize(args['size']);
    const total = Math.max(0, Math.trunc(asNumber(args['total'])) || 0);
    const last = args['end'] === 'last';
    if (total === 0) return 0;
    if (size === 0) return last ? total : 1;
    const page = Math.min(Math.max(1, Math.trunc(asNumber(value)) || 1), Math.ceil(total / size));
    return last ? Math.min(total, page * size) : (page - 1) * size + 1;
  },
  // Held between page 1 and the last; a page that is not a number is page 1.
  'page-step': (value, args) => {
    const count = Math.max(1, Math.trunc(asNumber(args['count'])) || 1);
    const from = Math.trunc(asNumber(value)) || 1;
    return Math.min(count, Math.max(1, from + (Math.trunc(asNumber(args['by'])) || 0)));
  },
  'place-of': (value, args) => {
    if (value === '' || value === undefined || value === null) return 0;
    const at = listOf(args['in']).findIndex(item => keyOf(item) === nameOf(value));
    return at < 0 ? 0 : at + 1 + Math.max(0, Math.trunc(asNumber(args['after'])) || 0);
  },
} as const satisfies Readonly<Record<string, HelperCode>>;
