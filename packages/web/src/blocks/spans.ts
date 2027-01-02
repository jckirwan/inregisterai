import { BREAKPOINT_NAMES } from '@inregister/definition/responsive';

/**
 * How many of twelve columns each item of `ir-columns` takes, in order, starting again after the last (0208). Each item is
 * written as `8`, or `2+6` for six columns after two empty ones, and may change by screen size, its parts joined by commas:
 * `12,md:8,lg:2+4`. The order of the items is never changed, so it is read and tabbed through as it is seen.
 *
 * In place of a number an item may be `auto`, as wide as what it holds, or `grow`, which shares the room the others leave (0228).
 */
export interface Span {
  readonly offset: number;
  /** Columns of twelve, or `AUTO` or `GROW`. */
  readonly span: number;
}

export const AUTO = 0;
export const GROW = -1;

const SIZES = ['', ...BREAKPOINT_NAMES] as const;

/** One part, such as `6` or `2+6`. Nothing when it does not fit in twelve columns. */
function part(text: string): Span | undefined {
  if (text === 'auto' || text === 'grow') return { offset: 0, span: text === 'auto' ? AUTO : GROW };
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

/** Whether any item is `auto` or `grow`, so the items stand in wrapping lines and not in twelve fixed columns. */
export const fills = (pattern: readonly (readonly Span[])[]): boolean => pattern.some(item => item.some(one => one.span <= 0));

/**
 * The `flex` and the room before each of `count` items at each screen size, for a pattern that `fills`. `--ir-span-gap` is the
 * gap of the line, so a number of twelfths is as wide as it is among twelve columns.
 */
export function flexes(pattern: readonly (readonly Span[])[], count: number): (readonly [string, string])[][] {
  const share = (columns: number): string => `calc((100% + var(--ir-span-gap, 0px)) * ${columns} / 12 - var(--ir-span-gap, 0px))`;
  return Array.from({ length: count }, (_, index) =>
    SIZES.map((_size, size) => {
      const { offset, span } = pattern[index % pattern.length]![size]!;
      const flex = span === GROW ? '1 1 0%' : span === AUTO ? '0 1 auto' : `0 0 ${share(span)}`;
      return [flex, offset === 0 ? '0px' : `calc((100% + var(--ir-span-gap, 0px)) * ${offset} / 12)`] as const;
    }),
  );
}

/** The variables each screen size reads for `flexes`, smallest first. */
export const FLEXES: readonly (readonly [string, string])[] = SIZES.map(size => (size === '' ? ['--ir-flex', '--ir-before'] : [`--ir-flex-${size}`, `--ir-before-${size}`]) as [string, string]);

/** The variable each screen size reads, smallest first. */
export const CELLS: readonly string[] = SIZES.map(size => (size === '' ? '--ir-cell' : `--ir-cell-${size}`));
