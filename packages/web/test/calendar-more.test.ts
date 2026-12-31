import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';

const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'calendar-more.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
const seen = (): Record<string, unknown> => JSON.parse(run.stdout.toString().trim().split('\n').at(-1) ?? '{}') as Record<string, unknown>;

describe('the grid of periods, the week and the dial (0202)', () => {
  test('a grid of months has no heads and picks a month', () => {
    expect(seen()['months']).toEqual({ heads: 0, cells: 12, stop: '2026-03-01', down: '2026-06-01', heard: [{ change: { start: '2026-09', end: '' } }] });
  });

  test('one press takes a whole week', () => {
    expect(seen()['week']).toEqual({ picked: 7, heard: [{ change: { start: '2026-12-14', end: '2026-12-20' } }] });
  });

  test('a press on a wider level goes down and picks nothing', () => {
    expect(seen()['view']).toEqual([{ view: { view: '', month: '2026-03' } }]);
  });

  test('two letter weekdays, words in a day and a prompt read and not drawn', () => {
    expect(seen()['settings']).toEqual({ head: 2, note: true, unseen: true });
  });

  test('a dial goes round, and sends its value', () => {
    expect(seen()['dial']).toEqual({ now: '0', name: 'Angle', sent: '0', heard: [{ change: { value: 0 } }] });
  });
});
