import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, unknown> = {};

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'injected-ends.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  seen = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) ?? '{}') as Record<string, unknown>;
}, 60_000);

describe('what a server may have put where an atom writes', () => {
  test('a tree keeps only the box it makes, at the end of a row that has one', () => {
    expect(seen['ends']).toEqual([['span One'], []]);
  });

  test('a tree taken over with no `endrows` keeps no end a server wrote', () => {
    expect(seen['noEndrows']).toEqual([]);
  });

  test('a tree taken over with no rows keeps no row a server wrote', () => {
    expect(seen['noRows']).toEqual([]);
  });

  for (const tag of ['ir-image', 'ir-embed', 'ir-placeholder', 'ir-qr-code', 'ir-scroll-box', 'ir-row', 'ir-stack', 'ir-list']) {
    test(`${tag} takes off a style no setting of it asks for`, () => {
      expect(seen[tag]).toEqual([]);
    });
  }
});
