/**
 * The looks of a plot that are not two straight axes (0203): marks round a centre, stages that narrow, tiles, a grid of a
 * hundred, shapes on a map and flows between places. Each draws from the same rows and series as the rest.
 */
import { arcPath, onCircle, round } from './arc.ts';
import { numberIn, reach, scaleOf, shareOf, spansOf } from './plot-data.ts';
import type { Row } from './plot-data.ts';
import { colourOf, dashOf, filled, INK, LINE, marker, patterns, plate, sector, SURFACE, wide, words, writing } from './plot-draw.ts';
import type { Drawing, PlotGiven, Spot } from './plot-draw.ts';
import { paint, shape } from './svg.ts';

/** The first series' figure in each row, nought at the least. */
export function parted(given: PlotGiven): readonly number[] {
  const field = given.series[0]?.value ?? '';
  return given.rows.map(row => Math.max(numberIn(row, field) ?? 0, 0));
}

/** A filled part with its pattern, kept apart from its neighbours by a line of the page's own colour. */
function part(d: string, id: string, at: number): SVGElement[] {
  const [fill, ...over] = filled(() => shape('path', { d }), id, at, (at % 8) + 1);
  fill!.style.setProperty('stroke', SURFACE);
  fill!.setAttribute('stroke-width', '2');
  return [fill!, ...over];
}

function written(given: PlotGiven, at: number, value: number, x: number, y: number, room: number, tall: number): SVGElement[] {
  if (given.values === undefined) return [];
  const text = writing(given.values, given.labels[at] ?? '', given.write(value, 'start'));
  return wide(text, given.em) <= room && given.em * 1.2 <= tall ? plate(x, y, given.em, text) : [];
}

/** Marks round a centre, a spoke for each row: a polygon for each series over a web of rings. */
export function radar(given: PlotGiven): Drawing {
  const { width, height, em, rtl, rows, series, labels, id } = given;
  const spans = spansOf(rows, series);
  const [low, high] = reach(series, spans, 'start');
  const scale = scaleOf(low, high, given.min, given.max);
  const cx = width / 2;
  const cy = height / 2;
  const room = Math.min(Math.max(0, ...labels.map(label => wide(label, em))), width / 4);
  const outer = Math.max(Math.min(width / 2 - room - em / 2, height / 2 - em * 1.8), 1);
  const count = Math.max(rows.length, 1);
  const at = (row: number, radius: number): readonly [number, number] => {
    const [x, y] = onCircle(cx, cy, radius, row / count);
    return [rtl ? round(width - x) : x, y];
  };
  const radius = (value: number): number => shareOf(scale, value) * outer;
  const ring = (r: number): string => `M${rows.map((_, row) => at(row, r).join(' ')).join('L')}Z`;
  const parts: SVGElement[] = [patterns(id, series.length)];
  if (rows.length > 0) {
    for (const mark of scale.marks) if (radius(mark) > 0) parts.push(paint(shape('path', { d: ring(radius(mark)) }), 'none', LINE));
    rows.forEach((_, row) => {
      const [x, y] = at(row, outer);
      parts.push(paint(shape('line', { x1: round(cx), y1: round(cy), x2: x, y2: y }), 'none', LINE));
      const [lx, ly] = at(row, outer + em * 0.8);
      parts.push(words(lx, ly, Math.abs(lx - cx) < 1 ? 'middle' : lx > cx ? 'start' : 'end', labels[row] ?? ''));
    });
  }
  series.forEach((one, index) => {
    const own = spans[index] ?? [];
    const points = own.flatMap((span, row) => (span === undefined ? [] : [{ row, value: span.to, spot: at(row, radius(span.to)) }]));
    if (points.length === 0) return;
    const d = `M${points.map(each => each.spot.join(' ')).join('L')}Z`;
    if (one.kind === 'area' || one.kind === 'bar') {
      for (const made of filled(() => shape('path', { d }), id, index, one.colour)) {
        made.setAttribute('fill-opacity', '0.35');
        parts.push(made);
      }
    }
    if (one.kind !== 'point') parts.push(paint(shape('path', { d, 'stroke-width': 2, 'stroke-dasharray': dashOf(one, index), 'stroke-linejoin': 'round' }), 'none', colourOf(one.colour)));
    for (const each of points) {
      parts.push(marker(index, one.colour, ...each.spot));
      if (given.values !== undefined) parts.push(words(each.spot[0], each.spot[1] - em * 0.9, 'middle', given.write(each.value, one.axis), INK));
    }
  });
  if (rows.length > 0) for (const mark of scale.marks) parts.push(words(cx + 3, cy - radius(mark), 'start', given.write(mark, 'start')));
  const spots = rows.map((_, row) => {
    const [x, y] = at(row, outer * 0.75);
    return { x, y };
  });
  return {
    parts,
    spots,
    nearest: (x, y) => {
      if (Math.hypot(x - cx, y - cy) > outer + em || rows.length === 0) return undefined;
      const turn = (Math.atan2(y - cy, (rtl ? width - x : x) - cx) / (2 * Math.PI) + 1.25) % 1;
      return Math.round(turn * count) % count;
    },
  };
}

