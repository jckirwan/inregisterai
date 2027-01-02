import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { checkWith, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** The places of the floors that fail in brand a, with its page white. Its dark side has a dark page, so a dark fill is rightly told there. */
const failing = (settings: Readonly<Record<string, string>>) =>
  checkWith((d: Mutable<Definition>) => Object.assign(d.brands['a'] ?? {}, { '--color-surface': '#ffffff', '--color-raised': '#ffffff', '--color-overlay': '#ffffff', ...settings }))
    .filter(one => one.code === 'IR505' && one.where.startsWith('brands/a.css: ') && !one.where.includes('--page-backdrop') && /border-color|button-[a-z-]*surface on --color|pressed button on [a-z-]*surface on/.test(one.where))
    .map(one => one.where.replace('brands/a.css: ', ''));

const clear = { '--button-border-color': 'transparent', '--button-hover-border-color': 'transparent', '--button-press-border-color': 'transparent' };
const dark = { '--button-surface': '#171717', '--button-hover-surface': '#303030', '--button-press-surface': '#303030', '--button-text': '#ffffff', '--button-hover-text': '#ffffff', '--button-press-text': '#ffffff' };

describe('a button with a fully clear edge (0296)', () => {
  test('passes where its fill is seen on the page in every state, however clear is written', () => {
    expect(failing({ ...clear, ...dark })).toEqual([]);
    expect(failing({ ...clear, ...dark, '--button-border-color': 'rgb(0 0 0 / 0)' })).toEqual([]);
  });

  test('is refused for a pale fill, in the state that has it', () => {
    const pale = failing({ ...clear, ...dark, '--button-hover-surface': '#e5e5e5', '--button-hover-text': '#171717' });
    expect(pale).toContain('--button-hover-surface on --color-surface');
    expect(pale.every(one => one.startsWith('--button-hover-surface'))).toBe(true);
  });

  test('is refused for a see-through fill, which marks nothing', () => {
    expect(failing({ ...clear, ...dark, '--button-surface': 'transparent' })).toEqual(['--button-border-color on --color-surface']);
    expect(failing({ ...clear, ...dark, '--button-surface': 'rgb(0 0 0 / 0.5)' })).toEqual(['--button-border-color on --color-surface']);
  });

  test('a half clear or pale edge is refused as before, whatever the fill', () => {
    for (const edge of ['rgb(0 0 0 / 0.1)', '#e5e5e5']) expect(failing({ ...clear, ...dark, '--button-border-color': edge })).toEqual(['--button-border-color on --color-surface']);
  });

  test('the fill is held on a card and a layer too', () => {
    expect(failing({ ...clear, ...dark, '--color-raised': '#555555' })).toContain('--button-surface on --color-raised');
  });
});

describe('a fill that runs under a half clear edge (0297)', () => {
  const under = { '--button-fill-box': 'border-box' };
  const faint = { '--button-border-color': 'rgb(0 0 0 / 0.1)' };

  test('the edge is measured over the fill, and over the page where the fill stops inside it', () => {
    expect(failing({ ...clear, ...dark, ...under, ...faint })).toEqual([]);
    expect(failing({ ...clear, ...dark, '--button-fill-box': 'padding-box', ...faint })).toEqual(['--button-border-color on --color-surface']);
  });

  test('a pale half clear edge that lightens the fill is refused', () => {
    expect(failing({ ...clear, ...dark, ...under, '--button-border-color': 'rgb(255 255 255 / 0.8)' })).toEqual(['--button-border-color on --color-surface']);
  });

  test('a faint edge over a pale or see-through fill is refused as before', () => {
    for (const fill of ['#f5f5f5', 'transparent']) expect(failing({ ...clear, ...dark, ...under, ...faint, '--button-surface': fill, '--button-text': '#171717' })).toContain('--button-border-color on --color-surface');
  });

  test('a fully clear edge is held by its fill, as ever', () => {
    expect(failing({ ...clear, ...dark, ...under })).toEqual([]);
    expect(failing({ ...clear, ...dark, ...under, '--button-surface': 'rgb(0 0 0 / 0.5)' })).toEqual(['--button-border-color on --color-surface']);
  });

  test('only the two names are taken', () => {
    const told = (value: string) => checkWith((d: Mutable<Definition>) => Object.assign(d.brands['a'] ?? {}, { '--button-fill-box': value })).map(one => one.code);
    expect(told('border-box')).toEqual([]);
    expect(told('content-box')).not.toEqual([]);
  });
});
