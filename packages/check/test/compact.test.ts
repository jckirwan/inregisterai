import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { applyOverlay, check } from '../src/index.ts';
import type { Overlay } from '../src/index.ts';
import { SAMPLE, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

function page(use: Readonly<Record<string, unknown>>): string[] {
  const overlay: Overlay = {
    entries: [{ name: 'compact-page', level: 'page', kind: 'composition', route: '/compact', purpose: 'Test.', composition: [{ use: 'page-shell', slots: { main: [use] } }] } as never],
  };
  return codes(check(applyOverlay(SAMPLE, overlay, 'test')));
}

const word = { $word: 'plans.choose' };

describe('settings that go together (#356)', () => {
  test('a count comes with the words that are heard after it', () => {
    for (const use of ['button', 'menu', 'popover']) {
      const slots = use === 'menu' ? { items: [{ use: 'divider' }] } : use === 'popover' ? { body: [{ use: 'divider' }] } : undefined;
      const one = (props: object, text: object) => page({ use, props, text: { label: word, ...text }, ...(slots === undefined ? {} : { slots }) });
      expect(one({ badgecount: 2 }, { badgelabel: word })).toEqual([]);
      expect(one({ badgecount: 2 }, {})).toEqual(['IR136']);
      expect(one({}, { badgelabel: word })).toEqual(['IR136']);
    }
  });

  test('a status card has a name', () => {
    expect(page({ use: 'card', props: { kind: 'article' } })).toEqual([]);
    expect(page({ use: 'card', props: { kind: 'status' }, text: { label: word } })).toEqual([]);
    expect(page({ use: 'card', props: { kind: 'status' } })).toEqual(['IR136']);
  });
});
