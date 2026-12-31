import { arcPath, onCircle, round } from './arc.ts';
import { numberIn, reach, spansOf, ticks } from './plot-data.ts';
import type { Row, Series, Span } from './plot-data.ts';
import { paint, shape } from './svg.ts';

/** Where a row of the data is on the drawing, so a note can stand by it and a mark on it can be picked out. */
export interface Spot {
  readonly x: number;
  readonly y: number;
}

export interface Drawing {
  readonly parts: readonly SVGElement[];
  /** One for each row, in the rows' order. */
  readonly spots: readonly Spot[];
  /** The row nearest a point of the drawing, or none when the point is outside what is drawn. */
  readonly nearest: (x: number, y: number) => number | undefined;
}

export interface PlotGiven {
  readonly width: number;
  readonly height: number;
  /** The size of the words in the drawing, which every gap round them follows. */
  readonly em: number;
  readonly rtl: boolean;
  /** What tells this drawing's patterns from another's on the page. */
  readonly id: string;
  readonly rows: readonly Row[];
  readonly series: readonly Series[];
  /** What each row is called, written out. */
  readonly labels: readonly string[];
  /** The field the rows' labels are in, read as a number where the plot is told they are numbers. */
  readonly x: string;
  readonly numberX: boolean;
  readonly lines: readonly { readonly at: number; readonly axis: 'start' | 'end'; readonly name: string }[];
  readonly across: boolean;
  readonly bare: boolean;
  readonly min: number | undefined;
  readonly max: number | undefined;
  readonly write: (value: number, axis: 'start' | 'end') => string;
  readonly writeX: (value: number) => string;
  /** What each series is called. */
  readonly names: readonly string[];
  /** Words in the middle of a donut. */
  readonly middle: string;
}

/** The colour of a series: the brand's data colour, held to 3 to 1 on the page. */
export const colourOf = (colour: number): string => `var(--data-${colour})`;
const SURFACE = 'var(--color-surface)';
const LINE = 'var(--color-line)';
const MUTED = 'var(--color-muted)';

/** How each series is told apart without its colour: the pattern on its bars, the dashes of its line and the shape of its points. */
const HATCHES = ['', 'M0 8L8 0', 'M3 3h2v2h-2z', 'M0 4H8', 'M4 0V8', 'M0 4H8M4 0V8', 'M0 0L8 8', 'M0 8L8 0M0 0L8 8'] as const;
const DASHES = ['', '8 4', '2 4', '12 4 2 4', '4 4', '16 6', '2 2', '10 3 2 3 2 3'] as const;
const MARKS = ['M-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0z', 'M-4-4h8v8h-8z', 'M0-5L5 0L0 5L-5 0z', 'M0-5L5 4H-5z'] as const;

/** The patterns the drawing's series use, in its own `<defs>`. */
export function patterns(id: string, colours: number): SVGElement {
  const defs = shape('defs');
  for (let index = 1; index < Math.min(colours, HATCHES.length); index += 1) {
    const pattern = shape('pattern', { id: `${id}-${index}`, width: 8, height: 8, patternUnits: 'userSpaceOnUse' });
    pattern.append(paint(shape('path', { d: HATCHES[index] as string, 'stroke-width': 1.5 }), index === 2 ? SURFACE : 'none', SURFACE));
    defs.append(pattern);
  }
  return defs;
}

/** A filled shape in a series' colour, with its pattern over it. */
export function filled(make: () => SVGElement, id: string, index: number, colour: number): SVGElement[] {
  const out = [paint(make(), colourOf(colour))];
  if (index % HATCHES.length !== 0) {
    const over = make();
    over.setAttribute('fill', `url(#${id}-${index % HATCHES.length})`);
    out.push(over);
  }
  return out;
}

/** The shape that marks a series' points, at a place. The second four of eight are hollow. */
export function marker(index: number, colour: number, x: number, y: number, scale = 1): SVGElement {
  const path = shape('path', { d: MARKS[index % MARKS.length] as string, transform: `translate(${round(x)} ${round(y)}) scale(${round(scale)})`, 'stroke-width': 1.5, 'vector-effect': 'non-scaling-stroke' });
  return index % 8 < 4 ? paint(path, colourOf(colour), SURFACE) : paint(path, SURFACE, colourOf(colour));
}

export const dashes = (index: number): string => DASHES[index % DASHES.length] as string;

function words(x: number, y: number, anchor: 'start' | 'middle' | 'end', text: string, colour = MUTED): SVGElement {
  const element = paint(shape('text', { x: round(x), y: round(y), 'text-anchor': anchor, 'dominant-baseline': 'middle' }), colour);
  element.textContent = text;
  return element;
}

