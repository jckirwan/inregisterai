/** Bars, rings, busy signs, placeholders, a QR code and a watermark: their settings, and the two faults in them. */
import { beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import postcss from 'postcss';

interface Seen {
  [name: string]: unknown;
}
let seen: Seen = {};

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'shapes-of-progress.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  expect(run.stderr.toString()).not.toContain('error');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
}, 60_000);

const css = postcss.parse(readFileSync(join(import.meta.dir, '..', 'src', 'styles.css'), 'utf8'));
function declared(utility: string, selector: string): Record<string, string> {
  const out: Record<string, string> = {};
  css.walkAtRules('utility', rule => {
    if (rule.params !== utility) return;
    rule.walkRules(one => {
      if (one.selector.includes(selector)) one.walkDecls(decl => void (out[decl.prop] = decl.value));
    });
  });
  return out;
}

describe('a meter fills its track', () => {
  test('the inner part is one cell of the whole height, and the track is in it', () => {
    expect(declared('ir-bar', '-webkit-meter-inner-element')).toMatchObject({ display: 'grid', 'block-size': '100%' });
    expect(declared('ir-bar', '-webkit-meter-bar')).toMatchObject({ 'grid-area': '1 / 1', 'block-size': '100%' });
  });
});

describe('a placeholder with a width in a row', () => {
  test('the width is the block own, so the row gives it room', () => {
    expect(seen['wide']).toMatchObject({ host: expect.stringContaining('ir-boxwidth-md'), width: 'min(var(--ir-box-width), 100vw)', shape: '100%' });
  });
  test('round, wash and motion are steps and names', () => {
    expect(seen['dressed']).toContain('ir-wash-muted');
    expect(seen['dressed']).toContain('ir-round-none');
    expect(seen['dressed']).toContain('ir:ir-sweeping');
    expect(seen['dressed']).not.toContain('ir:bg-ir-line');
  });
  test('left alone it looks as before', () => {
    expect(seen['plain']).toBe('ir:bg-ir-line ir:motion-safe:ir-breathing ir:h-ir-3 ir:w-full ir:rounded-ir-control');
  });
});

describe('bars and rings', () => {
  test('a thickness and a tone go on the browser own bar', () => {
    expect(seen['thin']).toMatchObject({ classes: expect.stringContaining('ir-thickness-thin'), bar: 'var(--color-accent)' });
  });
  test('a finish draws a bar of its own, and keeps the browser one for a screen reader', () => {
    expect(seen['striped']).toEqual({ control: 'ir:sr-only', finish: 'ir:ir-finish-stripes ir:motion-safe:ir-flowing' });
  });
  test('a full bar is at rest', () => {
    expect(seen['full']).toEqual({ control: 'ir:sr-only', finish: '' });
  });
  test('sections are arcs on their rings, with a mark for the reading, and a screen reader hears them', () => {
    expect(seen['sections']).toEqual({ paths: 6, said: 'Used 40, Free 20, Cache 30' });
  });
});

describe('a busy sign', () => {
  test('dots are three marks', () => {
    expect(seen['dots']).toBe(3);
  });
});

describe('a QR code and a watermark', () => {
  test('a code is a picture named by its label', () => {
    expect(seen['qr']).toEqual({ role: 'img', name: 'Opens the ticket', box: '0 0 29 29' });
  });
  test('a watermark is passed over by a screen reader', () => {
    expect(seen['watermark']).toEqual({ hidden: 'true', words: 'Draft' });
  });
});
