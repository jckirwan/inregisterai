import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { checkWith, codes, entry, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** A checkbox, radio or switch takes a tone for its filled part, held as the tone is on the page. */
const toned = (tone: string, settings: Readonly<Record<string, string>> = {}) =>
  checkWith((d: Mutable<Definition>) => {
    Object.assign(d.brands['a'] ?? {}, settings);
    (entry(d, 'home-page').composition ??= []).push({ use: 'checkbox', props: { tone }, text: { label: 'Note' as never } });
  }).filter(one => one.where.includes('tone') || one.code === 'IR505' || one.code === 'IR513' || one.code === 'IR105');

describe('a tick in a tone', () => {
  test('the tones the words hold pass', () => {
    for (const tone of ['action', 'success', 'danger']) expect(codes(toned(tone))).toEqual([]);
  });

  test('a data colour that is seen as a shape passes, though not as words', () => {
    expect(codes(toned('data-2', { '--data-2': '#c77700', '--data-2-text': '#000000' }))).toEqual([]);
  });

  test('a data colour that cannot be seen is refused', () => {
    expect(codes(toned('data-2', { '--data-2': '#ffd666' }))).toContain('IR513');
  });
});
