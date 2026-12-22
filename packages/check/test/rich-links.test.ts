import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { applyOverlay, check } from '../src/index.ts';
import type { Overlay } from '../src/index.ts';
import { SAMPLE, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const LANGUAGES = ['en', 'es', 'fr'] as const;
const SHAPE = { type: 'object', properties: { body: 'rich-text', tell: { type: 'string' } }, required: ['body', 'tell'] };
const body = (opens: string) => [{ parts: [{ text: 'guide', link: 'https://example.com/', opens }] }];

/** A page that holds one rich text, or one list, or one table. */
function page(use: Readonly<Record<string, unknown>>, opens = 'here'): string[] {
  const overlay: Overlay = {
    entries: [
      {
        name: 'notes-page',
        level: 'page',
        kind: 'composition',
        route: '/notes',
        purpose: 'Shows notes from the content system.',
        content: { key: 'notes', shape: SHAPE },
        composition: [{ use: 'page-shell', slots: { main: [use] } }],
      } as never,
    ],
    content: { notes: Object.fromEntries(LANGUAGES.map(language => [language, { body: body(opens), tell: `new window (${language})` }])) },
  };
  return codes(check(applyOverlay(SAMPLE, overlay, 'test')));
}

const bound = { value: { $bind: 'content.body' } };

describe('a rich text link that opens a new window has its words (#352)', () => {
  test('with newwindowlabel it passes, and so does a link that opens here', () => {
    expect(page({ use: 'rich-text', props: bound, text: { newwindowlabel: { $bind: 'content.tell' } } }, 'new')).toEqual([]);
    expect(page({ use: 'rich-text', props: bound })).toEqual([]);
  });

  test('IR224: a link in the content opens a new window and nothing says so', () => {
    expect(page({ use: 'rich-text', props: bound }, 'new')).toEqual(['IR224']);
  });
});

describe('list settings that fight (#352)', () => {
  const list = (props: Readonly<Record<string, unknown>>) => page({ use: 'list', props });

  test('IR136: a fine item gap beside a gap, or in a list whose items run on', () => {
    expect(list({ itemgap: 'fine' })).toEqual([]);
    expect(list({ itemgap: 'fine', gap: 2 })).toEqual(['IR136']);
    expect(list({ itemgap: 'fine', kind: 'inline' })).toEqual(['IR136']);
  });

  test('IR136: a marker tone where there is no marker', () => {
    expect(list({ markertone: 'action', kind: 'numbered' })).toEqual([]);
    expect(list({ markertone: 'action', kind: 'bare' })).toEqual(['IR136']);
    expect(list({ markertone: 'action', look: 'trail' })).toEqual(['IR136']);
  });
});