const length = (from: number, to: number): number => Math.abs(to - from);

/** Bars, lines, areas and points on one or two axes, with reference lines. */
export function axes(given: PlotGiven): Drawing {
  const { width, height, em, rtl, rows, series, labels, across, bare } = given;
  const spans = spansOf(rows, series);
  const sides = (['start', 'end'] as const).filter(side => side === 'start' || series.some(one => one.axis === side));
  const scales = new Map(
    sides.map(side => {
      const [low, high] = reach(series, spans, side, given.lines.filter(line => line.axis === side).map(line => line.at));
      const marks = ticks(given.min ?? low, given.max ?? high);
      return [side, { marks, low: given.min ?? (marks[0] as number), high: given.max ?? (marks.at(-1) as number) }] as const;
    }),
  );
  const long = (texts: readonly string[]): number => Math.min(Math.max(0, ...texts.map(text => text.length)) * em * 0.6, width / 3);
  const gutter = (side: 'start' | 'end'): number => (bare ? 2 : across ? (side === 'start' ? long(labels) + em : em) : scales.has(side) ? long(scales.get(side)!.marks.map(mark => given.write(mark, side))) + em * 0.75 : em / 2);
  const left = gutter('start');
  const right = width - gutter('end');
  const top = bare ? 4 : em * (scales.has('end') && across ? 1.8 : 0.8);
  const bottom = height - (bare ? 4 : em * 1.8);
  // In a language read right to left the drawing is mirrored, and its words are placed to match.
  const side = (x: number): number => (rtl ? width - x : x);
  const before = rtl ? 'start' : 'end';
  const after = rtl ? 'end' : 'start';
  const count = Math.max(rows.length, 1);
  const numbers = given.numberX ? rows.map(row => numberIn(row, given.x)) : [];
  const known = numbers.filter(one => one !== undefined);
  const xMarks = given.numberX ? ticks(known.length === 0 ? 0 : Math.min(...known), known.length === 0 ? 1 : Math.max(...known)) : [];
  const xShare = (value: number): number => (value - (xMarks[0] as number)) / ((xMarks.at(-1) as number) - (xMarks[0] as number));
  const band = (across ? bottom - top : right - left) / count;
  const [along0, along1] = across ? [top, bottom] : [left, right];
  /** The middle of a row's place along the categories. */
  const place = (at: number): number => {
    if (!given.numberX) return along0 + band * (at + 0.5);
    return along0 + xShare(numbers[at] ?? (xMarks[0] as number)) * (along1 - along0);
  };
  const high = (value: number, axis: 'start' | 'end'): number => {
    const scale = scales.get(axis) ?? scales.get('start')!;
    const share = (Math.min(Math.max(value, scale.low), scale.high) - scale.low) / (scale.high - scale.low || 1);
    return across ? left + share * (right - left) : bottom - share * (bottom - top);
  };
  const point = (along: number, value: number): readonly [number, number] => (across ? [side(value), along] : [side(along), value]);

  const parts: SVGElement[] = [patterns(given.id, series.length)];
  if (!bare) {
    for (const axis of sides) {
      for (const mark of scales.get(axis)!.marks) {
        const at = high(mark, axis);
        if (across) {
          if (axis === 'start') parts.push(paint(shape('line', { x1: side(at), x2: side(at), y1: top, y2: bottom }), 'none', LINE));
          parts.push(words(side(at), axis === 'start' ? bottom + em : top - em, 'middle', given.write(mark, axis)));
        } else {
          if (axis === 'start') parts.push(paint(shape('line', { x1: side(left), x2: side(right), y1: round(at), y2: round(at) }), 'none', LINE));
          parts.push(words(side(axis === 'start' ? left - em / 2 : right + em / 2), at, axis === 'start' ? before : after, given.write(mark, axis)));
        }
      }
    }
    // Every label when there is room, or every second, third and so on.
    const room = across ? em * 1.4 : long(labels) + em / 2;
    const every = Math.max(1, Math.ceil(room / Math.max(band, 1)));
    if (given.numberX) {
      for (const mark of xMarks) {
        const at = along0 + xShare(mark) * (along1 - along0);
        parts.push(words(side(at), bottom + em, 'middle', given.writeX(mark)));
      }
    } else {
      labels.forEach((label, at) => {
        if (at % every !== 0) return;
        parts.push(across ? words(side(left - em / 2), place(at), before, label) : words(side(place(at)), bottom + em, 'middle', label));
      });
    }
  }

  const bars = [...new Set(series.flatMap((one, index) => (one.kind === 'bar' ? [one.stack === '' ? `${index}` : `${one.axis} ${one.stack}`] : [])))];
  const barWidth = Math.max(1, (Math.min(band, (along1 - along0) / 2) * 0.8) / Math.max(bars.length, 1));
  const largest = series.map(one => (one.size === '' ? 0 : Math.max(0, ...rows.map(row => numberIn(row, one.size) ?? 0))));
  // Areas first, then bars, then lines and points, so nothing thin is covered.
  const order = { area: 0, bar: 1, line: 2, point: 3 } as const;
  const drawn = series.map((one, index) => ({ one, index, spans: spans[index] as readonly (Span | undefined)[] })).sort((a, b) => order[a.one.kind] - order[b.one.kind]);
  for (const { one, index, spans: own } of drawn) {
    if (one.kind === 'bar') {
      const slot = bars.indexOf(one.stack === '' ? `${index}` : `${one.axis} ${one.stack}`);
      own.forEach((span, at) => {
        if (span === undefined) return;
        const start = place(at) - (bars.length * barWidth) / 2 + slot * barWidth;
        const [x1, y1] = point(start, high(span.from, one.axis));
        const [x2, y2] = point(start + barWidth, high(span.to, one.axis));
        parts.push(...filled(() => shape('rect', { x: round(Math.min(x1, x2)), y: round(Math.min(y1, y2)), width: round(length(x1, x2)), height: round(length(y1, y2)), rx: 2 }), given.id, index, one.colour));
      });
      continue;
    }
    // A gap breaks a line in two.
    const runs: { at: number; span: Span }[][] = [[]];
    own.forEach((span, at) => (span === undefined ? runs.push([]) : runs.at(-1)!.push({ at, span })));
    for (const run of runs.filter(each => each.length > 0)) {
      const tops = run.map(({ at, span }) => point(place(at), high(span.to, one.axis)).map(round).join(' '));
      if (one.kind === 'area') {
        const bases = run.map(({ at, span }) => point(place(at), high(span.from, one.axis)).map(round).join(' ')).reverse();
        for (const part of filled(() => shape('path', { d: `M${tops.join('L')}L${bases.join('L')}Z` }), given.id, index, one.colour)) {
          part.setAttribute('fill-opacity', '0.5');
          parts.push(part);
        }
      }
      if (one.kind !== 'point') parts.push(paint(shape('path', { d: `M${tops.join('L')}`, 'stroke-width': 2, 'stroke-dasharray': dashes(index), 'stroke-linejoin': 'round' }), 'none', colourOf(one.colour)));
    }
    if (one.kind === 'area') continue;
    own.forEach((span, at) => {
      if (span === undefined || (bare && one.kind === 'line')) return;
      const size = numberIn(rows[at], one.size);
      const scale = one.size === '' || size === undefined || !largest[index] ? 1 : 1 + Math.sqrt(Math.max(size, 0) / largest[index]!) * 4;
      const mark = marker(index, one.colour, ...point(place(at), high(span.to, one.axis)), scale);
      if (scale > 1) mark.setAttribute('fill-opacity', '0.75');
      parts.push(mark);
    });
  }

  given.lines.forEach(line => {
    const at = high(line.at, line.axis);
    const [x1, y1] = point(along0, at);
    const [x2, y2] = point(along1, at);
    parts.push(paint(shape('line', { x1: round(x1), y1: round(y1), x2: round(x2), y2: round(y2), 'stroke-width': 1.5, 'stroke-dasharray': '6 3' }), 'none', 'var(--color-text)'));
    if (line.name !== '') parts.push(across ? words(x1, top + em / 2, 'middle', line.name, 'var(--color-text)') : words(side(right), at - em * 0.7, before, line.name, 'var(--color-text)'));
  });

  const spots = rows.map((_, at) => {
    const values = series.flatMap((one, index) => {
      const span = spans[index]?.[at];
      return span === undefined ? [] : [high(span.to, one.axis)];
    });
    const [x, y] = point(place(at), values.length === 0 ? high(0, 'start') : across ? Math.max(...values) : Math.min(...values));
    return { x, y };
  });
  return {
    parts,
    spots,
    nearest: (x, y) => {
      if (x < 0 || x > width || y < 0 || y > height || rows.length === 0) return undefined;
      let best = 0;
      const far = (at: number): number => (given.numberX ? (spots[at]!.x - x) ** 2 + (spots[at]!.y - y) ** 2 : Math.abs((across ? spots[at]!.y : spots[at]!.x) - (across ? y : x)));
      for (let at = 1; at < rows.length; at += 1) if (far(at) < far(best)) best = at;
      return best;
    },
  };
}

