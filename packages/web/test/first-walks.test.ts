import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, unknown>;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'first-walks.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as typeof seen;
  if (seen['served'] === undefined) throw new Error(run.stderr.toString());
}, 60_000);

const HEARD = ['heard', 'heard', 'heard', 'heard'];

describe('what the behaviours of a page say as it is first drawn (issue 445)', () => {
  test('is on the page once it is drawn, after one walk and not one for each', () => {
    expect(seen['atOnce']).toEqual({ words: HEARD, walks: 1 });
  });

  test('over a page a server drew it has the next turn, and the page says it is still to come until then', () => {
    expect(seen['served']).toEqual({
      now: { words: ['nothing', 'nothing', 'nothing', 'nothing'], walks: 0, drawing: true },
      later: { words: HEARD, walks: 1, drawing: false },
    });
  });

  test('is read by a step as the page is by then, when one said before changed what the next is handed', () => {
    expect(seen['chained']).toEqual(['new']);
  });
});
