import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, any> = {};

beforeAll(() => {
  const spawned = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'steps-slides.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = spawned.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as Record<string, any>;
  if (seen.errors === undefined) throw new Error(spawned.stderr.toString());
}, 120_000);

describe('the step marker (0087)', () => {
  test('is a list of buttons with list and listitem roles', () => {
    expect(seen.marker.role).toBe('list');
    expect(seen.marker.items).toEqual(['listitem', 'listitem', 'listitem']);
    expect(seen.marker.steps).toBe(true);
  });

  test('only the button of the current step says it is the current step', () => {
    expect(seen.marker.current).toEqual([null, 'step', null]);
  });

  test('a button with a check is not taken for a done step: done is said outright', () => {
    expect(seen.guessed).toEqual({ marked: false, words: 'Confirm' });
  });

  test('a done step shows the check and says the done word, and no other does', () => {
    expect(seen.marker.marked).toEqual([true, false, false]);
    expect(seen.marker.checks).toEqual(['check', null, null]);
    expect(seen.marker.words).toEqual(['Plan Done', 'Build', 'Ship']);
  });
});

describe('the carousel (0087)', () => {
  test('is still until a person presses play (2.2.2)', () => {
    expect(seen.still).toEqual({ shown: 'One', live: 'polite' });
    expect(seen.stayed).toBe('One');
  });

  test('next and previous change the slide, going round', () => {
    expect(seen.next).toBe('Two');
    expect(seen.round).toBe('Three');
  });

  test('the slide that comes in slides from that side', () => {
    expect(seen.animations).toEqual(['100% 0', '-100% 0', '-100% 0']);
  });

  test('a swipe does what next and previous do, and a short one does nothing', () => {
    expect(seen.swiped).toEqual({ toStart: 'One', toEnd: 'Three', short: 'Three' });
  });

  test('play moves it on, and it is not read out while it moves', () => {
    expect(seen.playing).toMatchObject({ live: 'off', pause: true });
    expect(seen.playing.to).not.toBe(seen.playing.from);
  });

  test('waits under the pointer and while focus is in the controls, then goes on', () => {
    expect(seen.hover).toEqual({ held: true, after: true });
    expect(seen.focus).toEqual({ held: true, after: true });
  });

  test('pause stops it', () => expect(seen.paused).toBe(true));

  test('with reduced motion there is no timed move, no slide and no play button', () => {
    expect(seen.reduced).toEqual({ playHidden: true, stayed: 'One', next: 'Two', slid: 0 });
  });

  test('nothing is said on the console', () => expect(seen.errors).toEqual([]));
});