/** A sector of a circle, between two turns. With a hole it is a piece of a ring. A large one is cut in two, since one arc cannot close. */
function sector(cx: number, cy: number, outer: number, inner: number, from: number, to: number): string {
  const cuts = to - from > 0.5 ? [from, (from + to) / 2, to] : [from, to];
  return cuts.slice(1).map((end, at) => {
    const start = cuts[at] as number;
    const round1 = arcPath(cx, cy, outer, start, end);
    if (inner === 0) return `${round1}L${cx} ${cy}Z`;
    return `${round1}L${onCircle(cx, cy, inner, end).join(' ')}A${inner} ${inner} 0 0 0 ${onCircle(cx, cy, inner, start).join(' ')}Z`;
  }).join('');
}

/** The slices of a whole (0181): each row's share of the first series. A value under nought has no share. */
export function slices(given: PlotGiven, hole: boolean): Drawing {
  const { width, height, rows, series, id } = given;
  const values = rows.map(row => Math.max(numberIn(row, series[0]?.value ?? '') ?? 0, 0));
  const total = values.reduce((sum, one) => sum + one, 0);
  const cx = round(width / 2);
  const cy = round(height / 2);
  const outer = round(Math.max(Math.min(width, height) / 2 - 2, 1));
  const inner = hole ? round(outer * 0.6) : 0;
  const parts: SVGElement[] = [patterns(id, 8)];
  const spots: Spot[] = [];
  const ends: number[] = [];
  let turn = 0;
  values.forEach((value, at) => {
    const share = total === 0 ? 0 : value / total;
    if (share > 0) {
      const d = sector(cx, cy, outer, inner, turn, turn + share);
      const [fill, over] = filled(() => shape('path', { d }), id, at, (at % 8) + 1);
      // A line of the page's own colour keeps two slices of one colour apart.
      fill!.style.setProperty('stroke', SURFACE);
      fill!.setAttribute('stroke-width', '2');
      parts.push(fill!, ...(over === undefined ? [] : [over]));
    }
    const [x, y] = onCircle(cx, cy, (outer + inner) / 2, turn + share / 2);
    spots.push({ x, y });
    turn += share;
    ends.push(turn);
  });
  if (given.middle !== '') parts.push(words(cx, cy, 'middle', given.middle, 'var(--color-text)'));
  return {
    parts,
    spots,
    nearest: (x, y) => {
      const far = Math.hypot(x - cx, y - cy);
      if (far > outer || far < inner || total === 0) return undefined;
      const at = (Math.atan2(y - cy, x - cx) / (2 * Math.PI) + 1.25) % 1;
      const found = ends.findIndex(end => at < end);
      return found < 0 ? undefined : found;
    },
  };
}

