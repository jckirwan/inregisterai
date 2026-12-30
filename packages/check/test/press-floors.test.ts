import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { checkWith, codes, SAMPLE, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';
import { pressFloors, pressedFill } from '../src/press-floors.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const set = (id: string, settings: Readonly<Record<string, string>>) => checkWith((d: Mutable<Definition>) => Object.assign(d.brands[id] ?? {}, settings));

describe('the words of a button where it was pressed', () => {
  test('a brand with no wash is held to nothing more, and a faint one passes', () => {
    expect(pressFloors(SAMPLE, SAMPLE.brands['a'] ?? {}).floors).toEqual([]);
    expect(pressedFill('#ffffff', '#000000', 0)).toBe('#000000');
    expect(codes(set('a', { '--press-wash': '6%' }))).toEqual([]);
  });

  test('IR505: a wash that takes the words of a button under the floor, with what to change', () => {
    const found = set('b', { '--press-wash': '8%' }).filter(one => one.code === 'IR505');
    expect(found.map(one => one.where)).toEqual(['brands/b.css: --button-text on a pressed button on --button-surface']);
    expect(found[0]?.message).toContain('A smaller "--press-wash" makes the wash weaker.');
  });

  test('every kind of button is held, at rest, under a pointer and pressed, and one on an inverse panel', () => {
    const { floors, tints } = pressFloors(SAMPLE, { ...SAMPLE.brands['a'], '--press-wash': '8%' });
    const on = floors.map(floor => floor.on);
    for (const fill of ['--button-surface', '--button-quiet-hover-surface', '--button-danger-press-surface', '--inverse-button-surface']) expect(on).toContain(`a pressed button on ${fill}`);
    expect(tints['a pressed button on --button-surface']).toBe('color-mix(in srgb, var(--button-text) 8%, var(--button-surface))');
    // An edge is not a fill words are read on.
    expect(floors.every(floor => floor.min >= 4.5)).toBe(true);
  });

  test('IR528: a tone a button names is read on its fill with the wash over it, and the message says so', () => {
    const found = set('a', { '--press-wash': '10%' });
    expect(new Set(codes(found))).toEqual(new Set(['IR528']));
    expect(found[0]?.message).toContain('where it was pressed, with "--press-wash" (10%) over it');
  });

  test('IR536: the wash is a share, not a colour', () => {
    expect(codes(set('a', { '--press-wash': '#ff0000' }))).toContain('IR536');
  });
});
