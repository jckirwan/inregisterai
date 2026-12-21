import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { applyOverlay, check } from '../src/index.ts';
import { SAMPLE, checkPage, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const OPENS = { enum: ['here', 'new'], description: 'Where the link opens.' };
const WORDS = { shape: 'plain', required: false, purpose: 'Says a new window opens.' };

/** The sample with one card changed: `change` gets a copy of it, as written, and gives the card to check. */
function cardWith(name: string, change: (card: Record<string, unknown>) => Record<string, unknown>): string[] {
  const card = structuredClone(SAMPLE.entries[name]) as unknown as Record<string, unknown>;
  const props = card['props'] as { properties?: Record<string, unknown> } | undefined;
  // The card as a file writes its settings by name, with `?` for one that may be left out.
  const written: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props?.properties ?? {})) written[`${key}?`] = value;
  return codes(check(applyOverlay(SAMPLE, { entries: [change({ ...card, props: written }) as never] }, 'test')));
}

const link = (props: Record<string, unknown>, text: Record<string, unknown> = {}): CompositionNode => ({ use: 'link', props: { to: '/how-it-works', ...props }, text: { label: { $word: 'nav.pricing' }, ...text } }) as CompositionNode;

describe('opens: one setting on every block that draws a link (0048)', () => {
  test('link, outside-link and the linked-image recipe take it, the image no longer does, and the sample passes (#268)', () => {
    for (const name of ['link', 'outside-link', 'linked-image']) expect(SAMPLE.entries[name]?.props?.properties?.['opens']?.enum).toEqual(['here', 'new']);
    expect(SAMPLE.entries['image']?.props?.properties?.['opens']).toBeUndefined();
    expect(codes(checkPage([link({ opens: 'new' }, { newwindowlabel: { $word: 'nav.pricing' } })]))).toEqual([]);
  });

  test('IR136: a new window without its words is refused', () => {
    expect(codes(checkPage([link({ opens: 'new' })]))).toEqual(['IR136']);
    expect(codes(checkPage([link({ opens: 'here' })]))).toEqual([]);
  });

  test('IR139: a block that draws no link may not take it', () => {
    const problems = cardWith('badge', card => ({ ...card, props: { ...(card['props'] as object), 'opens?': OPENS }, text: { ...(card['text'] as object), newwindowlabel: WORDS } }));
    expect(problems).toEqual(['IR139']);
  });

  test('IR139: other values, or no words to say a new window opens', () => {
    expect(cardWith('link', card => ({ ...card, props: { ...(card['props'] as object), 'opens?': { enum: ['here', 'away'] } } }))).toContain('IR139');
    expect(
      cardWith('link', card => {
        const text = { ...(card['text'] as Record<string, unknown>) };
        delete text['newwindowlabel'];
        return { ...card, text, together: [] };
      }),
    ).toContain('IR139');
  });
});