/** A grid of cells, a column for each row of the data and a line for each series. A larger value is a larger, fuller square, never only a colour. */
export function cells(given: PlotGiven): Drawing {
  const { width, height, em, rtl, rows, series, labels, names } = given;
  const side = (x: number): number => (rtl ? width - x : x);
  const left = Math.min(Math.max(0, ...names.map(name => name.length)) * em * 0.6 + em, width / 3);
  const bottom = height - em * 1.8;
  const across = (width - left) / Math.max(rows.length, 1);
  const down = bottom / Math.max(series.length, 1);
  const top = Math.max(0, ...series.flatMap(one => rows.map(row => Math.abs(numberIn(row, one.value) ?? 0))));
  const parts: SVGElement[] = [];
  series.forEach((one, line) => {
    parts.push(words(side(left - em / 2), down * (line + 0.5), rtl ? 'start' : 'end', names[line] ?? ''));
    rows.forEach((row, at) => {
      const value = numberIn(row, one.value);
      if (value === undefined) return;
      const share = top === 0 ? 0 : Math.abs(value) / top;
      const size = Math.max((Math.min(across, down) - 2) * (0.3 + 0.7 * Math.sqrt(share)), 1);
      parts.push(paint(shape('rect', { x: round(side(left + across * (at + 0.5)) - size / 2), y: round(down * (line + 0.5) - size / 2), width: round(size), height: round(size), rx: 2, 'fill-opacity': round(0.35 + 0.65 * share) }), colourOf(one.colour)));
    });
  });
  const every = Math.max(1, Math.ceil((Math.max(0, ...labels.map(label => label.length)) * em * 0.6 + em / 2) / Math.max(across, 1)));
  labels.forEach((label, at) => at % every === 0 && parts.push(words(side(left + across * (at + 0.5)), bottom + em, 'middle', label)));
  const spots = rows.map((_, at) => ({ x: side(left + across * (at + 0.5)), y: down / 2 }));
  return { parts, spots, nearest: (x, y) => (side(x) < left || y > bottom || rows.length === 0 ? undefined : Math.min(rows.length - 1, Math.floor((side(x) - left) / across))) };
}
