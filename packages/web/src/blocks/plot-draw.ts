import { arcPath, onCircle, round } from './arc.ts';
import { BANDS, bandsOf, ends, numberIn, reach, scaleOf, shareOf, spansOf } from './plot-data.ts';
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
  readonly lines: readonly RefLine[];
  readonly across: boolean;
  readonly bare: boolean;
  readonly min: number | undefined;
  readonly max: number | undefined;
  readonly write: (value: number, axis: 'start' | 'end') => string;
  readonly writeX: (value: number) => string;
  /** What each series is called. */
  readonly names: readonly string[];
  /** How wide the ring of a donut or a radial bar is, in pixels, where a thickness step names it. */
  readonly thick?: number | undefined;
  /**
   * Plain bars write their row's name and figure inside themselves. Across, from their start. Upright, only where the words
   * fit, level or turned on their side; a bar too small keeps its figure above it and its name under the axis.
   */
  readonly inside?: boolean | undefined;
  /** Words over the columns of a grid, one for each row, instead of the names under them. */
  readonly tops?: readonly string[] | undefined;
  /** Words in the middle of a donut. */
  readonly middle: string;
  /** How wide the bars of one row are together, as a share of the row's room. */
  readonly barShare?: number | undefined;
  /** The step of the brand's radius that bar corners take. Left out, they are barely rounded. */
  readonly round?: string | undefined;
  /** Which lines are drawn behind the marks: along the figures (the default), along the rows, both or none. */
  readonly grid?: 'value' | 'rows' | 'both' | 'none' | undefined;
  /** Which axes are written: the one along the bottom, the one up the side, both (the default) or neither. */
  readonly axes?: 'both' | 'x' | 'y' | 'none' | undefined;
  readonly log?: boolean | undefined;
  readonly endLog?: boolean | undefined;
  /** The ends of a number axis along the rows. */
  readonly xmin?: number | undefined;
  readonly xmax?: number | undefined;
  /** What is written on the marks: each figure, its name, or both. */
  readonly values?: 'figure' | 'name' | 'both' | undefined;
  /** A pie or donut writes outside its slices, with a line to each. */
  readonly outside?: boolean | undefined;
  readonly xtitle?: string | undefined;
  readonly ytitle?: string | undefined;
  /** The labels along the bottom are turned on their side. */
  readonly turn?: boolean | undefined;
  readonly cellsize?: 'fit' | 'small' | 'regular' | 'large' | undefined;
  readonly cellgap?: 'none' | 'small' | 'regular' | undefined;
  /** Cells are one size and told apart by their tint, with the figure written in each. */
  readonly tint?: boolean | undefined;
  /** Cells are one size and told apart by the band their figure falls in: a pattern and a strength for each. */
  readonly banded?: boolean | undefined;
  /** Bars are a light tint with a line round them, and their words are written straight on them. */
  readonly soft?: boolean | undefined;
  /** The box is as tall as its rows, so no room is kept that nothing is written in. */
  readonly tight?: boolean | undefined;
  /** Room for the axes at each side, where the brand sets it (`--plot-room-*`), in place of the room the words ask for. */
  readonly room?: { readonly start?: number | undefined; readonly end?: number | undefined; readonly top?: number | undefined; readonly bottom?: number | undefined } | undefined;
  /** A line up the side and along the bottom, with a tick at each figure and label. */
  readonly axisline?: boolean | undefined;
  /** The lines behind the marks are dashed. */
  readonly griddash?: boolean | undefined;
  /** The first and the last row stand on the ends of the axis, where no series is a bar. */
  readonly flush?: boolean | undefined;
}

/** A reference line: at a figure of an axis, or, on the axis `x`, at a place along the rows. */
export interface RefLine {
  readonly at: number;
  readonly axis: 'start' | 'end' | 'x';
  readonly name: string;
  readonly tone?: string | undefined;
  readonly dash?: 'solid' | 'dashed' | 'dotted' | undefined;
  readonly strong?: boolean | undefined;
  /** Where its name stands along it. The end, unless said. */
  readonly place?: 'start' | 'middle' | 'end' | undefined;
}

/** The colour of a series: the brand's data colour, held to 3 to 1 on the page. */
export const colourOf = (colour: number): string => `var(--data-${colour})`;
export const SURFACE = 'var(--color-surface)';
export const INK = 'var(--color-text)';
export const LINE = 'var(--color-line)';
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
const NAMED_DASHES = { solid: '', dashed: '8 4', dotted: '2 4' } as const;
/** The dashes of a series' line: the ones it names, or the ones it takes by its turn. */
export const dashOf = (one: Series | undefined, index: number): string => (one?.dash === undefined ? dashes(index) : NAMED_DASHES[one.dash]);

