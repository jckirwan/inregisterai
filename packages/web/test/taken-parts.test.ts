import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, unknown> = {};

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'taken-parts.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const out = run.stdout.toString().trim().split('\n').at(-1) ?? '';
  if (out === '') throw new Error(run.stderr.toString());
  seen = JSON.parse(out) as typeof seen;
});

describe('parts put into HTML a server drew (0170)', () => {
  test('a row with no icon keeps none that was put in', () => {
    expect(seen['leads']).toEqual({ leads: 0, bank: false });
  });
  test('a row with an icon keeps its own alone', () => {
    expect(seen['icons']).toEqual({ icons: 1, bank: false });
  });
  test('a hint that was changed is made anew', () => {
    expect(seen['hint']).toBeNull();
  });
  test('a field keeps one second line, the one it makes', () => {
    expect(seen['lines']).toEqual({ lines: ['span D null'], bank: false });
  });
  test('a field with no second line and no reason keeps none that was put in', () => {
    expect(seen['none']).toEqual({ labels: 1, bank: false });
  });
  test('a label takes nothing that was added to it', () => {
    expect(seen['label']).toBeNull();
  });
  test('a second line stays tied to its control, whatever its id starts with', () => {
    expect(seen['tied']).toBe(true);
  });
  test('a link that is not off is not left said as one that is', () => {
    expect(seen['link']).toBeNull();
  });
});
