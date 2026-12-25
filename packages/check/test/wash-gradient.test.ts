import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { fillOptional, printTokens, writtenSettings } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { checkWith, codes, SAMPLE, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** The action wash drawn from one colour to another (record 0111). The product writes the gradient, the brand gives its parts. */
const set = (settings: Readonly<Record<string, string>>) => checkWith((d: Mutable<Definition>) => Object.assign(d.brands['a'] ?? {}, settings));
const PAIR = 'brands/a.css: --wash-action-text on --wash-action';
const pair = (settings: Readonly<Record<string, string>>) => set(settings).filter(one => one.where === PAIR);

describe('words on a wash that runs from one colour to another', () => {
  test('two colours the words read on, and the listed directions, pass', () => {
    const dark = { '--wash-action': '#123a63', '--wash-action-text': '#ffffff', '--wash-action-end': '#1a1a2e' };
    for (const way of ['to bottom', 'to right', 'to bottom right', 'to bottom left']) expect(codes(set({ ...dark, '--wash-action-direction': way }))).toEqual([]);
  });

  test('IR505: an end the words are lost on, named where it is worst', () => {
    const [problem, ...more] = pair({ '--wash-action': '#123a63', '--wash-action-text': '#ffffff', '--wash-action-end': '#eeeeee' });
    expect(more).toEqual([]);
    expect(problem?.code).toBe('IR505');
    expect(problem?.message).toContain('100% of the way to "--wash-action-end"');
  });

  test('IR505: both ends pass, but a colour between them does not', () => {
    // White words read at 4.9 and black ones fail there, so the words are as light as a colour part of the way along.
    const [problem] = pair({ '--wash-action': '#000000', '--wash-action-end': '#ffffff', '--wash-action-text': '#767676' });
    expect(problem?.code).toBe('IR505');
    expect(problem?.message).toMatch(/at 4\d% of the way.*rgb\(11/);
  });

  test('IR505: a see-through button fill on the wash is read at the far end too', () => {
    const found = set({ '--wash-action': '#123a63', '--wash-action-text': '#ffffff', '--wash-action-end': '#eeeeee' }).map(one => one.code);
    expect(found).toContain('IR505');
  });

  test('IR534: a direction that is not on the list, and a second colour that is not solid or not a colour', () => {
    expect(codes(set({ '--wash-action-direction': '45deg' }))).toEqual(['IR534']);
    expect(codes(set({ '--wash-action-end': 'rgb(0 0 0 / 0.5)' }))).toEqual(['IR534']);
    expect(codes(set({ '--wash-action-end': 'deep' }))).toEqual(['IR534']);
  });

  test('IR534: a fault written in the shared file names that file, once', () => {
    for (const [name, value] of [['--wash-action-direction', '45deg'], ['--wash-action-end', 'rgb(0 0 0 / 0.5)'], ['--wash-action-end', 'var(--wash-clear)']] as const) {
      const found = checkWith((d: Mutable<Definition>) => {
        const shared = { ...d.sharedTokens, [name]: value };
        d.sharedTokens = shared;
        // As loading does it: a brand that leaves the setting out takes the shared one (#375).
        for (const id of d.manifest.brands) {
          const full = fillOptional(writtenSettings(d.brands[id]!, d.filled?.[id]), shared, d.optionalSettings);
          d.brands[id] = full.tokens;
          d.filled![id] = full.filled;
        }
      }).filter(one => one.code === 'IR534');
      expect(found.map(one => one.where)).toEqual([`brands/shared.css: ${name}`]);
    }
  });

  test('paper draws a flat wash, so the second colour is taken off there', () => {
    expect(printTokens(SAMPLE, { '--wash-action-end': '#1a1a2e' })['--wash-action-end']).toBe('initial');
  });

  test('IR514 stays for a brand that writes a gradient itself', () => {
    expect(codes(set({ '--wash-action-end': 'linear-gradient(#000, #fff)' }))).toContain('IR514');
  });
});
