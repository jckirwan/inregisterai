import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

type Seen = Record<'required' | 'disabled' | 'wheel' | 'looks', Record<string, unknown>> & Record<'points' | 'started' | 'added' | 'removed' | 'errors', unknown[]>;
let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'forms-second-round.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('fields and choices, the second round (0214)', () => {
  test('a required drawn list stops its form and says why until a choice is made', () => {
    expect(seen.required).toEqual({ before: false, said: 'Pick one', after: true, cleared: true });
  });
  test('a list that is off chooses nothing and says why', () => {
    expect(seen.disabled).toEqual({ says: 'true', chosen: false, reason: true });
  });
  test('the choice in focus is told', () => {
    expect(seen.points.length).toBeGreaterThan(0);
  });
  test('the hue ring turns with the arrows', () => {
    expect(seen.wheel).toEqual({ now: '1' });
  });
  test('gradient stops are added and taken away, never under two', () => {
    expect(seen.started).toEqual([2, '#000000 0, #ffffff 100']);
    expect(seen.added).toEqual([3, '#000000 0, #808080 50, #ffffff 100']);
    expect(seen.removed).toEqual([2, '#000000 0, #ffffff 100']);
  });
  test('a round field, a toned slider and a weighted toggle that is not pressed', () => {
    expect(seen.looks).toEqual({ round: true, tone: 'var(--color-success)', weight: [true, false] });
    expect(seen.errors).toEqual([]);
  });
});
