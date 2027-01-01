import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, any> = {};

beforeAll(() => {
  const spawned = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'data-tree.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = spawned.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as typeof seen;
  if (seen['errors'] === undefined) throw new Error(spawned.stderr.toString());
}, 120_000);

test('nothing is said on the console', () => {
  expect(seen['errors']).toEqual([]);
});

describe('a tree drawn from data', () => {
  test('opens a branch with the arrows, goes into it and chooses', () => {
    expect(seen['keys']).toEqual({ rows: ['1 docs', '2 one', '2 two', '1 notes'], at: 'one', said: ['select "one"'] });
  });

  test('says a branch is ticked when every row in it is', () => {
    expect(seen['ticks']).toEqual(['1 docs true', '2 one true', '2 two true', '1 notes false']);
  });

  test('moves a row out of its branch by the keys, and says so', () => {
    expect(seen['moved']).toEqual({ rows: ['1 docs', '2 two', '1 one', '1 notes'], said: ['move "one" "" 2'], aloud: 'One: moved' });
  });

  test('in a field keeps the focus on the field and shows what was chosen', () => {
    expect(seen['field']).toEqual({ focus: true, words: 'Notes', open: 'false' });
  });
});

test('the tree recipe loads a branch as ticked when every row in it is named', () => {
  expect(seen['recipe']).toEqual(['true', 'true', 'true']);
});
