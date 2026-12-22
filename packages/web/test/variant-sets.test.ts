import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Seen {
  problems: string[];
  browser: Record<string, string>;
  server: Record<string, string>;
}

let seen: Seen;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'variant-sets.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
  if (seen.browser === undefined) throw new Error(run.stderr.toString());
}, 120_000);

/** What each set's look is drawn with: the classes of the emphasis, wash and weight it sets. */
const looks = (classes: Record<string, string>) => ({
  antdDefault: classes['antd.default'],
  antdText: classes['antd.text'],
  antdLink: classes['antd.link'],
});

describe('a third set gives default, text and link beside the shipped shadcn and MUI sets (0070, #338)', () => {
  test('the check passes a page that picks every one of them', () => {
    expect(seen.problems).toEqual([]);
  });

  for (const where of ['browser', 'server'] as const) {
    test(`${where}: each draws its own look`, () => {
      const drawn = seen[where];
      const names = ['antd.default', 'antd.text', 'antd.link', 'shadcn.default', 'shadcn.link', 'mui.text'];
      // Six looks, six different sets of classes: no name is drawn as another set's.
      expect(new Set(names.map(name => drawn[name])).size).toBe(names.length);
      expect(looks(drawn).antdDefault).toContain('ir-wash-muted');
      expect(looks(drawn).antdText).toContain('ir-wash-clear');
      expect(looks(drawn).antdLink).toContain('ir-weight-bold');
    });
  }

  test('server and browser draw the same classes', () => {
    expect(seen.server).toEqual(seen.browser);
  });
});
