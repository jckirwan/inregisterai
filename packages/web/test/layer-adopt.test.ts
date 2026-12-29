import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, unknown>;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'layer-adopt.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as typeof seen;
  if (seen['outlet'] === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('a page a server drew with a layer on it (issue 449)', () => {
  test('keeps every element inside the layer’s children when the page wakes', () => {
    expect(seen['nested']).toEqual({ words: ['One', 'Two', 'Three'], sameNodes: true, added: 0, removed: 0 });
  });

  test('keeps the name of a place for the site’s own content that sits straight in the layer', () => {
    expect(seen['outlet']).toEqual({ named: true, found: true, kept: true, places: 1 });
  });
});
