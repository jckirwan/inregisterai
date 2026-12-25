import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, any> = {};

beforeAll(() => {
  const spawned = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'tables-text-recipes.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = spawned.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as Record<string, any>;
  if (seen.errors === undefined) throw new Error(spawned.stderr.toString());
}, 120_000);

test('nothing is said on the console', () => {
  expect(seen.errors).toEqual([]);
});

describe('the timeline (#375)', () => {
  test('is a list whose items each have a marker, and a line to the next but not after the last', () => {
    expect(seen.timeline).toEqual({ role: 'list', items: ['listitem', 'listitem', 'listitem'], lines: [1, 1, 0], said: ['Done', 'Failed', 'Note'], symbols: [1, 1, 1], words: [3, 1, 1] });
  });
});

describe('the short pager (#375)', () => {
  test('says which records are shown, and moves a page at a time', () => {
    expect(seen.named).toBe('Pages of orders');
    expect(seen.pages).toEqual([
      { range: '1-5 of 12', buttons: ['Next'], off: ['Previous'] },
      { range: '6-10 of 12', buttons: ['Previous', 'Next'], off: [] },
      { range: '11-12 of 12', buttons: ['Previous'], off: ['Next'] },
      { range: '6-10 of 12', buttons: ['Previous', 'Next'], off: [] },
    ]);
  });

  test('takes its words from content in each language', () => {
    expect(seen.spoken).toEqual({ es: '1-5 de 12', fr: '1-5 sur 12' });
  });
});
