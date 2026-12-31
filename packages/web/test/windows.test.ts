import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, unknown>;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'windows.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  try {
    seen = JSON.parse(lines[lines.length - 1] ?? '') as Record<string, unknown>;
  } catch {
    throw new Error(run.stderr.toString());
  }
}, 60_000);

describe('windows, panes and disclosures (0200)', () => {
  test('a sheet with height fit is as tall as what it holds, and a width step narrows it', () => {
    expect(seen['sheet']).toEqual({ fit: true, narrow: true });
  });

  test('a window with modal false leaves the page usable and closes on Escape from the page', () => {
    expect(seen['loose']).toEqual({ open: true, modal: false, marked: true, closedByEscape: true, asked: 1 });
    expect(seen['stack']).toEqual({ unlocked: true, second: 'opened' });
  });

  test('a disclosure may keep its open part open, name it a region and put its arrow first', () => {
    expect(seen['disclosure']).toEqual({ stillOpen: 'true', disabled: 'true', why: 'One part stays open.', arrowFirst: true, region: 'region' });
  });

  test('a layer that waits puts what it holds out of reach', () => {
    expect(seen['layer']).toEqual({ inert: true, busy: 'true', after: false });
  });

  test('a sheet rests at named points, and a part folds away', () => {
    expect(seen['points']).toEqual({ raised: [['resize', { size: 60 }]], height: '30dvh' });
    expect(seen['collapse']).toEqual({ folded: 'hidden', raised: [['resize', { size: 0 }]], least: '0' });
  });

  test('a panel is moved by the arrow keys and put back by Home', () => {
    expect(seen['move']).toEqual({ moved: '24px 0px', home: '' });
  });
});
