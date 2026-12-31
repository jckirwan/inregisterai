import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT as AT, SAMPLE } from '../../check/test/helpers.ts';
import { applyOverlay, check } from '../../check/src/index.ts';

const ROOT = AT;
const read = (path: string): string => readFileSync(join(ROOT, path), 'utf8');
const sheet = read('packages/web/src/styles.css');

describe('showing, moving and focus (0217)', () => {
  test('the sample with the new settings still passes the check', () => {
    expect(check(applyOverlay(SAMPLE, {}, 'as-written'))).toEqual([]);
  });

  test('a button may draw its icon as lines that turn into a cross', () => {
    expect(read('packages/web/src/blocks/button.ts')).toContain('lines.dataset.irBurger');
    expect(sheet).toContain("[aria-expanded='true'], [aria-pressed='true']) [data-ir-burger] > i:first-child");
  });

  test('a stack and a row take a ring while focus is in them', () => {
    for (const atom of ['stack', 'row']) {
      expect(read(`definition/atoms/${atom}.json`)).toContain('"react?"');
      expect(read(`packages/web/src/blocks/${atom}.ts`)).toContain("'ir:ir-card-ring', this.getAttribute('react') === 'ring'");
    }
  });

  test('the sliding mark on segments takes the place of the chosen fill', () => {
    expect(sheet).toContain('[data-ir-mark].ir\\:ir-segments {');
    expect(read('packages/web/src/behaviours/slide-mark.ts')).toContain("found.closest('label')");
  });

  test('parts at depth draw no light, which would press them flat', () => {
    expect(read('packages/web/src/behaviours/tilt.ts')).toContain("truth(reads['glare']) && !depth");
  });

  test('a scroll box takes a bar thickness by step', () => {
    expect(read('definition/atoms/scroll-box.json')).toContain('"thickness?": "scale:thickness"');
    expect(sheet).toContain('@utility ir-bar-slim');
  });
});
