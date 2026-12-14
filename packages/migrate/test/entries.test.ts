import { describe, expect, test } from 'bun:test';
import { slotsToEntries } from '../src/entries.ts';

const page = (composition: unknown[]): Record<string, unknown> => ({ name: 'x-page', content: { key: 'x', shape: { list: { label: 'string', one: 'string', two: 'string', oneBody: 'string' } } }, composition });
const words = (one: string, two: string): Record<string, unknown> => ({ list: { label: 'Steps', one, two, oneBody: `${one} in full` } });

describe('the entries codemod (0057, #174)', () => {
  test('a sortable list of text blocks takes entries, and the words move into a list in every language', () => {
    const before = page([{ 'sortable-list': { label: '@content.list.label', children: [{ text: { text: '@content.list.one' } }, { text: { text: '@content.list.two' } }] } }]);
    const result = slotsToEntries(before, { 'content/x.en.json': words('One', 'Two'), 'content/x.es.json': words('Uno', 'Dos') }, 'pages/x.json');
    expect(result.changed).toBe(1);
    expect(result.skipped).toEqual([]);
    expect((result.page as { composition: unknown }).composition).toEqual([{ 'sortable-list': { label: '@content.list.label', entries: '@content.list.entries' } }]);
    expect(result.content['content/x.es.json']).toEqual({
      list: {
        label: 'Steps',
        oneBody: 'Uno in full',
        entries: [
          { key: 'one', label: 'Uno' },
          { key: 'two', label: 'Dos' },
        ],
      },
    });
    expect((result.page as { content: { shape: unknown } }).content.shape).toEqual({ list: { label: 'string', oneBody: 'string', entries: [{ key: 'string', label: 'string' }] } });
  });

  test("a set of tabs takes tabs, each disclosure's blocks go in panels with its key, and a selected place becomes a key", () => {
    const before = page([
      {
        tabs: {
          label: '@content.list.label',
          selected: 2,
          children: [
            { disclosure: { summary: '@content.list.one', children: [{ text: { text: '@content.list.oneBody' } }] } },
            { disclosure: { summary: '@content.list.two', children: [{ image: { name: 'landscape' } }] } },
          ],
        },
      },
    ]);
    const result = slotsToEntries(before, { 'content/x.en.json': words('One', 'Two') });
    expect(result.changed).toBe(1);
    expect((result.page as { composition: unknown }).composition).toEqual([
      {
        tabs: {
          label: '@content.list.label',
          tabs: '@content.list.entries',
          selected: 'two',
          children: [{ text: { text: '@content.list.oneBody', key: 'one' } }, { image: { name: 'landscape', key: 'two' } }],
        },
      },
    ]);
    // A word still read elsewhere on the page stays.
    expect((result.content['content/x.en.json'] as { list: Record<string, unknown> }).list['oneBody']).toBe('One in full');
  });

  test('a use it cannot read with certainty is left alone and named', () => {
    const before = page([
      { tabs: { label: '@content.list.label', selected: '@state.x', children: [{ disclosure: { summary: '@content.list.one' } }] } },
      { 'sortable-list': { label: '@content.list.label', children: [{ link: { to: '/', label: '@content.list.one' } }] } },
      { 'sortable-list': { label: '@content.list.label', children: [{ text: { text: '@content.list.missing' } }] } },
    ]);
    const result = slotsToEntries(before, { 'content/x.en.json': words('One', 'Two') }, 'pages/x.json');
    expect(result.changed).toBe(0);
    expect(result.page).toBe(before);
    expect(result.skipped).toEqual(['pages/x.json.composition[0].tabs', 'pages/x.json.composition[1].sortable-list', 'pages/x.json.composition[2].sortable-list']);
  });
});
