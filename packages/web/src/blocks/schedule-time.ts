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
