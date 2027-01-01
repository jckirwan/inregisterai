/** Bars that run down, a clock face, rows of a tree with blocks, a grid's column words and an event cut to a line (0216). */
import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { behaviour as timeLeft } from '../src/behaviours/time-left.ts';

let seen: Record<string, any> = {};

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'marks-and-clocks.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  expect(run.stderr.toString()).not.toContain('error');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}');
}, 60_000);

test('a paused clock holds and goes on with what was left', async () => {
  const said: unknown[] = [];
  const element = { ownerDocument: new EventTarget() };
  const one = timeLeft.attach({ element, raise: (event: string) => said.push(event) } as never);
  one.update({ active: true, seconds: 1, warn: 0.5 });
  one.update({ active: true, seconds: 1, warn: 0.5, paused: true });
  await Bun.sleep(1100);
  expect(said).not.toContain('done');
  one.update({ active: true, seconds: 1, warn: 0.5, paused: false });
  await Bun.sleep(1100);
  expect(said).toContain('done');
  one.detach();
});

describe('drawn', () => {
  test('a straight bar takes a width step and says its value in the page words', () => {
    expect(seen['bar'].classes).toContain('ir-width-thumb');
    expect(seen['bar'].said).toBe('3 of 8 files');
  });
  test('the thumb of a clock face says the chosen number', () => {
    expect(seen['dial']).toBe('7');
  });
  test('a tree row has its block at the end, is named by all it shows, and only the row in hand lets Tab into it', () => {
    expect(seen['tree']).toEqual([
      { names: null, starts: 'One', block: 'Open', tab: null },
      { names: null, starts: 'Two', block: 'Share', tab: '-1' },
    ]);
  });
  test('words stand over the chosen columns only', () => {
    expect(seen['cells']).toContain('March');
    expect(seen['cells']).not.toContain('b');
  });
  test('an event is cut to one line where asked', () => {
    expect(seen['schedule']).toBe(2);
  });
});
