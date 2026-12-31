import { describe, expect, test } from 'bun:test';
import { check } from '@inregisterai/check';
import { applyOverlay } from '@inregisterai/definition';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SAMPLE } from '../../check/test/helpers.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const read = (path: string): string => readFileSync(join(ROOT, path), 'utf8');
const card = (path: string) => JSON.parse(read(`definition/${path}.json`)) as { aliases?: string[]; props?: Record<string, unknown>; reads?: Record<string, { enum?: string[] }>; text?: Record<string, unknown> };

describe('one name for one thing', () => {
  test('a setting that had a second name keeps only the first', () => {
    const gone: [string, string][] = [
      ['atoms/stack', 'rowhover'], ['atoms/scroll-box', 'thickness'], ['atoms/icon', 'line'], ['atoms/schedule', 'size'],
      ['atoms/data-tree', 'window'], ['atoms/data-tree', 'invalid'], ['atoms/rich-text-editor', 'invalid'],
      ['atoms/checkbox', 'enter'], ['atoms/switch', 'enter'],
    ];
    for (const [path, name] of gone) expect(Object.keys(card(path).props ?? {}), `${path} ${name}`).not.toContain(`${name}?`);
    expect(Object.keys(card('atoms/rich-text-editor').text ?? {})).toContain('invalid');
  });

  test('a speed is a pace of quick, steady and slow, and the middle step of a time is regular', () => {
    expect(card('behaviours/marquee').reads?.['pace']?.enum).toEqual(['quick', 'steady', 'slow']);
    expect(card('behaviours/slides').reads?.['pace']?.enum).toEqual(['quick', 'steady']);
    for (const [name, read] of [['slides', 'stay'], ['timed-dismiss', 'stay'], ['hover-tip', 'wait'], ['hover-tip', 'linger']]) {
      expect(card(`behaviours/${name}`).reads?.[read!]?.enum).toContain('regular');
    }
  });

  test('a picture turns by the steps a symbol does, and a meter stands still', () => {
    expect(read('definition/atoms/image.json')).toContain('"quarter", "half", "three-quarters"');
    expect(read('definition/atoms/meter.json')).not.toMatch(/"flowing"|"shine"/);
  });

  test('the colour scheme is found by its old name', () => {
    expect(card('behaviours/colour-scheme').aliases).toContain('color-scheme');
  });

  test('the sample with these names has no problem of theirs', () => {
    const names = /"(rowhover|skip-rows|scroll-step|color-scheme|longrows|onenter|hourheight)"|scroll-arrows|long-list|jump-to-part|appearance/;
    expect(check(applyOverlay(SAMPLE, {}, 'as-written')).filter(one => names.test(one.message))).toEqual([]);
  });
});
