import { BREAKPOINT_NAMES } from '@inregister/definition/responsive';

/**
 * How many of twelve columns each item of `ir-columns` takes, in order, starting again after the last (0208). Each item is
 * written as `8`, or `2+6` for six columns after two empty ones, and may change by screen size, its parts joined by commas:
 * `12,md:8,lg:2+4`. The order of the items is never changed, so it is read and tabbed through as it is seen.
 */
export interface Span {
  readonly offset: number;
  readonly span: number;
}

const SIZES = ['', ...BREAKPOINT_NAMES] as const;

/** One part, such as `6` or `2+6`. Nothing when it does not fit in twelve columns. */
function part(text: string): Span | undefined {
  const found = /^(?:(\d{1,2})\+)?(\d{1,2})$/.exec(text);
  if (found === null) return undefined;
  const offset = Number(found[1] ?? 0);
  const span = Number(found[2]);
  return span >= 1 && offset + span <= 12 ? { offset, span } : undefined;
}

/** Each item of the pattern, with its span at every screen size from the smallest up. Nothing when any of it cannot be read. */
export function readSpans(text: string): readonly (readonly Span[])[] | undefined {
  const items = text.trim().split(/\s+/).map(item => {
    const named = new Map<string, Span>();
    for (const one of item.split(',')) {
      const [size, value] = one.includes(':') ? (one.split(':', 2) as [string, string]) : ['', one];
      const span = part(value);
      if (span === undefined || !(SIZES as readonly string[]).includes(size)) return undefined;
      named.set(size, span);
    }
    let last: Span = { offset: 0, span: 12 };
    return SIZES.map(size => (last = named.get(size) ?? last));
  });
  return items.every(item => item !== undefined) && items.length > 0 ? (items as Span[][]) : undefined;
}

/**
 * The `grid-area` of each of `count` items at each screen size. With no offset anywhere the grid places them itself. With one,
 * the rows are counted here, as the columns a row has left say where the next item goes.
 */
export function areas(pattern: readonly (readonly Span[])[], rows: readonly number[], count: number): string[][] {
  const offsets = pattern.some(item => item.some(one => one.offset > 0));
  const out: string[][] = Array.from({ length: count }, () => []);
  SIZES.forEach((_, size) => {
    let at = 0;
    let row = 1;
    for (let index = 0; index < count; index += 1) {
      const { offset, span } = pattern[index % pattern.length]![size]!;
      const tall = rows[index % Math.max(1, rows.length)] ?? 1;
      if (!offsets) {
        out[index]!.push(`auto / auto / span ${tall} / span ${span}`);
        continue;
      }
      if (at + offset + span > 12) {
        at = 0;
        row += 1;
      }
      out[index]!.push(`${row} / ${at + offset + 1} / span 1 / span ${span}`);
      at += offset + span;
    }
  });
  return out;
}

/** The variable each screen size reads, smallest first. */
export const CELLS: readonly string[] = SIZES.map(size => (size === '' ? '--ir-cell' : `--ir-cell-${size}`));