/** About how wide words are drawn. */
export const wide = (text: string, em: number): number => text.length * em * 0.6;

/** Words on a small plate of the page's own colour, so they are read over any mark. */
export function plate(x: number, y: number, em: number, text: string): SVGElement[] {
  const w = wide(text, em) + em * 0.4;
  const h = em * 1.2;
  return [paint(shape('rect', { x: round(x - w / 2), y: round(y - h / 2), width: round(w), height: round(h), rx: 2 }), SURFACE), words(x, y, 'middle', text, INK)];
}

/** What is written on a mark, by what the plot is told to write. */
export const writing = (values: PlotGiven['values'], name: string, figure: string): string => (values === 'name' ? name : values === 'both' && name !== '' ? `${name} ${figure}` : figure);

type Point = readonly [number, number];

/**
 * The path through points, after the first one. Straight, in steps, or smooth: a curve that never goes above or below the
 * two figures it joins. The first of each pair is the place along the rows.
 */
export function through(points: readonly Point[], curve: Series['curve'], map: (along: number, value: number) => Point): string {
  const to = ([a, v]: Point): string => map(a, v).map(round).join(' ');
  if (curve === 'step') {
    return points.slice(1).map((next, at) => {
      const from = points[at] as Point;
      const half = (from[0] + next[0]) / 2;
      return `L${to([half, from[1]])}L${to([half, next[1]])}L${to(next)}`;
    }).join('');
  }
  if (curve !== 'smooth' || points.length < 3) return points.slice(1).map(next => `L${to(next)}`).join('');
  const slope = points.slice(1).map((next, at) => (next[1] - points[at]![1]) / (next[0] - points[at]![0] || 1));
  const tangent = points.map((_, at) => {
    const before = slope[at - 1];
    const after = slope[at];
    if (before === undefined) return after ?? 0;
    if (after === undefined) return before;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  return points.slice(1).map((next, at) => {
    const from = points[at] as Point;
    const third = (next[0] - from[0]) / 3;
    return `C${to([from[0] + third, from[1] + tangent[at]! * third])} ${to([next[0] - third, next[1] - tangent[at + 1]! * third])} ${to(next)}`;
  }).join('');
}

export function words(x: number, y: number, anchor: 'start' | 'middle' | 'end', text: string, colour = MUTED): SVGElement {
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
      const log = side === 'end' ? given.endLog : given.log;
      // A log scale has no nought, so its low end is the lowest figure above it.
      const above = log ? series.flatMap((one, index) => (one.axis === side ? (spans[index] ?? []).flatMap(span => (span !== undefined && span.to > 0 ? [span.to] : [])) : [])) : [];
      return [side, scaleOf(ends(above)?.[0] ?? low, high, given.min, given.max, log)] as const;
    }),
  );
  const long = (texts: readonly string[]): number => Math.min(Math.max(0, ...texts.map(text => text.length)) * em * 0.6, width / 3);
  const shows = (axis: 'x' | 'y'): boolean => !bare && (given.axes ?? 'both') !== 'none' && given.axes !== (axis === 'x' ? 'y' : 'x');
  /** The figures are written up the side, or along the bottom when the plot lies across. */
  const figured = shows(across ? 'x' : 'y');
  /** Names written inside the bars are not written again beside them. */
  const inside = given.inside === true && across && given.values !== undefined;
  const named = shows(across ? 'y' : 'x') && !(inside && given.values !== 'figure');
  /** Upright bars say a row's name inside only where it fits, so which names the axis still writes is known after the bars. */
  const fitted = given.inside === true && !across && given.values !== undefined;
  const carried = new Set<number>();
  const written = (side: 'start' | 'end'): readonly string[] => scales.get(side)!.marks.map(mark => given.write(mark, side));
  const gutter = (side: 'start' | 'end'): number => {
    if (bare) return 2;
    if (across) return side === 'start' && named ? long(labels) + em : em;
    return scales.has(side) && figured ? long(written(side)) + em * 0.75 : em / 2;
  };
  const numbers = given.numberX ? rows.map(row => numberIn(row, given.x)) : [];
  const known = numbers.filter(one => one !== undefined);
  const xScale = given.numberX ? scaleOf(...(ends(known) ?? [0, 1]), given.xmin, given.xmax) : undefined;
  const xMarks = xScale?.marks ?? [];
  const xShare = (value: number): number => (value - (xScale?.low ?? 0)) / ((xScale?.high ?? 1) - (xScale?.low ?? 0) || 1);
  /** A row past a given end of the axis is not drawn. It is still in the table. */
  const outside = (at: number): boolean => xScale !== undefined && numbers[at] !== undefined && (numbers[at]! < xScale.low || numbers[at]! > xScale.high);
  // The last figure or label along the bottom is centred on the end of the drawing, so half of it needs room there.
  const lastBelow = bare ? '' : across ? (figured ? given.write(scales.get('start')!.marks.at(-1) ?? 0, 'start') : '') : named && xScale !== undefined ? given.writeX(xMarks.at(-1) ?? 0) : '';
  const flush = given.flush === true && !series.some(one => one.kind === 'bar' && one.value !== '') && rows.length > 1 && !given.numberX;
  // Flush, half of the first and the last label stands past its end of the axis.
  const overhang = (label: string | undefined): number => (flush && named && !across ? wide(label ?? '', em) / 2 + 2 : 0);
  const left = given.room?.start ?? Math.max(gutter('start'), overhang(labels[0]));
  // Bars that lie across write their figure past their end, so the longest needs room there.
  const past = given.values !== undefined && across && !inside && series.some(one => one.kind === 'bar' && one.stack === '' && one.from === '')
    ? long(series.flatMap((one, index) => rows.flatMap(row => { const value = numberIn(row, one.value); return value === undefined ? [] : [writing(given.values, given.names[index] ?? '', given.write(value, one.axis))]; }))) + em / 2
    : 0;
  const right = width - (given.room?.end ?? Math.max(gutter('end') + past, lastBelow === '' ? 0 : wide(lastBelow, em) / 2 + 2, overhang(labels.at(-1))));
  const turned = given.turn === true && !across && named && xScale === undefined;
  const tight = given.tight === true && !figured;
  const top = given.room?.top ?? ((bare ? 4 : tight ? 0 : em * (scales.has('end') && across ? 1.8 : 0.8)) + (given.ytitle ? em * 1.4 : 0) + (given.values !== undefined && !across ? em : 0));
  const bottom = height - (given.room?.bottom ?? (bare ? 4 : tight ? 0 : turned ? long(labels) + em : em * 1.8) + (given.xtitle ? em * 1.4 : 0));
  // In a language read right to left the drawing is mirrored, and its words are placed to match.
  const side = (x: number): number => (rtl ? width - x : x);
  const before = rtl ? 'start' : 'end';
  const after = rtl ? 'end' : 'start';
  const count = Math.max(rows.length, 1);
  const band = (across ? bottom - top : right - left) / (flush ? count - 1 : count);
  const [along0, along1] = across ? [top, bottom] : [left, right];
  /** The middle of a row's place along the categories. */
  const place = (at: number): number => {
    if (!given.numberX) return along0 + band * (flush ? at : at + 0.5);
    return along0 + xShare(numbers[at] ?? (xScale?.low ?? 0)) * (along1 - along0);
  };
  const high = (value: number, axis: 'start' | 'end'): number => {
    const share = shareOf(scales.get(axis) ?? scales.get('start')!, value);
    return across ? left + share * (right - left) : bottom - share * (bottom - top);
  };
  const point = (along: number, value: number): readonly [number, number] => (across ? [side(value), along] : [side(along), value]);

  const parts: SVGElement[] = [patterns(given.id, series.length)];
  let rowLabels = (): void => {};
  if (!bare) {
    const grid = given.grid ?? 'value';
    const behind = (ends: Readonly<Record<string, number>>): SVGElement => {
      const made = paint(shape('line', ends), 'none', LINE);
      if (given.griddash === true) made.setAttribute('stroke-dasharray', '5 5');
      return made;
    };
    for (const axis of sides) {
      for (const mark of scales.get(axis)!.marks) {
        const at = high(mark, axis);
        const lined = axis === 'start' && (grid === 'value' || grid === 'both');
        if (across) {
          if (lined) parts.push(behind({ x1: side(at), x2: side(at), y1: top, y2: bottom }));
          if (figured) parts.push(words(side(at), axis === 'start' ? bottom + em : top - em, 'middle', given.write(mark, axis)));
        } else {
          if (lined) parts.push(behind({ x1: side(left), x2: side(right), y1: round(at), y2: round(at) }));
          if (figured) parts.push(words(side(axis === 'start' ? left - em / 2 : right + em / 2), at, axis === 'start' ? before : after, given.write(mark, axis)));
        }
      }
    }
    if (grid === 'rows' || grid === 'both') {
      for (const at of xScale === undefined ? rows.map((_, index) => place(index)) : xMarks.map(mark => along0 + xShare(mark) * (along1 - along0))) {
        parts.push(behind(across ? { x1: side(left), x2: side(right), y1: round(at), y2: round(at) } : { x1: round(side(at)), x2: round(side(at)), y1: top, y2: bottom }));
      }
    }
    if (given.axisline === true) {
      const tick = em / 2;
      const rule = (x1: number, y1: number, x2: number, y2: number): void => {
        parts.push(paint(shape('line', { x1: round(side(x1)), x2: round(side(x2)), y1: round(y1), y2: round(y2) }), 'none', INK));
      };
      if (shows('y')) rule(left, top, left, bottom);
      if (shows('x')) rule(left, bottom, right, bottom);
      if (figured) {
        for (const mark of scales.get('start')!.marks) {
          const at = high(mark, 'start');
          if (across) rule(at, bottom, at, bottom + tick);
          else rule(left - tick, at, left, at);
        }
      }
      if (named) {
        for (const at of xScale === undefined ? rows.map((_, index) => place(index)) : xMarks.map(mark => along0 + xShare(mark) * (along1 - along0))) {
          if (across) rule(left - tick, at, left, at);
          else rule(at, bottom, at, bottom + tick);
        }
      }
    }
    // Every label when there is room, or every second, third and so on.
    const room = across ? em * 1.4 : turned ? em * 1.2 : long(labels) + em / 2;
    const every = Math.max(1, Math.ceil(room / Math.max(band, 1)));
    if (named && given.numberX) {
      for (const mark of xMarks) {
        const at = along0 + xShare(mark) * (along1 - along0);
        parts.push(words(side(at), bottom + em, 'middle', given.writeX(mark)));
      }
    }
    rowLabels = () => {
      if (!named || given.numberX) return;
      labels.forEach((label, at) => {
        if (at % every !== 0 || carried.has(at)) return;
        if (across) parts.push(words(side(left - em / 2), place(at), before, label));
        else if (turned) {
          const word = words(side(place(at)), bottom + em / 2, 'end', label);
          word.setAttribute('transform', `rotate(-90 ${round(side(place(at)))} ${round(bottom + em / 2)})`);
          parts.push(word);
        } else parts.push(words(side(place(at)), bottom + em, 'middle', label));
      });
    };
    if (!fitted) rowLabels();
  }
  if (given.xtitle) parts.push(words(side((left + right) / 2), height - em * 0.8, 'middle', given.xtitle, INK));
  if (given.ytitle) parts.push(words(side(2), em * 0.8, after, given.ytitle, INK));

  // A series the plot is told not to show has no field, and takes no room.
  const slotOf = (one: Series, index: number): string => (one.stack === '' ? `${index}` : `${one.axis} ${one.stack}`);
  const bars = [...new Set(series.flatMap((one, index) => (one.kind === 'bar' && !one.narrow && one.value !== '' ? [slotOf(one, index)] : [])))];
  const barWidth = Math.max(1, (Math.min(band, (along1 - along0) / 2) * (given.barShare ?? 0.8)) / Math.max(bars.length, 1));
  const largest = series.map(one => (one.size === '' ? 0 : Math.max(0, ...rows.map(row => numberIn(row, one.size) ?? 0))));
  // Areas first, then bars, then lines, points and marks, so nothing thin is covered. A thin bar, a wick, goes under the wide ones,
  // and a narrow one over them.
  const order = (one: Series): number => ({ area: 0, bar: one.thin ? 1 : one.narrow ? 3 : 2, line: 4, point: 5, mark: 6 })[one.kind];
  const drawn = series.map((one, index) => ({ one, index, spans: spans[index] as readonly (Span | undefined)[] })).sort((a, b) => order(a.one) - order(b.one));
  const over: SVGElement[] = [];
  const inFit = (box: { width: number; height: number }, name: string, value: number, axis: 'start' | 'end'): boolean => {
    const long = wide(writing(given.values!, name, given.write(value, axis)), em) + em / 2;
    return (long <= box.width && em * 1.4 <= box.height) || (em * 1.4 <= box.width && long <= box.height);
  };
  for (const { one, index, spans: own } of drawn) {
    if (one.kind === 'bar') {
      const slot = bars.indexOf(slotOf(one, index));
      own.forEach((span, at) => {
        if (span === undefined || outside(at)) return;
        const group = Math.max(bars.length, 1) * barWidth;
        const wideness = one.thin ? Math.max(1, barWidth * 0.12) : one.narrow ? Math.max(2, group * 0.34) : barWidth;
        const start = one.narrow ? place(at) - wideness / 2 : place(at) - (bars.length * barWidth) / 2 + slot * barWidth + (barWidth - wideness) / 2;
        const [x1, y1] = point(start, high(span.from, one.axis));
        const [x2, y2] = point(start + wideness, high(span.to, one.axis));
        const box = { x: round(Math.min(x1, x2)), y: round(Math.min(y1, y2)), width: round(length(x1, x2)), height: round(length(y1, y2)) };
        const rect = (): SVGElement => {
          const made = shape('rect', { ...box, rx: 2 });
          if (given.round !== undefined) made.style.setProperty('rx', `var(--radius-${given.round === 'round' ? 'avatar' : given.round})`);
          return made;
        };
        // A wick stacked with a body goes the way the body went, since its own ends are only the low and the high.
        const fallen = (other: (typeof drawn)[number]): boolean => {
          const its = other.spans[at];
          return other.one.kind === 'bar' && !other.one.thin && slotOf(other.one, other.index) === slotOf(one, index) && its !== undefined && its.to < its.from;
        };
        const fell = one.fall !== undefined && (span.to < span.from || (one.thin === true && one.stack !== '' && drawn.some(fallen)));
        if (given.soft) {
          // The line round it is what tells it from the page, and its dashes tell one series from the next.
          const made = paint(rect(), SURFACE, colourOf(fell ? one.fall! : one.colour));
          made.style.setProperty('fill', `color-mix(in srgb, ${colourOf(fell ? one.fall! : one.colour)} 18%, ${SURFACE})`);
          if (index > 0) made.setAttribute('stroke-dasharray', dashes(index));
          parts.push(made);
        } else if (one.thin) {
          // A wick is too narrow for a pattern or a hollow, so it is its colour alone beside the body that says which way it went.
          parts.push(paint(rect(), colourOf(fell ? one.fall! : one.colour)));
        } else if (fell && one.hatched) {
          const over = rect();
          over.setAttribute('fill', `url(#${given.id}-1)`);
          parts.push(paint(rect(), colourOf(one.fall!)), over);
        } else if (one.solidfall) {
          parts.push(fell ? paint(rect(), colourOf(one.fall!)) : paint(rect(), SURFACE, colourOf(one.colour)));
        } else if (fell) {
          // A bar that fell is hollow as well as of another colour.
          parts.push(paint(rect(), SURFACE, colourOf(one.fall!)));
        } else if (one.hatched) parts.push(paint(rect(), colourOf(one.colour)));
        else {
          const made = filled(rect, given.id, index, one.colour);
          // A line of the page's own colour keeps a narrow bar apart from what it lies over.
          if (one.narrow) {
            made[0]!.style.setProperty('stroke', SURFACE);
            made[0]!.setAttribute('stroke-width', '2');
          }
          parts.push(...made);
        }
        if (given.values === undefined) return;
        const text = writing(given.values, given.names[index] ?? '', given.write(span.value, one.axis));
        const middle = [box.x + box.width / 2, box.y + box.height / 2] as const;
        if (one.stack !== '' || one.from !== '') {
          if (wide(text, em) <= box.width && em * 1.2 <= box.height) over.push(...plate(...middle, em, text));
        } else if (inside && given.soft) {
          // Like a line of a list: the name where the row starts, and the figure where it ends.
          if (given.values !== 'figure') over.push(words(side(left + em / 2), middle[1], after, given.labels[at] ?? '', INK));
          if (given.values !== 'name') over.push(words(side(right - em / 2), middle[1], before, given.write(span.value, one.axis), INK));
        } else if (inside) {
          const full = writing(given.values, given.labels[at] ?? '', given.write(span.value, one.axis));
          over.push(...plate(side(high(span.from, one.axis) + wide(full, em) / 2 + em / 2), middle[1], em, full));
        } else if (fitted && inFit(box, given.labels[at] ?? '', span.value, one.axis)) {
          const full = writing(given.values, given.labels[at] ?? '', given.write(span.value, one.axis));
          const made = plate(...middle, em, full);
          // Level where the bar is wide enough, else on its side, reading upwards.
          if (wide(full, em) + em / 2 > box.width) for (const part of made) part.setAttribute('transform', `rotate(-90 ${round(middle[0])} ${round(middle[1])})`);
          over.push(...made);
          if (given.values !== 'figure') carried.add(at);
        } else if (across) {
          const past = span.to < span.from ? -1 : 1;
          const x = side(high(span.to, one.axis) + past * (wide(text, em) / 2 + em / 4));
          over.push(...plate(x, middle[1], em, text));
        } else over.push(words(middle[0], high(span.to, one.axis) + (span.to < span.from ? em * 0.7 : -em * 0.7), 'middle', text, INK));
      });
      continue;
    }
    if (one.kind === 'mark') {
      // A short line across the row at the figure, such as a target.
      const half = (Math.min(Math.max(bars.length, 1) * barWidth, band) * 0.9) / 2;
      own.forEach((span, at) => {
        if (span === undefined || outside(at)) return;
        const [x1, y1] = point(place(at) - half, high(span.to, one.axis));
        const [x2, y2] = point(place(at) + half, high(span.to, one.axis));
        const ends = { x1: round(x1), y1: round(y1), x2: round(x2), y2: round(y2) };
        parts.push(paint(shape('line', { ...ends, 'stroke-width': 5 }), 'none', SURFACE), paint(shape('line', { ...ends, 'stroke-width': 3, class: 'ir-plot-mark' }), 'none', colourOf(one.colour)));
        if (given.values !== undefined && !inside) over.push(words(x1, y1 - em * 0.6, 'middle', given.write(span.value, one.axis), INK));
      });
      continue;
    }
    // A gap breaks a line in two.
    const runs: { at: number; span: Span }[][] = [[]];
    own.forEach((span, at) => (span === undefined || outside(at) ? runs.push([]) : runs.at(-1)!.push({ at, span })));
    for (const run of runs.filter(each => each.length > 0)) {
      const tops = run.map(({ at, span }) => [place(at), high(span.to, one.axis)] as const);
      const start = point(...tops[0]!).map(round).join(' ');
      const path = `M${start}${through(tops, one.curve, point)}`;
      if (one.kind === 'area') {
        const bases = run.map(({ at, span }) => [place(at), high(span.from, one.axis)] as const).reverse();
        const d = `${path}L${point(...bases[0]!).map(round).join(' ')}${through(bases, one.curve, point)}Z`;
        const made = filled(() => shape('path', { d }), given.id, index, one.colour);
        if (one.gradient) {
          const fade = shape('linearGradient', across ? { id: `${given.id}-fade-${index}`, x1: rtl ? 0 : 1, y1: 0, x2: rtl ? 1 : 0, y2: 0 } : { id: `${given.id}-fade-${index}`, x1: 0, y1: 0, x2: 0, y2: 1 });
          for (const [offset, opacity] of [[0, 1], [1, 0.1]] as const) {
            const stop = shape('stop', { offset, 'stop-opacity': opacity });
            stop.style.setProperty('stop-color', colourOf(one.colour));
            fade.append(stop);
          }
          parts.push(fade);
          made[0]!.style.setProperty('fill', `url(#${given.id}-fade-${index})`);
        }
        for (const part of made) {
          part.setAttribute('fill-opacity', '0.5');
          parts.push(part);
        }
      }
      if (one.kind !== 'point') parts.push(paint(shape('path', { d: path, 'stroke-width': 2, 'stroke-dasharray': dashOf(one, index), 'stroke-linejoin': 'round' }), 'none', colourOf(one.colour)));
    }
    if (one.kind === 'area' && !one.dots) continue;
    own.forEach((span, at) => {
      if (span === undefined || outside(at) || (bare && one.kind === 'line' && !one.dots)) return;
      const size = numberIn(rows[at], one.size);
      const scale = one.size === '' || size === undefined || !largest[index] ? 1 : 1 + Math.sqrt(Math.max(size, 0) / largest[index]!) * 4;
      const [x, y] = point(place(at), high(span.to, one.axis));
      const mark = marker(index, one.colour, x, y, scale);
      if (scale > 1) mark.setAttribute('fill-opacity', '0.75');
      parts.push(mark);
      if (given.values !== undefined) over.push(words(x, y - em * 0.9, 'middle', writing(given.values, given.names[index] ?? '', given.write(span.value, one.axis)), INK));
    });
  }
  if (fitted) rowLabels();

  given.lines.forEach(line => {
    const stroke = `var(--color-${line.tone ?? 'text'})`;
    const pattern = line.dash === undefined ? '6 3' : NAMED_DASHES[line.dash];
    const attributes = { 'stroke-width': line.strong ? 3 : 1.5, 'stroke-dasharray': pattern };
    if (line.axis === 'x') {
      // Along the rows: at a figure of a number axis, or else at a row's place, counted from 1.
      const along = xScale === undefined ? along0 + band * (line.at - 0.5) : along0 + xShare(line.at) * (along1 - along0);
      if (along < along0 || along > along1) return;
      const from = across ? point(along, left) : point(along, top);
      const to = across ? point(along, right) : point(along, bottom);
      parts.push(paint(shape('line', { x1: round(from[0]), y1: round(from[1]), x2: round(to[0]), y2: round(to[1]), ...attributes }), 'none', stroke));
      const where = line.place ?? 'end';
      if (line.name !== '') parts.push(across ? words(side(where === 'start' ? left : where === 'middle' ? (left + right) / 2 : right), along - em * 0.7, where === 'start' ? after : where === 'middle' ? 'middle' : before, line.name, INK) : words(side(along + em / 4), where === 'start' ? bottom - em * 0.7 : where === 'middle' ? (top + bottom) / 2 : top + em * 0.7, after, line.name, INK));
      return;
    }
    const at = high(line.at, line.axis);
    const [x1, y1] = point(along0, at);
    const [x2, y2] = point(along1, at);
    parts.push(paint(shape('line', { x1: round(x1), y1: round(y1), x2: round(x2), y2: round(y2), ...attributes }), 'none', stroke));
    if (line.name === '') return;
    const where = line.place ?? 'end';
    if (across) parts.push(words(x1, where === 'start' ? top + em / 2 : where === 'middle' ? (top + bottom) / 2 : top + em / 2, 'middle', line.name, INK));
    else parts.push(words(side(where === 'start' ? left : where === 'middle' ? (left + right) / 2 : right), at - em * 0.7, where === 'start' ? after : where === 'middle' ? 'middle' : before, line.name, INK));
  });
  parts.push(...over);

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
      let best: number | undefined;
      const far = (at: number): number => (given.numberX ? (spots[at]!.x - x) ** 2 + (spots[at]!.y - y) ** 2 : Math.abs((across ? spots[at]!.y : spots[at]!.x) - (across ? y : x)));
      for (let at = 0; at < rows.length; at += 1) if (!outside(at) && (best === undefined || far(at) < far(best))) best = at;
      return best;
    },
  };
}