/** Bars round a centre: a wedge for each row that grows outward, or, with `across`, a ring for each row that sweeps round. */
export function radial(given: PlotGiven): Drawing {
  const { width, height, em, rtl, rows, series, labels, id, across } = given;
  const spans = spansOf(rows, series);
  const [low, high] = reach(series, spans, 'start', [0]);
  const scale = scaleOf(low, high, given.min, given.max);
  const cx = width / 2;
  const cy = height / 2;
  const outer = Math.max(Math.min(width, height) / 2 - (across ? 2 : em * 1.8), 1);
  const slots = [...new Set(series.flatMap((one, index) => (one.value === '' ? [] : [one.stack === '' ? `${index}` : one.stack])))];
  const count = Math.max(rows.length, 1);
  const side = (x: number): number => (rtl ? round(width - x) : round(x));
  const hole = across ? outer * 0.3 : 0;
  const deep = (outer - hole) / count;
  /** The most a ring sweeps, so its start and its end are told apart and the names have room. */
  const sweep = 0.75;
  const parts: SVGElement[] = [patterns(id, series.length)];
  const spots: Spot[] = [];
  rows.forEach((_, row) => {
    series.forEach((one, index) => {
      const span = spans[index]?.[row];
      if (span === undefined) return;
      const slot = slots.indexOf(one.stack === '' ? `${index}` : one.stack);
      const from = shareOf(scale, span.from);
      const to = shareOf(scale, span.to);
      let d: string;
      if (across) {
        const thick = (deep * 0.8) / slots.length;
        const far = outer - row * deep - deep * 0.1 - slot * thick;
        const [start, end] = [from * sweep, to * sweep];
        if (end - start <= 0) return;
        const inside = far - thick;
        d = `${arcPath(cx, cy, far, start, end)}L${onCircle(cx, cy, inside, end).join(' ')}A${inside} ${inside} 0 0 0 ${onCircle(cx, cy, inside, start).join(' ')}Z`;
      } else {
        const each = 1 / count;
        const wideness = (each * 0.8) / slots.length;
        const start = row * each + each * 0.1 + slot * wideness;
        if (to <= from) return;
        d = sector(cx, cy, to * outer, from * outer, start, start + wideness);
      }
      const made = filled(() => shape('path', { d }), id, index, one.colour);
      if (rtl) for (const each of made) each.setAttribute('transform', `matrix(-1 0 0 1 ${width} 0)`);
      parts.push(...made);
    });
    const value = numberIn(rows[row], series[0]?.value ?? '') ?? 0;
    if (across) {
      const y = cy - outer + row * deep + deep / 2;
      const text = given.values === undefined ? (labels[row] ?? '') : writing(given.values, labels[row] ?? '', given.write(value, 'start'));
      parts.push(words(side(cx - 4), y, rtl ? 'start' : 'end', text, INK));
      spots.push({ x: side(cx + 4), y });
    } else {
      const turn = (row + 0.5) / count;
      const [lx, ly] = onCircle(cx, cy, outer + em * 0.8, turn);
      parts.push(words(side(lx), ly, Math.abs(lx - cx) < 1 ? 'middle' : side(lx) > cx ? 'start' : 'end', labels[row] ?? ''));
      const [x, y] = onCircle(cx, cy, outer / 2, turn);
      spots.push({ x: side(x), y });
    }
  });
  return {
    parts,
    spots,
    nearest: (x, y) => {
      const far = Math.hypot(x - cx, y - cy);
      if (far > outer || far < hole || rows.length === 0) return undefined;
      if (across) return Math.min(count - 1, Math.floor((outer - far) / deep));
      const turn = (Math.atan2(y - cy, side(x) - cx) / (2 * Math.PI) + 1.25) % 1;
      return Math.min(count - 1, Math.floor(turn * count));
    },
  };
}

