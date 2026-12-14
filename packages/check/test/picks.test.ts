import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { addComposite, checkPage, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const words = { $word: 'plans.choose' } as const;
const sections = [{ key: 'one', summary: 'One' }];

describe('outlets that pick the page blocks for one item (0057)', () => {
  test('the sample passes, with the accordion holding a keyed panel', () => {
    expect(checkPage([])).toEqual([]);
  });

  test('IR352 a block in a picked slot needs plain words as its key', () => {
    const accordion = (panels: CompositionNode[]): CompositionNode => ({ use: 'accordion', props: { sections }, slots: { panels } });
    expect(checkPage([accordion([{ use: 'text', key: 'one', text: { text: words } }])])).toEqual([]);
    const none = checkPage([accordion([{ use: 'text', text: { text: words } }])]);
    expect(codes(none)).toEqual(['IR352']);
    expect(none[0]?.message).toBe('A block in the "panels" slot of "accordion" in "test-page" has no item key, so "accordion" never draws it.');
    expect(codes(checkPage([accordion([{ use: 'text', key: { $bind: 'content.x' }, text: { text: words } }])]))).toEqual(['IR352']);
  });

  test('a plain key anywhere else is still a key with no list (IR144)', () => {
    expect(codes(checkPage([{ use: 'stack', slots: { items: [{ use: 'text', key: 'one', text: { text: words } }] } }]))).toEqual(['IR144']);
  });

  test('IR351 a pick that reads no item of a list around it', () => {
    const card = (outlet: CompositionNode, each: boolean): ReturnType<typeof checkWith> =>
      checkWith(definition =>
        addComposite(definition, {
          name: 'keyed-list',
          level: 'molecule',
          props: { items: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' } }, required: ['key'] } } },
          slots: ['panels'],
          composition: [{ use: 'stack', slots: { items: [each ? { use: 'stack', each: { $bind: 'props.items' }, as: 'item', key: { $bind: 'item.key' }, slots: { items: [outlet] } } : outlet] } }],
        }),
      );
    expect(card({ outlet: 'panels', pick: { $bind: 'item.key' } }, true)).toEqual([]);
    const outside = card({ outlet: 'panels', pick: { $bind: 'props.items' } }, false);
    expect(codes(outside)).toEqual(['IR351']);
    expect(outside[0]?.fix).toContain('"each"');
  });
});
