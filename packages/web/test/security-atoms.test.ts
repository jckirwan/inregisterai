import { beforeAll, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, unknown> = {};

beforeAll(() => {
  const spawned = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'security-atoms.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = spawned.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as typeof seen;
  if (seen['errors'] === undefined) throw new Error(spawned.stderr.toString());
}, 120_000);

test('nothing is said on the console', () => {
  expect(seen['errors']).toEqual([]);
});

test('a frame that is let do less is loaded again as a new one', () => {
  expect(seen['embed']).toEqual({ replaced: true, gone: true, sandbox: 'allow-forms', src: 'https://example.com/a', frames: 1 });
});

test("a server's drawing frames nothing, since it cannot know the page's own site", () => {
  expect(seen['server']).toBeNull();
});

test('a value with half a character does not stop the tree', () => {
  expect(seen['tree']).toBe(2);
});

test('stops, numbered lines, flows and the events one follows are bounded', () => {
  expect({ stops: seen['stops'], numbered: seen['numbered'], flows: seen['flows'], after: seen['after'] }).toEqual({ stops: 32, numbered: true, flows: { quick: true, spots: 4000 }, after: 32 });
});

test('nothing is dictated into a password field', () => {
  expect(seen['dictate']).toEqual([1, 0]);
});

test('a description named with any id, and a very detailed border, do not stop the drawing', () => {
  expect({ describedby: seen['describedby'], border: seen['border'] }).toEqual({ describedby: 'a\nb', border: 'drawn' });
});