/** Stages one under the other, each with straight sloped sides from its own width to the next one's. */
export function funnel(given: PlotGiven): Drawing {
  const { width, height, rows, id } = given;
  const values = parted(given);
  const most = Math.max(0, ...values);
  const tall = height / Math.max(rows.length, 1);
  const half = (value: number): number => (most === 0 ? 0 : (value / most) * (width / 2 - 2));
  const parts: SVGElement[] = [patterns(id, 8)];
  const over: SVGElement[] = [];
  const spots = values.map((value, at) => {
    const top = half(value);
    const foot = half(values[at + 1] ?? value);
    const y = at * tall;
    const cx = width / 2;
    parts.push(...part(`M${round(cx - top)} ${round(y)}H${round(cx + top)}L${round(cx + foot)} ${round(y + tall)}H${round(cx - foot)}Z`, id, at));
    over.push(...written(given, at, value, cx, y + tall / 2, width, tall));
    return { x: cx, y: y + tall / 2 };
  });
  parts.push(...over);
  return { parts, spots, nearest: (x, y) => (x < 0 || x > width || y < 0 || y >= tall * rows.length ? undefined : Math.floor(y / tall)) };
}

/** A triangle cut in layers, the first at its point. A layer is as tall as its share of the whole. */
export function pyramid(given: PlotGiven): Drawing {
  const { width, height, id } = given;
  const values = parted(given);
  const total = values.reduce((sum, one) => sum + one, 0);
  const foot = Math.min(width - 4, height * 1.4) / 2;
  const cx = width / 2;
  const parts: SVGElement[] = [patterns(id, 8)];
  const over: SVGElement[] = [];
  const ends: number[] = [];
  let y = 0;
  const spots = values.map((value, at) => {
    const tall = total === 0 ? 0 : (value / total) * height;
    const [from, to] = [(y / height) * foot, ((y + tall) / height) * foot];
    if (tall > 0) parts.push(...part(`M${round(cx - from)} ${round(y)}H${round(cx + from)}L${round(cx + to)} ${round(y + tall)}H${round(cx - to)}Z`, id, at));
    over.push(...written(given, at, value, cx, y + tall / 2, to * 2, tall));
    const spot = { x: cx, y: y + tall / 2 };
    y += tall;
    ends.push(y);
    return spot;
  });
  parts.push(...over);
  return {
    parts,
    spots,
    nearest: (x, at) => {
      if (total === 0 || at < 0 || at > height || Math.abs(x - cx) > foot) return undefined;
      const found = ends.findIndex(end => at < end);
      return found < 0 ? undefined : found;
    },
  };
}