/** A sector of a circle, between two turns. With a hole it is a piece of a ring. A large one is cut in two, since one arc cannot close. */
export function sector(cx: number, cy: number, outer: number, inner: number, from: number, to: number): string {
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
  const lead = given.outside === true && given.values !== undefined;
  const outer = round(Math.max(Math.min(width, height) / 2 - (lead ? given.em * 2.5 : 2), 1));
  const inner = hole ? round(given.thick === undefined ? outer * 0.6 : Math.max(outer - given.thick, 0)) : 0;
  const parts: SVGElement[] = [patterns(id, 8)];
  const spots: Spot[] = [];
  const ends: number[] = [];
  const over: SVGElement[] = [];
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
    if (given.values !== undefined && share >= 0.04) {
      const text = writing(given.values, given.labels[at] ?? '', given.write(value, 'start'));
      if (lead) {
        const from = onCircle(cx, cy, outer, turn + share / 2);
        const to = onCircle(cx, cy, outer + given.em, turn + share / 2);
        const right = to[0] >= cx;
        over.push(paint(shape('line', { x1: from[0], y1: from[1], x2: to[0], y2: to[1] }), 'none', INK), words(to[0] + (right ? 4 : -4), to[1], right ? 'start' : 'end', text, INK));
      } else over.push(...plate(x, y, given.em, text));
    }
    turn += share;
    ends.push(turn);
  });
  parts.push(...over);
  if (given.middle !== '') parts.push(words(cx, cy, 'middle', given.middle, INK));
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

