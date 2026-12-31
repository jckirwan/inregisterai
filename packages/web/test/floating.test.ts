import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, unknown> & { errors: string[] };

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'floating.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as typeof seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('what opens and floats (0199)', () => {
  test('nothing is said on the console', () => {
    expect(seen.errors).toEqual([]);
  });

  test('anchor-position: with no part on the page it is not drawn, and is once the part comes', () => {
    expect(seen['unanchored']).toEqual({ without: true, with: false });
  });

  test('anchor-position: arrow false takes off the point, left out it does not', () => {
    expect(seen['point']).toEqual({ off: true, left: false });
  });

  test('disclose: a resting mouse opens, a press keeps it open, and Escape puts away what the mouse opened', () => {
    expect(seen['hover']).toEqual({ rested: ['true'], kept: [], escaped: ['false'] });
  });

  test('disclose: a finger resting opens nothing', () => {
    expect(seen['touch']).toEqual([]);
  });

  test('disclose: a press in the field beside it opens, and so does Alt with Down', () => {
    expect(seen['from']).toEqual({ press: ['true'], key: ['true'], plain: [] });
  });

  test('dismiss: a pick closes, the arrow keys do not', () => {
    expect(seen['pick']).toEqual({ arrows: [], press: ['pick'] });
  });

  test('hover-tip: focusonly asks nothing of a resting pointer', () => {
    expect(seen['focusonly']).toEqual({ pointer: [], focus: ['true'] });
  });
});