interface Tile {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Tiles whose area follows their value, packed to fill the box: the list is halved by value and the box cut the same way. */
export function packed(values: readonly number[], width: number, height: number): readonly (Tile | undefined)[] {
  const tiles: (Tile | undefined)[] = values.map(() => undefined);
  const cut = (list: readonly number[], box: Tile): void => {
    if (list.length === 0) return;
    if (list.length === 1) {
      tiles[list[0]!] = box;
      return;
    }
    const total = list.reduce((sum, at) => sum + values[at]!, 0);
    let held = values[list[0]!]!;
    let split = 1;
    while (split < list.length - 1 && held + values[list[split]!]! / 2 < total / 2) {
      held += values[list[split]!]!;
      split += 1;
    }
    const share = held / total;
    const sideways = box.w >= box.h;
    cut(list.slice(0, split), sideways ? { ...box, w: box.w * share } : { ...box, h: box.h * share });
    cut(list.slice(split), sideways ? { x: box.x + box.w * share, y: box.y, w: box.w * (1 - share), h: box.h } : { x: box.x, y: box.y + box.h * share, w: box.w, h: box.h * (1 - share) });
  };
  cut(values.map((_, at) => at).filter(at => values[at]! > 0).sort((a, b) => values[b]! - values[a]!), { x: 0, y: 0, w: width, h: height });
  return tiles;
}

export function tree(given: PlotGiven): Drawing {
  const { width, height, rtl, id } = given;
  const values = parted(given);
  const tiles = packed(values, width, height).map(tile => (tile === undefined || !rtl ? tile : { ...tile, x: width - tile.x - tile.w }));
  const parts: SVGElement[] = [patterns(id, 8)];
  const over: SVGElement[] = [];
  const spots = tiles.map((tile, at) => {
    if (tile === undefined) return { x: 0, y: 0 };
    parts.push(...part(`M${round(tile.x)} ${round(tile.y)}h${round(tile.w)}v${round(tile.h)}h${round(-tile.w)}Z`, id, at));
    over.push(...written(given, at, values[at]!, tile.x + tile.w / 2, tile.y + tile.h / 2, tile.w, tile.h));
    return { x: tile.x + tile.w / 2, y: tile.y + tile.h / 2 };
  });
  parts.push(...over);
  return {
    parts,
    spots,
    nearest: (x, y) => {
      const found = tiles.findIndex(tile => tile !== undefined && x >= tile.x && x <= tile.x + tile.w && y >= tile.y && y <= tile.y + tile.h);
      return found < 0 ? undefined : found;
    },
  };
}

/** A hundred small squares, each row taking as many as its share of the whole in hundredths. */
export function hundred(values: readonly number[]): readonly number[] {
  const total = values.reduce((sum, one) => sum + one, 0);
  if (total === 0) return values.map(() => 0);
  const exact = values.map(value => (value / total) * 100);
  const counts = exact.map(Math.floor);
  const short = 100 - counts.reduce((sum, one) => sum + one, 0);
  exact.map((value, at) => ({ at, rest: value - Math.floor(value) })).sort((a, b) => b.rest - a.rest).slice(0, short).forEach(one => (counts[one.at]! += 1));
  return counts;
}

export function waffle(given: PlotGiven): Drawing {
  const { width, height, rtl, id } = given;
  const each = Math.min(width, height) / 10;
  const left = (width - each * 10) / 2;
  const owners = hundred(parted(given)).flatMap((count, at) => Array.from({ length: count }, () => at));
  const parts: SVGElement[] = [patterns(id, 8)];
  const cell = (index: number): Spot => ({ x: left + (rtl ? 9 - (index % 10) : index % 10) * each, y: Math.floor(index / 10) * each });
  owners.forEach((owner, index) => {
    const { x, y } = cell(index);
    parts.push(...filled(() => shape('rect', { x: round(x + 1), y: round(y + 1), width: round(Math.max(each - 2, 1)), height: round(Math.max(each - 2, 1)), rx: 2 }), id, owner, (owner % 8) + 1));
  });
  const spots = given.rows.map((_, at) => {
    const { x, y } = cell(Math.max(owners.indexOf(at), 0));
    return { x: x + each / 2, y: y + each / 2 };
  });
  return {
    parts,
    spots,
    nearest: (x, y) => {
      const column = Math.floor((x - left) / each);
      const line = Math.floor(y / each);
      if (column < 0 || column > 9 || line < 0 || line > 9) return undefined;
      return owners[line * 10 + (rtl ? 9 - column : column)];
    },
  };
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

/** Where each slice of a sunburst starts and ends, in turns: each inside the one above it, after the ones before it. */
export function turns(values: readonly number[], depths: readonly number[]): readonly (readonly [number, number])[] {
  const total = values.reduce((sum, one, at) => sum + (depths[at] === 0 ? one : 0), 0);
  const cursor: number[] = [0];
  return values.map((value, at) => {
    const depth = depths[at]!;
    const from = cursor[depth] ?? 0;
    const to = from + (total === 0 ? 0 : value / total);
    cursor[depth] = to;
    cursor[depth + 1] = from;
    return [from, to];
  });
}

/** Slices of a whole on several levels, a ring for each level. A slice keeps the colour and pattern of the top one it is in. */
export function sunburst(given: PlotGiven, tree: readonly Branch[]): Drawing {
  const { width, height, em, id } = given;
  const values = parted(given);
  const cx = round(width / 2);
  const cy = round(height / 2);
  const outer = Math.max(Math.min(width, height) / 2 - 2, 1);
  const hole = outer * 0.25;
  const deep = (outer - hole) / (Math.max(0, ...tree.map(one => one.depth)) + 1);
  const spans = turns(values, tree.map(one => one.depth));
  const parts: SVGElement[] = [patterns(id, 8)];
  const over: SVGElement[] = [];
  const spots = tree.map((branch, at) => {
    const [from, to] = spans[at]!;
    const near = round(hole + branch.depth * deep);
    const far = round(hole + (branch.depth + 1) * deep);
    const mid = (from + to) / 2;
    const [x, y] = onCircle(cx, cy, (near + far) / 2, mid);
    if (to > from) {
      parts.push(...part(sector(cx, cy, far, near, from, to), id, branch.top));
      over.push(...written(given, at, values[at]!, x, y, (to - from) * Math.PI * (near + far), Math.max(deep, em * 1.2)));
    }
    return { x, y };
  });
  parts.push(...over);
  return {
    parts,
    spots,
    nearest: (x, y) => {
      const depth = Math.floor((Math.hypot(x - cx, y - cy) - hole) / deep);
      const turn = (Math.atan2(y - cy, x - cx) / (2 * Math.PI) + 1.25) % 1;
      const found = spans.findIndex(([from, to], at) => tree[at]!.depth === depth && turn >= from && turn < to);
      return found < 0 ? undefined : found;
    },
  };
}

type Spot2 = readonly [number, number];
/** A shape on a map: rings of an area, a line, or one point. */
interface Geometry {
  readonly rings: readonly (readonly Spot2[])[];
  readonly closed: boolean;
}

const pairs = (value: unknown): readonly Spot2[] => (Array.isArray(value) ? value.filter((one): one is [number, number] => Array.isArray(one) && Number.isFinite(one[0]) && Number.isFinite(one[1])) : []);
const nested = (value: unknown): readonly unknown[] => (Array.isArray(value) ? value : []);

/** A GeoJSON geometry, or a feature that holds one. Anything else draws nothing. */
export function geometryOf(value: unknown): Geometry | undefined {
  let read = value;
  if (typeof read === 'string') {
    try {
      read = JSON.parse(read);
    } catch {
      return undefined;
    }
  }
  if (typeof read !== 'object' || read === null) return undefined;
  const held = read as { type?: unknown; geometry?: unknown; coordinates?: unknown };
  if (held.type === 'Feature') return geometryOf(held.geometry);
  const at = held.coordinates;
  if (held.type === 'Polygon') return { rings: nested(at).map(pairs), closed: true };
  if (held.type === 'MultiPolygon') return { rings: nested(at).flatMap(one => nested(one).map(pairs)), closed: true };
  if (held.type === 'LineString') return { rings: [pairs(at)], closed: false };
  if (held.type === 'MultiLineString') return { rings: nested(at).map(pairs), closed: false };
  if (held.type === 'Point') return { rings: [pairs([at])], closed: false };
  return undefined;
}

export interface MapGiven {
  /** The field of each row that holds its shape. */
  readonly shape: string;
  readonly mercator: boolean;
  /** How far in a person has zoomed, 1 for the whole map, and the row in the middle of the view. */
  readonly zoom: number;
  readonly centre: number | undefined;
}

/** The bands a map's figures fall in: each has a pattern and a strength of its own, so a band is never told by colour alone. */
export const BANDS = 4;

export function bandsOf(values: readonly number[], min?: number, max?: number): { readonly low: number; readonly high: number; readonly of: (value: number) => number } {
  const low = min ?? (values.length === 0 ? 0 : values.reduce((a, b) => Math.min(a, b)));
  const high = max ?? (values.length === 0 ? 1 : values.reduce((a, b) => Math.max(a, b)));
  return { low, high, of: value => (high === low ? BANDS - 1 : Math.min(BANDS - 1, Math.max(0, Math.floor(((value - low) / (high - low)) * BANDS)))) };
}

/** Shapes from GeoJSON, under a flat or a Mercator projection, filled by the band their figure falls in. */
export function map(given: PlotGiven, held: MapGiven): Drawing {
  const { width, height, rows, series, id } = given;
  const field = series[0]?.value ?? '';
  const colour = series[0]?.colour ?? 1;
  const shapes = rows.map(row => geometryOf(Object.hasOwn(row, held.shape) ? row[held.shape] : undefined));
  const every = shapes.flatMap(one => one?.rings.flat() ?? []);
  const lats = every.map(one => one[1]);
  const mid = lats.length === 0 ? 0 : (lats.reduce((a, b) => Math.min(a, b)) + lats.reduce((a, b) => Math.max(a, b))) / 2;
  const squeeze = held.mercator ? 1 : Math.max(Math.cos((mid * Math.PI) / 180), 0.2);
  const flat = ([lon, lat]: Spot2): Spot2 => {
    if (!held.mercator) return [lon * squeeze, -lat];
    const turned = (Math.min(Math.max(lat, -85), 85) * Math.PI) / 180;
    return [lon, (-Math.log(Math.tan(Math.PI / 4 + turned / 2)) * 180) / Math.PI];
  };
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of every.map(flat)) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  const fit = Math.min((width - 8) / (x1 - x0 || 1), (height - 8) / (y1 - y0 || 1));
  const whole = (one: Spot2): Spot2 => {
    const [x, y] = flat(one);
    return [width / 2 + (x - (x0 + x1) / 2) * fit, height / 2 + (y - (y0 + y1) / 2) * fit];
  };
  const centreOf = (one: Geometry | undefined): Spot2 => {
    const ring = one?.rings.reduce((a, b) => (b.length > a.length ? b : a), [] as readonly Spot2[]) ?? [];
    if (ring.length === 0) return [width / 2, height / 2];
    const placed = ring.map(whole);
    const xs = placed.map(each => each[0]);
    const ys = placed.map(each => each[1]);
    return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  };
  const middle: Spot2 = held.zoom > 1 && held.centre !== undefined ? centreOf(shapes[held.centre]) : [width / 2, height / 2];
  const view = ([x, y]: Spot2): Spot2 => [round((x - middle[0]) * held.zoom + width / 2), round((y - middle[1]) * held.zoom + height / 2)];
  const values = rows.map(row => numberIn(row, field));
  const bands = bandsOf(values.filter(one => one !== undefined), given.min, given.max);
  const parts: SVGElement[] = [patterns(id, BANDS)];
  const over: SVGElement[] = [];
  const drawn = shapes.map(one => one?.rings.map(ring => ring.map(each => view(whole(each)))) ?? []);
  drawn.forEach((rings, at) => {
    const one = shapes[at];
    if (one === undefined) return;
    const value = values[at];
    const band = value === undefined ? undefined : bands.of(value);
    const share = value === undefined ? 0 : Math.min(Math.max((value - bands.low) / (bands.high - bands.low || 1), 0), 1);
    const point = rings.length === 1 && rings[0]!.length === 1;
    const d = point ? '' : rings.filter(ring => ring.length > 1).map(ring => `M${ring.map(each => each.join(' ')).join('L')}${one.closed ? 'Z' : ''}`).join('');
    const make = (): SVGElement => (point ? shape('circle', { cx: rings[0]![0]![0], cy: rings[0]![0]![1], r: round(4 + 8 * Math.sqrt(share)) }) : shape('path', { d, 'fill-rule': 'evenodd' }));
    if (!one.closed && !point) parts.push(paint(make(), 'none', colourOf(colour)));
    else if (band === undefined) parts.push(paint(make(), SURFACE, INK));
    else {
      const [fill, ...hatch] = filled(make, id, band, colour);
      fill!.setAttribute('fill-opacity', String(round(0.35 + 0.65 * share)));
      parts.push(fill!, ...hatch, paint(make(), 'none', INK));
    }
    if (value !== undefined && given.values !== undefined) {
      const [x, y] = view(centreOf(one));
      over.push(...plate(x, y, given.em, writing(given.values, given.labels[at] ?? '', given.write(value, 'start'))));
    }
  });
  parts.push(...over);
  const spots = shapes.map(one => {
    const [x, y] = view(centreOf(one));
    return { x, y };
  });
  const inside = (ring: readonly Spot2[], x: number, y: number): boolean => ring.reduce((found, [ax, ay], at) => {
    const [bx, by] = ring[(at + ring.length - 1) % ring.length]!;
    return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !found : found;
  }, false);
  return {
    parts,
    spots,
    nearest: (x, y) => {
      const found = drawn.findIndex((rings, at) => (shapes[at]?.closed ? rings.filter(ring => inside(ring, x, y)).length % 2 === 1 : rings.some(ring => ring.some(([px, py]) => Math.hypot(px - x, py - y) <= 12))));
      return found < 0 ? undefined : found;
    },
  };
}

/** A node's name, or nothing when a row does not say it. */
export const placeOf = (row: Row, field: string): string => (Object.hasOwn(row, field) && (typeof row[field] === 'string' || typeof row[field] === 'number') ? String(row[field]) : '');

/** Places in columns and a band between two of them as wide as its figure. Each row of the data is one band. */
export function flows(given: PlotGiven, source: string, target: string): Drawing {
  const { width, height, em, rtl, rows, id } = given;
  const values = parted(given);
  const links = rows.map((row, at) => ({ from: placeOf(row, source), to: placeOf(row, target), value: values[at]! }));
  const real = links.filter(link => link.from !== '' && link.to !== '' && link.from !== link.to && link.value > 0);
  const flowing = new Set(real);
  const names = [...new Set(real.flatMap(link => [link.from, link.to]))];
  const column = new Map(names.map(name => [name, 0]));
  // Each place stands past everything that flows into it. A ring of flows stops after as many turns as there are places.
  for (let turn = 0; turn < names.length; turn += 1) {
    for (const link of real) if (column.get(link.to)! <= column.get(link.from)!) column.set(link.to, Math.min(column.get(link.from)! + 1, names.length - 1));
  }
  const sum = (name: string, end: 'from' | 'to'): number => real.reduce((total, link) => total + (link[end] === name ? link.value : 0), 0);
  const size = new Map(names.map(name => [name, Math.max(sum(name, 'from'), sum(name, 'to'))]));
  const last = Math.max(0, ...column.values());
  const columns = Array.from({ length: last + 1 }, (_, at) => names.filter(name => column.get(name) === at));
  const gap = em;
  const unit = Math.min(...columns.map(list => (height - gap * Math.max(list.length - 1, 0)) / (list.reduce((total, name) => total + size.get(name)!, 0) || 1)), height);
  const node = em * 0.7;
  const step = last === 0 ? 0 : (width - node) / last;
  const place = new Map<string, { x: number; y: number; h: number }>();
  columns.forEach((list, at) => {
    let y = (height - list.reduce((total, name) => total + size.get(name)! * unit, 0) - gap * Math.max(list.length - 1, 0)) / 2;
    for (const name of list) {
      const h = size.get(name)! * unit;
      place.set(name, { x: at * step, y, h });
      y += h + gap;
    }
  });
  const side = (x: number): number => round(rtl ? width - x : x);
  const leaving = new Map<string, number>();
  const coming = new Map<string, number>();
  const bands = links.map(link => {
    if (!flowing.has(link)) return undefined;
    const [from, to] = [place.get(link.from)!, place.get(link.to)!];
    const thick = link.value * unit;
    const y0 = from.y + (leaving.get(link.from) ?? 0);
    const y1 = to.y + (coming.get(link.to) ?? 0);
    leaving.set(link.from, (leaving.get(link.from) ?? 0) + thick);
    coming.set(link.to, (coming.get(link.to) ?? 0) + thick);
    return { x0: from.x + node, x1: to.x, y0, y1, thick, colour: names.indexOf(link.from) };
  });
  const parts: SVGElement[] = [patterns(id, 8)];
  for (const band of bands) {
    if (band === undefined) continue;
    const { x0, x1, y0, y1, thick, colour } = band;
    const half = (x0 + x1) / 2;
    const d = `M${side(x0)} ${round(y0)}C${side(half)} ${round(y0)} ${side(half)} ${round(y1)} ${side(x1)} ${round(y1)}V${round(y1 + thick)}C${side(half)} ${round(y1 + thick)} ${side(half)} ${round(y0 + thick)} ${side(x0)} ${round(y0 + thick)}Z`;
    for (const made of part(d, id, colour)) {
      made.setAttribute('fill-opacity', '0.55');
      parts.push(made);
    }
  }
  for (const [name, { x, y, h }] of place) {
    parts.push(paint(shape('rect', { x: side(rtl ? x + node : x), y: round(y), width: round(node), height: round(h) }), INK));
    const end = column.get(name) === last && last > 0;
    parts.push(...plate(side(end ? x - 4 - wide(name, em) / 2 - em * 0.2 : x + node + 4 + wide(name, em) / 2 + em * 0.2), y + h / 2, em, name));
  }
  /** Where the middle of a band is, a share of the way along it. */
  const along = (band: NonNullable<(typeof bands)[number]>, t: number): Spot => {
    const half = (band.x0 + band.x1) / 2;
    const u = 1 - t;
    return {
      x: u * u * u * band.x0 + 3 * u * u * t * half + 3 * u * t * t * half + t * t * t * band.x1,
      y: (u * u * u + 3 * u * u * t) * band.y0 + (3 * u * t * t + t * t * t) * band.y1 + band.thick / 2,
    };
  };
  const spots = bands.map(band => {
    if (band === undefined) return { x: 0, y: 0 };
    const spot = along(band, 0.5);
    return { x: side(spot.x), y: spot.y };
  });
  return {
    parts,
    spots,
    nearest: (x, y) => {
      const at = rtl ? width - x : x;
      const found = bands.findIndex(band => {
        if (band === undefined || at < band.x0 || at > band.x1) return false;
        let [from, to] = [0, 1];
        for (let turn = 0; turn < 20; turn += 1) {
          const half = (from + to) / 2;
          if (along(band, half).x < at) from = half;
          else to = half;
        }
        return Math.abs(along(band, from).y - y) <= Math.max(band.thick / 2, 2);
      });
      return found < 0 ? undefined : found;
    },
  };
}
