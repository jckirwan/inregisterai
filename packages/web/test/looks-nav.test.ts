import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, any> = {};

beforeAll(() => {
  const spawned = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'looks-nav.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = spawned.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as Record<string, any>;
  if (seen.moves === undefined) throw new Error(spawned.stderr.toString());
}, 120_000);

describe('menus, current rows and slides (0215)', () => {
  test('the rows of an inline submenu are choices only while it shows', () => {
    expect(seen.closed).toEqual(['One']);
    expect(seen.all).toEqual(['One', 'Two']);
    expect(seen.open).toEqual(['One', 'Two']);
  });

  test('a current row with a link and an action is marked on its link', () => {
    expect(seen.marked).toEqual({ link: 'page', row: null });
    expect(seen.unmarked).toBeNull();
  });

  test('an arrow key moves the slides, and not from a field', () => {
    expect(seen.moves).toEqual(['b']);
  });
});
