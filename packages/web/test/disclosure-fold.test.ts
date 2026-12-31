import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('a disclosure folds by clip', () => {
  const sheet = readFileSync(join(import.meta.dir, '..', 'src', 'styles.css'), 'utf8');
  const rule = sheet.slice(sheet.indexOf('@utility ir-motion-disclosure'), sheet.indexOf('@keyframes ir-unclip'));

  test('it animates no height, so nothing is laid out again each frame', () => {
    expect(rule).toContain('transition-property: clip-path, content-visibility');
    expect(rule).not.toContain('block-size');
    expect(rule).not.toContain('interpolate-size');
  });

  test('it moves only for a person who has not asked for less motion', () => {
    expect(rule).toContain('@media (prefers-reduced-motion: no-preference)');
  });
});
