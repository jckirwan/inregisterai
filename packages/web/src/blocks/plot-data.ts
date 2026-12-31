/** The numbers of a plot (0180), with no page and no words: what each series holds, where its stacks start and the scale of an axis. */

export const KINDS = ['bar', 'line', 'area', 'point'] as const;
export type MarkKind = (typeof KINDS)[number];

/** One series as the page writes it: the field its values are in, and how they are drawn. */
export interface Series {
  readonly value: string;
  readonly kind: MarkKind;
  /** The data colour, 1 to 8. */
  readonly colour: number;
  readonly axis: 'start' | 'end';
  readonly stack: string;
  /** The field a bar or an area starts at, for a range. Empty, it starts at nought. */
  readonly from: string;
  /** The field that sets how large each point is. */
  readonly size: string;
}

export type Row = Readonly<Record<string, unknown>>;

/** A number, or text that is one. Anything else is a gap. */
export function numberIn(row: Row | undefined, field: string): number | undefined {
  const value = row !== undefined && Object.hasOwn(row, field) ? row[field] : undefined;
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value !== 'string' || value.trim() === '') return undefined;
  const read = Number(value);
  return Number.isFinite(read) ? read : undefined;
}

/** A list handed in as a property, or written as JSON in the attribute. Anything else is no list. */
export function listOf(value: unknown): readonly Row[] {
  let read = value;
  if (typeof read === 'string') {
    try {
      read = JSON.parse(read);
    } catch {
      return [];
    }
  }
  return Array.isArray(read) ? (read.filter(item => typeof item === 'object' && item !== null) as Row[]) : [];
}

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

/** At most eight series, since a brand has eight data colours. */
export function seriesOf(value: unknown): readonly Series[] {
  return listOf(value)
    .slice(0, 8)
    .map((item, index) => {
      const fill = /^data-([1-8])$/.exec(text(item['fill']));
      return {
        value: text(item['value']),
        kind: KINDS.find(kind => kind === item['kind']) ?? 'bar',
        colour: fill === null ? index + 1 : Number(fill[1]),
        axis: item['axis'] === 'end' ? 'end' : 'start',
        stack: text(item['stack']),
        from: text(item['from']),
        size: text(item['size']),
      };
    });
}

/** Where one value of one series starts and ends on its axis. */
export interface Span {
  readonly from: number;
  readonly to: number;
  readonly value: number;
}

/**
 * Each series' spans, row by row. Series of one kind, axis and `stack` name sit on each other: the values above nought up, the
 * values below it down.
 */
export function spansOf(rows: readonly Row[], series: readonly Series[]): readonly (readonly (Span | undefined)[])[] {
  const tops = new Map<string, number>();
  return series.map(one =>
    rows.map((row, at) => {
      const value = numberIn(row, one.value);
      if (value === undefined) return undefined;
      if (one.from !== '') return { from: numberIn(row, one.from) ?? 0, to: value, value };
      if (one.stack === '' || one.kind === 'point') return { from: 0, to: value, value };
      const key = `${one.kind} ${one.axis} ${one.stack} ${at} ${value < 0}`;
      const from = tops.get(key) ?? 0;
      tops.set(key, from + value);
      return { from, to: from + value, value };
    }),
  );
}

/** The round steps of an axis that hold `low` to `high`, about five of them. */
export function ticks(low: number, high: number): readonly number[] {
  if (!(high > low)) return ticks(low === 0 ? 0 : low - Math.abs(low), low === 0 ? 1 : low + Math.abs(low));
  const rough = (high - low) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map(times => times * power).find(one => one >= rough) ?? 10 * power;
  const first = Math.floor(low / step) * step;
  // Counted first, so an axis always ends. Numbers too large, or too close for a double to tell apart, get their two ends.
  const count = Math.ceil((high - first) / step - 1e-6);
  if (!(count <= 20)) return [low, high];
  const out = [...new Set(Array.from({ length: count + 1 }, (_, at) => Number((first + at * step).toPrecision(15))))];
  if (!out.every(Number.isFinite)) return [low, high];
  if ((out.at(-1) as number) < high - step / 1e6) out.push(high);
  return out;
}

/** The lowest and the highest of a list, however long: a call takes only so many arguments. */
export function ends(values: readonly number[]): readonly [number, number] | undefined {
  let low = Infinity;
  let high = -Infinity;
  for (const value of values) {
    if (value < low) low = value;
    if (value > high) high = value;
  }
  return low > high ? undefined : [low, high];
}

/** The lowest and highest an axis holds. A bar or an area starts from nought, so nought is in it. */
export function reach(series: readonly Series[], spans: readonly (readonly (Span | undefined)[])[], axis: 'start' | 'end', given: readonly number[] = []): readonly [number, number] {
  const all: number[] = [...given];
  series.forEach((one, index) => {
    if (one.axis !== axis) return;
    for (const span of spans[index] ?? []) {
      if (span === undefined) continue;
      all.push(span.to);
      if (one.kind === 'bar' || one.kind === 'area') all.push(span.from);
    }
  });
  return ends(all) ?? [0, 1];
}
