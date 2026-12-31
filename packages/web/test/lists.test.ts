import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, unknown>;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'lists.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Record<string, unknown>;
}, 60_000);

describe('lists, search lists and toolbars (0197)', () => {
  test('a divider among the choices of a search list is not an option', () => {
    expect(seen['ruleRole']).toBe('none');
  });

  test('a search list with no filter opens at the chosen choice and ticks it', () => {
    expect([seen['pearActive'], seen['pearTicked'], seen['hint']]).toEqual([true, true, 'P']);
  });

  test('a group in a select is a group of the browser list', () => {
    expect(seen['group']).toBe('Soft');
  });

  test('a divider may be passed over or met', () => {
    expect(seen['skipped']).toBe('true');
    expect(seen['heard']).toEqual([null, 'vertical']);
  });

  test('a card may be an alert, and a bare list a grid', () => {
    expect([seen['alert'], seen['columns']]).toEqual(['alert', true]);
  });

  test('rows with a box are a grid with one stop, and say which is selected', () => {
    expect(seen['grid']).toEqual(['grid', 'row', 'true']);
    expect(seen['stops']).toBe(1);
  });

  test('with each item its own stop, the arrows pass over a disabled one', () => {
    expect([seen['passed'], seen['natural']]).toEqual([true, [null, null]]);
  });
});
