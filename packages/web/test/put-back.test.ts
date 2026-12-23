import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, Record<string, unknown>> & { errors: string[]; typed: unknown };

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'put-back.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as typeof seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe.each(['toggle-button', 'switch', 'checkbox'])('a %s whose save did not work shows the data again (0093)', use => {
  const of = (name: string): unknown => seen[use]?.[name];

  test('bound to data, tied straight or raised through two compositions', () => {
    expect([of('straight fails'), of('raised fails'), of('off')]).toEqual([[true, false], [true, false], [false, true]]);
  });

  test('a save that works leaves it as pressed', () => {
    expect([of('straight works'), of('raised works'), of('held works'), of('unbound works')]).toEqual(Array(4).fill([true, true]));
  });

  test('the same control, with its focus, and no walk of the page', () => {
    expect(of('same')).toEqual({ focus: true, reads: 0 });
  });

  test('data that changed meanwhile wins, and is still followed after', () => {
    expect([of('data wins'), of('data after')]).toEqual([true, false]);
  });

  test('bound to nothing, it goes back to what it showed before the press', () => {
    expect(of('unbound fails')).toEqual([true, false]);
  });

  test('bound to a local value, or with no action behind the press, it stays as pressed', () => {
    expect([of('held fails'), of('quiet')]).toEqual([[true, true], true]);
  });
});

test('the newest press decides, whichever run ends first', () => {
  expect(seen['many']).toEqual({ older: true, newest: false, early: false, late: true });
});

test('a text field keeps what was typed, and a mixed box is mixed again', () => {
  expect(seen.typed).toBe('half a word');
  expect(seen['mixed']).toEqual([false, true, true] as never);
});

test('in a group where one is pressed, the one that was unpressed is pressed again', () => {
  const [left, middle, right] = [[true, false, false], [false, true, false], [false, false, true]];
  expect(seen['groups']).toEqual({
    'group-change fails': [middle, left],
    'group-change works': [middle, middle],
    'group-choose fails': [middle, left],
    'group-choose works': [middle, middle],
    'group-unbound fails': [[false, true], [true, false]],
    'group-unbound works': [[false, true], [false, true]],
    two: [right, left],
  });
});

test('a run that is cancelled lets go of its group, and the star goes back', () => {
  expect(seen['cancelled']).toEqual({ held: [true, true], after: [false, false], shows: false });
});

test('nothing is said on the console', () => {
  expect(seen.errors.filter(said => !said.includes('given no plan'))).toEqual([]);
});
