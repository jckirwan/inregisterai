import { describe, expect, test } from 'bun:test';
import { LOADS, measured, siteTasks, traced, written } from './measure.ts';
import type { Load, TraceEvent } from './measure.ts';

const on = { tid: 1, pid: 1 };
/** A task of 120 ms before the wake, then the one the wake is in, of 90 ms, and one on another thread. */
const TRACE: readonly TraceEvent[] = [
  { name: 'RunTask', ts: 0, dur: 120_000, ...on },
  { name: 'UpdateLayoutTree', ts: 1_000, dur: 7_000, ...on },
  { name: 'RunTask', ts: 200_000, dur: 90_000, ...on },
  { name: 'wake', ts: 201_000, ...on },
  { name: 'UpdateLayoutTree', ts: 210_000, dur: 30_000, ...on },
  { name: 'RunTask', ts: 300_000, dur: 500_000, tid: 2, pid: 1 },
];
const without = (...names: string[]): TraceEvent[] => TRACE.filter(event => !names.includes(event.name));
const missing = (load: Load<unknown>): string | undefined => ('missing' in load ? load.missing : undefined);
const quiet = (): void => undefined;

describe('reading a trace', () => {
  test('it counts the tasks and the style work of the page’s own thread, from the wake on', () => {
    const load = traced(TRACE);
    if ('missing' in load) throw new Error(load.missing);
    expect(load.seen.tasks).toEqual([{ from: 200_000, ms: 90 }]);
    expect([load.seen.total(['UpdateLayoutTree']), load.seen.before(['UpdateLayoutTree'])]).toEqual([30, 7]);
  });

  test('one without the wake is no measure, and neither is one without tasks or style work, or with a part lost', () => {
    expect(missing(traced(without('wake')))).toContain('no wake was seen');
    expect(missing(traced([]))).toContain('no wake was seen');
    expect(missing(traced(without('RunTask')))).toContain('no task');
    expect(missing(traced(without('UpdateLayoutTree')))).toContain('no style work');
    expect(missing(traced(TRACE, true))).toContain('lost part of the trace');
  });
});

describe('a load that is not a measure', () => {
  test('fails the run when it stays so, and says which page and what was not seen', async () => {
    let loads = 0;
    const run = measured('/drawPage', async () => ((loads += 1), traced(without('wake'))), quiet);
    await expect(run).rejects.toThrow(/^FAIL \/drawPage: no wake was seen.* in 3 loads\. Nothing was measured/);
    expect(loads).toBe(LOADS);
  });

  test('is made again, and what it gave never becomes a figure', async () => {
    const loads = [traced(without('wake')), traced([]), traced(TRACE)];
    const said: string[] = [];
    const seen = await measured('/drawPage', async () => loads.shift() as Load<{ tasks: readonly { ms: number }[] }>, line => said.push(line));
    expect(seen.tasks.map(task => task.ms)).toEqual([90]);
    expect(said).toHaveLength(2);
  });
});

test('a page that woke and was not drawn, said nothing, or asked nothing again is no measure', () => {
  const said = { define: 90, layer: 10, draw: 40, live: 300, records: 0, asked: 1 };
  expect(written(said, true)).toEqual({ seen: said });
  expect('seen' in written({ ...said, asked: 0 }, false)).toBe(true);
  expect(missing(written(undefined, true))).toContain('did not say');
  expect(missing(written({ ...said, live: 0 }, true))).toContain('never drawn');
  expect(missing(written({ ...said, asked: 0 }, true))).toContain('never asked');
});

test('a page of the demo site with no long task counts only when it was awake and long tasks are reported', () => {
  expect(siteTasks({ tasks: [], awake: true, watched: true })).toEqual({ seen: [] });
  expect(missing(siteTasks({ tasks: [], awake: false, watched: true }))).toContain('no wake was seen');
  expect(missing(siteTasks({ tasks: [], awake: true, watched: false }))).toContain('does not report long tasks');
  expect(missing(siteTasks({ awake: true, watched: true }))).toContain('does not report long tasks');
});
