import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

/** A shell drawn once from the registry, with a named place the site fills (0106). */
let seen: Record<string, unknown[]>;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'places.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  expect(run.stderr.toString()).toBe('');
  seen = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) ?? '{}') as typeof seen;
}, 60_000);

describe("a page's place for the site's content", () => {
  test('is one element, the same one asked for before the shell is drawn, and holds another ir-page', () => {
    expect(seen['one']).toEqual([true, true, 'ir-stack', true, 1]);
  });

  test("keeps the shell's elements, and what was typed and focus, as the page inside and the language change", () => {
    expect(seen['two']).toEqual([true, true, true, 'kept', true]);
  });

  test("leaves the site's own content alone as the shell is brought up to date", () => {
    expect(seen['own']).toEqual([true, true, true]);
  });

  test('is empty from a server, and taking the page over keeps it and what was put in it', () => {
    expect([seen['served'], seen['adopted']]).toEqual([[true, 0], [true, true, true]]);
  });

  test('passes the check', () => {
    expect(seen['check']).toEqual([]);
  });
});