/** A set cell's side, in the drawing's own letter size. `fit` has none: the cells share the room. */
export const CELL_EMS = { fit: 0, small: 0.75, regular: 1.6, large: 2.6 } as const;

/**
 * A grid of cells, a column for each row of the data and a line for each series. A larger value is a larger, fuller square,
 * never only a colour. With `tint` every cell is one size, a larger value is a fuller tint, and its figure is written in it.
 */
export function cells(given: PlotGiven): Drawing {
  const { width, em, rtl, rows, series, labels, names } = given;
  // Words over chosen columns take a line above the grid, and no names are written under it.
  const tops = given.tops;
  const head = tops === undefined ? 0 : em * 1.6;
  const height = given.height - head;
  const side = (x: number): number => (rtl ? width - x : x);
  const left = Math.min(Math.max(0, ...names.map(name => name.length)) * em * 0.6 + em, width / 3);
  const turned = given.turn === true;
  const bottom = height - (turned ? Math.min(Math.max(0, ...labels.map(label => wide(label, em))), height / 3) + em : em * 1.8);
  const gap = { none: 0, small: 2, regular: 4 }[given.cellgap ?? 'small'];
  const set = CELL_EMS[given.cellsize ?? 'fit'] * em;
  let across = (width - left) / Math.max(rows.length, 1);
  let down = bottom / Math.max(series.length, 1);
  // A set size is kept while it fits.
  if (set > 0) {
    across = Math.min(across, set + gap);
    down = Math.min(down, set + gap);
  }
  const all = series.flatMap(one => rows.flatMap(row => numberIn(row, one.value) ?? []));
  const top = Math.max(0, ...all.map(Math.abs));
  const ranged = given.min !== undefined || given.max !== undefined;
  const low = given.min ?? 0;
  const span = (given.max ?? top) - low;
  const parts: SVGElement[] = given.banded ? [patterns(given.id, BANDS)] : [];
  const over: SVGElement[] = [];
  const bands = bandsOf(all, given.min, given.max);
  series.forEach((one, line) => {
    if (one.value === '') return;
    parts.push(words(side(left - em / 2), down * (line + 0.5), rtl ? 'start' : 'end', names[line] ?? ''));
    rows.forEach((row, at) => {
      const value = numberIn(row, one.value);
      if (value === undefined) return;
      const share = ranged ? (span === 0 ? 0 : Math.min(Math.max((value - low) / span, 0), 1)) : top === 0 ? 0 : Math.abs(value) / top;
      const whole = Math.max(Math.min(across, down) - gap, 1);
      const size = given.tint || given.banded ? whole : Math.max(whole * (0.3 + 0.7 * Math.sqrt(share)), 1);
      const [x, y] = [side(left + across * (at + 0.5)), down * (line + 0.5)];
      const square = (): SVGElement => shape('rect', { x: round(x - size / 2), y: round(y - size / 2), width: round(size), height: round(size), rx: 2 });
      if (given.banded) {
        // Every line of the grid takes the first one's colour, so the key's bands are the cells' own.
        const band = bands.of(value);
        const made = filled(square, given.id, band, series[0]!.colour);
        made[0]!.setAttribute('fill-opacity', String(0.35 + 0.65 * ((band + 0.5) / BANDS)));
        parts.push(...made);
      } else {
        const made = square();
        made.setAttribute('fill-opacity', String(round(given.tint ? 0.2 + 0.8 * share : 0.35 + 0.65 * share)));
        parts.push(paint(made, colourOf(one.colour)));
      }
      if (given.values === undefined) return;
      const text = writing(given.values, names[line] ?? '', given.write(value, one.axis));
      if (wide(text, em) <= size && em * 1.2 <= size) over.push(...plate(x, y, em, text));
    });
  });
  const every = Math.max(1, Math.ceil((turned ? em * 1.2 : Math.max(0, ...labels.map(label => label.length)) * em * 0.6 + em / 2) / Math.max(across, 1)));
  const under = down * series.length;
  labels.forEach((label, at) => {
    if (tops !== undefined || at % every !== 0) return;
    const x = side(left + across * (at + 0.5));
    if (!turned) parts.push(words(x, under + em, 'middle', label));
    else {
      const word = words(x, under + em / 2, 'end', label);
      word.setAttribute('transform', `rotate(-90 ${round(x)} ${round(under + em / 2)})`);
      parts.push(word);
    }
  });
  parts.push(...over);
  const spots = rows.map((_, at) => ({ x: side(left + across * (at + 0.5)), y: head + down / 2 }));
  if (tops !== undefined) {
    const moved = shape('g', { transform: `translate(0 ${round(head)})` });
    moved.append(...parts);
    parts.length = 0;
    parts.push(moved);
    // Each from the start of its column, so the last of a month is not cut.
    tops.forEach((top, at) => {
      if (top !== '') parts.push(words(side(left + across * at), em * 0.8, rtl ? 'end' : 'start', top));
    });
  }
  return { parts, spots, nearest: (x, y) => (side(x) < left || y - head > under || side(x) > left + across * rows.length || rows.length === 0 ? undefined : Math.min(rows.length - 1, Math.floor((side(x) - left) / across))) };
}
