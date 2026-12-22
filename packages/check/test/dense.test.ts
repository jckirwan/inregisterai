import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { applyOverlay, check } from '../src/index.ts';
import type { Overlay } from '../src/index.ts';
import { SAMPLE, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const LANGUAGES = ['en', 'es', 'fr'] as const;

function text(props: Readonly<Record<string, unknown>>, words: Readonly<Record<string, unknown>>): string[] {
  const overlay: Overlay = {
    entries: [
      {
        name: 'prices-page',
        level: 'page',
        kind: 'composition',
        route: '/prices',
        purpose: 'Shows a price that has changed.',
        content: { key: 'prices', shape: { type: 'object', properties: { old: { type: 'string' }, was: { type: 'string' } }, required: ['old', 'was'] } },
        composition: [{ use: 'page-shell', slots: { main: [{ use: 'text', props, text: words }] } }],
      } as never,
    ],
    content: { prices: Object.fromEntries(LANGUAGES.map(language => [language, { old: `12 (${language})`, was: `was (${language})` }])) },
  };
  return codes(check(applyOverlay(SAMPLE, overlay, 'test')));
}

const old = { $bind: 'content.old' };
const was = { $bind: 'content.was' };

describe('struck words say what they mean (#355)', () => {
  test('struck and its words come together', () => {
    expect(text({ struck: true }, { text: old, strucklabel: was })).toEqual([]);
    expect(text({ struck: true }, { text: old })).toEqual(['IR136']);
    expect(text({}, { text: old, strucklabel: was })).toEqual(['IR136']);
  });
});

describe('the new steps leave a brand as it was (#355)', () => {
  test('a brand with a narrow width under the short one, and close space steps, still passes', () => {
    const sample = { ...SAMPLE, brands: { ...SAMPLE.brands, a: { ...SAMPLE.brands['a'], '--max-width-narrow': '5rem', '--space-2': '8px', '--space-3': '9px', '--space-4': '10px', '--space-5': '32px' } } };
    expect(codes(check(sample))).toEqual([]);
  });
});
