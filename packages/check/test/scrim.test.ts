import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** The scrim of the wash scale (record 0107): words over a picture the check cannot see. */
const set = (settings: Readonly<Record<string, string>>) => checkWith((d: Mutable<Definition>) => Object.assign(d.brands['a'] ?? {}, settings));
/** Only what the pair itself says: the buttons and toggles inside a scrim have floors of their own. */
const pair = (settings: Readonly<Record<string, string>>) => set(settings).filter(one => one.where === 'brands/a.css: --wash-scrim-text on --wash-scrim');

describe('words on a scrim read over any picture', () => {
  test('the sample passes with the product defaults', () => {
    expect(codes(set({}))).toEqual([]);
  });

  test('IR505: a layer too weak for its words over a white picture', () => {
    const [problem, ...more] = pair({ '--wash-scrim-strength': '40%' });
    expect(more).toEqual([]);
    expect(problem?.code).toBe('IR505');
    expect(problem?.message).toContain('pure white');
    expect(problem?.fix).toContain('--wash-scrim-strength');
  });

  test('IR505: dark words on a light layer too weak over a black picture', () => {
    const light = { '--wash-scrim-color': '#ffffff', '--wash-scrim-text': '#000000' };
    expect(pair({ ...light, '--wash-scrim-strength': '40%' })[0]?.message).toContain('pure black');
    expect(pair({ ...light, '--wash-scrim-strength': '80%' })).toEqual([]);
  });

  test('IR505: grey words that pass over white and over black, but vanish on some picture between', () => {
    const [problem] = pair({ '--wash-scrim-strength': '0%', '--wash-scrim-text': '#767676' });
    expect(problem?.message).toContain('contrast of 1.00');
  });

  test('IR505: see-through words, and a layer the check cannot read, are refused', () => {
    expect(pair({ '--wash-scrim-text': 'rgb(255 255 255 / 0.9)' })[0]?.message).toContain('see-through');
    expect(pair({ '--wash-scrim-strength': 'strong' })[0]?.code).toBe('IR505');
  });

  test('IR505: a see-through scrim colour is measured over the picture too, for what inside takes a surface of its own', () => {
    const where = set({ '--wash-scrim-color': 'rgb(0 0 0 / 0.3)', '--wash-scrim': 'rgb(0 0 0 / 0.7)' }).map(one => one.where);
    expect(where).toContain('brands/a.css: --wash-scrim-text on --wash-scrim-color');
  });
});
