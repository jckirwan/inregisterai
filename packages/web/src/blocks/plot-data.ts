/** The numbers of a plot (0180), with no page and no words: what each series holds, where its stacks start and the scale of an axis. */

export const KINDS = ['bar', 'line', 'area', 'point', 'mark'] as const;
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
  /** How the line along it goes from point to point. Straight, unless said. */
  readonly curve?: 'smooth' | 'step' | undefined;
  /** Its points are marked, also along an area or a bare line. */
  readonly dots?: boolean | undefined;
  /** An area fades from its line to where it starts. */
  readonly gradient?: boolean | undefined;
  /** The dashes of its line, in place of the ones it takes by its turn. */
  readonly dash?: 'solid' | 'dashed' | 'dotted' | undefined;
  /** A thin bar, such as the wick of a candlestick. */
  readonly thin?: boolean | undefined;
  /** The data colour of a bar that fell below where it started. Such a bar is hollow too. */
  readonly fall?: number | undefined;
  /** A falling bar is filled and hatched, not hollow. The hatch then says it fell, so the series takes no pattern of its own. */
  readonly hatched?: boolean | undefined;
  /** A falling bar is solid and a rising one hollow, so the two still differ by more than their colours. */
  readonly solidfall?: boolean | undefined;
  /** A narrow bar over the other bars, in the middle of their room. */
  readonly narrow?: boolean | undefined;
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
        curve: item['curve'] === 'smooth' || item['curve'] === 'step' ? item['curve'] : undefined,
        dots: item['dots'] === true,
        gradient: item['gradient'] === true,
        dash: item['dash'] === 'solid' || item['dash'] === 'dashed' || item['dash'] === 'dotted' ? item['dash'] : undefined,
        thin: item['thin'] === true,
        fall: /^data-([1-8])$/.test(text(item['fall'])) ? Number(text(item['fall']).slice(5)) : undefined,
        hatched: item['fallfill'] === 'hatched' && text(item['fall']) !== '',
        solidfall: item['fallfill'] === 'solid' && text(item['fall']) !== '',
        narrow: item['narrow'] === true,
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

/** An axis: its ends and the figures written along it. */
export interface Scale {
  readonly marks: readonly number[];
  readonly low: number;
  readonly high: number;
  readonly log: boolean;
}

/**
 * The scale of an axis. A `min` or `max` that is given is where the axis ends, and no mark is written past it: the given end
 * is a mark itself, in place of a round one that would stand too close to it. A log scale goes by tens, above nought only.
 */
export function scaleOf(low: number, high: number, min?: number, max?: number, log = false): Scale {
  if (log) {
    const bottom = 10 ** Math.floor(Math.log10(min !== undefined && min > 0 ? min : low > 0 ? low : 1));
    const top = max !== undefined && max > bottom ? max : 10 ** Math.ceil(Math.log10(Math.max(high, bottom * 10)));
    const marks: number[] = [];
    for (let mark = bottom; mark <= top * (1 + 1e-9) && marks.length < 20; mark *= 10) marks.push(Number(mark.toPrecision(12)));
    return { marks, low: bottom, high: top, log };
  }
  const round = ticks(min ?? low, max ?? high);
  const from = min ?? (round[0] as number);
  const to = max ?? (round.at(-1) as number);
  const marks = round.filter(mark => mark >= from && mark <= to);
  const step = Math.abs((round[1] ?? to) - (round[0] as number));
  if (min !== undefined && marks[0] !== min) {
    if (marks.length > 0 && (marks[0] as number) - min < step * 0.4) marks.shift();
    marks.unshift(min);
  }
  if (max !== undefined && marks.at(-1) !== max) {
    if (marks.length > 1 && max - (marks.at(-1) as number) < step * 0.4) marks.pop();
    marks.push(max);
  }
  return { marks, low: from, high: to, log };
}

/** Where a figure stands on a scale, from 0 at its low end to 1 at its high end, held inside it. */
export function shareOf(scale: Scale, value: number): number {
  const held = Math.min(Math.max(value, scale.low), scale.high);
  if (scale.log) return Math.log(held / scale.low) / (Math.log(scale.high / scale.low) || 1);
  return (held - scale.low) / (scale.high - scale.low || 1);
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

/** One slice of a sunburst: its row with the figure it stands for, how deep it lies and which top slice it is in. */
export interface Branch {
  readonly row: Row;
  readonly depth: number;
  /** The names from the top slice down to this one. */
  readonly path: readonly string[];
  readonly top: number;
}

/**
 * Nested rows as one list, each before the rows under it. A row stands for the sum of what is under it, or for its own figure
 * when that is more, which leaves part of the ring under it open. No deeper than eight levels.
 */
export function branches(rows: readonly Row[], within: string, field: string, name: (row: Row) => string): readonly Branch[] {
  const walk = (list: readonly Row[], depth: number, path: readonly string[], top: number | undefined): Branch[] =>
    list.flatMap((row, at) => {
      const held = Object.hasOwn(row, within) && depth < 7 ? row[within] : undefined;
      const under = Array.isArray(held) ? held.filter((one): one is Row => typeof one === 'object' && one !== null) : [];
      const own = [...path, name(row)];
      const below = walk(under, depth + 1, own, top ?? at);
      const sum = below.reduce((total, one) => total + (one.depth === depth + 1 ? Math.max(numberIn(one.row, field) ?? 0, 0) : 0), 0);
      const value = Math.max(numberIn(row, field) ?? 0, sum, 0);
      return [{ row: { ...row, [field]: value }, depth, path: own, top: top ?? at }, ...below];
    });
  return walk(rows, 0, [], undefined);
}

/** The bands a map's figures fall in: each has a pattern and a strength of its own, so a band is never told by colour alone. */
export const BANDS = 4;

export function bandsOf(values: readonly number[], min?: number, max?: number): { readonly low: number; readonly high: number; readonly of: (value: number) => number } {
  const low = min ?? (values.length === 0 ? 0 : values.reduce((a, b) => Math.min(a, b)));
  const high = max ?? (values.length === 0 ? 1 : values.reduce((a, b) => Math.max(a, b)));
  return { low, high, of: value => (high === low ? BANDS - 1 : Math.min(BANDS - 1, Math.max(0, Math.floor(((value - low) / (high - low)) * BANDS)))) };
}

/** A node's name, or nothing when a row does not say it. */
export const placeOf = (row: Row, field: string): string => (Object.hasOwn(row, field) && (typeof row[field] === 'string' || typeof row[field] === 'number') ? String(row[field]) : '');
