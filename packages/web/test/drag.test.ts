import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Seen {
  shortPull: { open: boolean; placedBack: boolean; midway: string };
  longPull: { open: boolean };
  wrongWay: { open: boolean };
  controlPress: { open: boolean };
  bottomPull: { open: boolean };
  closeButtonWay: { open: boolean; wasOpen: boolean };
}
let seen: Seen;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'drag.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
}, 60_000);

describe('drawer: pulling a sheet closed (the swipe-dismiss behaviour on its overlay)', () => {
  test('a short pull follows the pointer, then the sheet goes back and stays open', () => {
    expect(seen.shortPull.midway).not.toBe('');
    expect(seen.shortPull.placedBack).toBe(true);
    expect(seen.shortPull.open).toBe(true);
  });
  test('a pull of more than a third of the way raises dismiss, and the overlay stack closes it', () => {
    expect(seen.longPull).toEqual({ open: false });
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
  test('the close button, the other way the behaviour card names, closes it through the same stack', () => {
    expect(seen.closeButtonWay).toEqual({ open: false, wasOpen: true });
  });
});
