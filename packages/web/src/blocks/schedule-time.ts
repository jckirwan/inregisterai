/**
 * The times of a schedule (0182), with no page. A time is what a clock on the wall says, such as `2026-06-01T09:30`, with no
 * time zone, so nobody's machine moves it. Inside, it is minutes counted from the start of 1970, as if every day were alike.
 */

const MOMENT = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/;

export const DAY = 24 * 60;

export function readMoment(value: unknown): number | undefined {
  const match = typeof value === 'string' ? MOMENT.exec(value) : null;
  if (match === null) return undefined;
  const [, year, month, day, hour = '0', minute = '0'] = match;
  const at = Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute));
  return Number.isNaN(at) ? undefined : at / 60_000;
}

export function writeMoment(minutes: number): string {
  return new Date(minutes * 60_000).toISOString().slice(0, 16);
}

export interface Span {
  readonly start: number;
  readonly end: number;
}

/**
 * Which lane each span sits in, and how many lanes its cluster has, so spans that overlap stand side by side. A cluster is a run
 * of spans each of which overlaps an earlier one of the run. The spans are given in order of their start.
 */
export function lanesOf(spans: readonly Span[]): readonly { readonly lane: number; readonly lanes: number }[] {
  const out: { lane: number; lanes: number }[] = [];
  let ends: number[] = [];
  let cluster: number[] = [];
  let until = -Infinity;
  const close = (): void => {
    for (const at of cluster) out[at]!.lanes = ends.length;
    ends = [];
    cluster = [];
  };
  spans.forEach((span, at) => {
    if (span.start >= until) close();
    let lane = ends.findIndex(end => end <= span.start);
    if (lane < 0) lane = ends.length;
    ends[lane] = span.end;
    until = Math.max(until === -Infinity ? span.end : until, span.end);
    cluster.push(at);
    out[at] = { lane, lanes: 1 };
  });
  close();
  return out;
}

/** One resource as a row shows it: how far in it stands, whether others are under it, and whether they are shown. */
export interface ResourceRow {
  readonly id: string;
  readonly name: string;
  readonly depth: number;
  readonly branch: boolean;
  readonly open: boolean;
}

/**
 * The resources as a tree, as the rows that show: each under the one its `parent` names, in the order given, with nothing
 * under one that is closed. One whose parent is not in the list stands at the top, and so does one of a ring of parents, so
 * none is ever lost. `folded` says what a person opened or closed, over what the resource says with `closed`.
 */
export function treeRows(resources: readonly Readonly<Record<string, unknown>>[], folded: ReadonlyMap<string, boolean>): readonly ResourceRow[] {
  const byId = new Map(resources.map(one => [one['id'] as string, one]));
  const under = new Map<string, Readonly<Record<string, unknown>>[]>();
  const top: Readonly<Record<string, unknown>>[] = [];
  for (const one of resources) {
    const parent = one['parent'];
    if (typeof parent !== 'string' || parent === one['id'] || !byId.has(parent)) {
      top.push(one);
      continue;
    }
    const list = under.get(parent);
    if (list === undefined) under.set(parent, [one]);
    else list.push(one);
  }
  const rows: ResourceRow[] = [];
  const seen = new Set<string>();
  // With a list of its own, since data says how deep the tree goes.
  const walk = (from: Readonly<Record<string, unknown>>): void => {
    const next: [Readonly<Record<string, unknown>>, number, boolean][] = [[from, 0, true]];
    for (let at = next.pop(); at !== undefined; at = next.pop()) {
      const [one, depth, shown] = at;
      const id = one['id'] as string;
      if (seen.has(id)) continue;
      seen.add(id);
      const children = under.get(id) ?? [];
      const open = !(folded.get(id) ?? one['closed'] === true);
      if (shown) rows.push({ id, name: typeof one['name'] === 'string' ? one['name'] : id, depth, branch: children.length > 0, open });
      // The last goes in first, so they come out in the order given.
      for (let index = children.length - 1; index >= 0; index -= 1) next.push([children[index]!, depth + 1, shown && open]);
    }
  };
  for (const one of top) walk(one);
  // A ring of parents has no top: each is said once, at the top.
  for (const one of resources) walk(one);
  return rows;
}
