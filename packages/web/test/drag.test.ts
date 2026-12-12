import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Seen {
  shortPull: { open: boolean; placedBack: boolean; midway: string; heard: number };
  longPull: { open: boolean; heard: number };
  wrongWay: { open: boolean };
  controlPress: { open: boolean };
  bottomPull: { open: boolean };
  closeButtonWay: { open: boolean; heard: number };
}
let seen: Seen;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'drag.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
});

describe('drawer: pulling a sheet closed', () => {
  test('a short pull follows the pointer, then the sheet goes back and stays open', () => {
    expect(seen.shortPull.midway).not.toBe('');
    expect(seen.shortPull.placedBack).toBe(true);
    expect(seen.shortPull.open).toBe(true);
    expect(seen.shortPull.heard).toBe(0);
  });
  test('a pull of more than a third of the way closes it, and the page hears one close', () => {
    expect(seen.longPull).toEqual({ open: false, heard: 1 });
  });
  test('a pull the wrong way, or one that starts on a control, does nothing', () => {
    expect(seen.wrongWay.open).toBe(true);
    expect(seen.controlPress.open).toBe(true);
  });
  test('a bottom sheet closes by pulling down', () => {
    expect(seen.bottomPull.open).toBe(false);
  });
});

describe('drawer: dragging is never the only way', () => {
  test('the close button, named on the card as the other way, closes it and the page hears the same close', () => {
    expect(seen.closeButtonWay).toEqual({ open: false, heard: 1 });
  });
});
