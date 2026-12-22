import { expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { addComposite, addPage, checkWith, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/**
 * A side of a transfer list needs no new atom (#341): a heading, and a list named by it that holds one checkbox for each
 * entry. `bun run keys` draws the same arrangement and reads its roles in Chromium.
 */
test('a list of choosable items, such as a side of a transfer list, is made from atoms the check allows', () => {
  // The entries are the page's content. Any list with a key and words for each would do; this uses the pricing content.
  const entry = { type: 'object', properties: { key: { type: 'string' }, summary: { type: 'string' }, body: { type: 'string' } }, required: ['key', 'summary'] } as const;
  const faq = { type: 'array', items: entry } as const;
  const side = (title: string): CompositionNode => ({ use: 'transfer-side', props: { entries: { $bind: 'content.faq' } }, text: { title: { $word: title } } });
  const problems = checkWith(definition => {
    addComposite(definition, {
      name: 'transfer-side',
      level: 'block',
      props: { type: 'object', properties: { entries: faq }, required: ['entries'] },
      text: { title: { shape: 'plain', required: true, purpose: 'Names the side.' } },
      composition: [
        {
          use: 'stack',
          slots: {
            items: [
              { use: 'heading', handle: 'title', props: { rank: 2 }, text: { text: { $bind: 'text.title' } } },
              { use: 'list', props: { kind: 'bare', labelledby: { $bind: 'handle.title' } }, slots: { items: [{ use: 'checkbox', each: { $bind: 'props.entries' }, as: 'entry', key: { $bind: 'entry.key' }, props: { name: { $bind: 'entry.key' } }, text: { label: { $bind: 'entry.summary' } } }] } },
            ],
          },
        },
      ],
    });
    addPage(definition, [side('plans.choose'), side('signup.submit')], {
      content: { key: 'pricing', shape: { type: 'object', properties: { title: { type: 'string' }, intro: { type: 'string' }, faq }, required: ['title', 'intro', 'faq'] } },
    });
  });
  expect(problems).toEqual([]);
});
