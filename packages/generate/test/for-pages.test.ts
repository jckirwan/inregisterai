import { describe, expect, test } from 'bun:test';
import { join, resolve } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { piecesOf } from '@inregister/definition';
import { sharedList, webBundle } from '../src/web.ts';

/** What a page is handed holds what it draws from, and not what a card says for people and AI tools (record 0143). */

const definition = loadDefinition(join(resolve(import.meta.dir, '..', '..', '..'), 'definition'));
type Cards = Record<string, Record<string, unknown>>;
const bundle = webBundle(definition) as unknown as { entries: Cards; helpers: Cards; formatters: Cards; behaviours: Cards };
const hashes = (of: Definition): Record<string, string> => Object.fromEntries(Object.entries(piecesOf(webBundle(of))).map(([name, piece]) => [name, piece.hash]));

describe('what a page is handed (0143)', () => {
  test('every card, helper, formatter and behaviour is there by name', () => {
    expect(Object.keys(bundle.entries)).toEqual(Object.keys(definition.entries));
    expect(Object.keys(bundle.helpers)).toEqual(Object.keys(definition.helpers));
    expect(Object.keys(bundle.formatters)).toEqual(Object.keys(definition.formatters ?? {}));
    expect(Object.keys(bundle.behaviours)).toEqual(Object.keys(definition.behaviours ?? {}));
  });

  test('a behaviour says that it works over what its atom holds, which a server asks before it answers a press early (issue 524)', () => {
    const named = (cards: object): string[] => Object.entries(cards as Cards).filter(([, card]) => card['items'] === true).map(([name]) => name);
    expect(named(bundle.behaviours)).toEqual(named(definition.behaviours ?? {}));
    expect(named(bundle.behaviours)).toContain('menu-role');
    expect(bundle.behaviours['trap-focus']).not.toHaveProperty('items');
  });

  test('none of them says what it is for, and the shared list still does', () => {
    for (const cards of [bundle.entries, bundle.helpers, bundle.formatters, bundle.behaviours]) {
      for (const card of Object.values(cards)) for (const note of ['purpose', 'aliases', 'distinctFrom', 'cases', 'file']) expect(card).not.toHaveProperty(note);
    }
    // An atom's code reads its own settings, so their shapes stay out. A composition's are what a site's values are held to.
    expect(bundle.entries['button']).not.toHaveProperty('props');
    expect(Object.keys(bundle.entries['dialog']?.['props'] ?? {}).length).toBeGreaterThan(0);
    expect(JSON.stringify(bundle.entries['dialog']?.['props'])).not.toContain('"description":"');
    expect(JSON.stringify(sharedList(definition))).toContain(JSON.stringify(definition.entries['button']?.purpose));
  });

  test('what a composition writes is untouched, a setting named description too', () => {
    for (const [name, card] of Object.entries(definition.entries)) expect(bundle.entries[name]?.['composition']).toEqual(card.composition as never);
    const card = { ...definition.entries['button'], name: 'said', kind: 'composition', props: { description: { type: 'string', description: 'Words under it.' } }, composition: [{ use: 'text', props: { description: 'kept' } }] };
    const own = (webBundle({ ...definition, entries: { said: card } } as unknown as Definition) as unknown as { entries: Cards }).entries['said'];
    expect(own?.['props']).toEqual({ description: { type: 'string' } });
    expect(own?.['composition']).toEqual([{ use: 'text', props: { description: 'kept' } }]);
  });

  test('no word and no local value says what it is for', () => {
    for (const card of Object.values(bundle.entries)) {
      for (const part of ['text', 'local']) for (const one of Object.values((card[part] ?? {}) as Cards)) expect(one).not.toHaveProperty('purpose');
    }
  });

  test('what a local value starts with is data, kept whole, and so are fields named like the text left out', () => {
    const fields = { description: { type: 'string', description: 'What it says.' }, purpose: { type: 'string' } };
    const start = { description: 'Hello', purpose: 'Kept' };
    const card = { name: 'said', level: 'block', kind: 'composition', purpose: 'x', local: { draft: { shape: { type: 'object', properties: fields }, start, purpose: 'The draft.' } }, composition: [] };
    const own = (webBundle({ ...definition, entries: { said: card } } as unknown as Definition) as unknown as { entries: Cards }).entries['said'];
    expect(own?.['local']).toEqual({ draft: { shape: { type: 'object', properties: { description: { type: 'string' }, purpose: { type: 'string' } } }, start } });
  });

  test('a site\'s own helper keeps its steps', () => {
    const helper = { purpose: 'Says it.', returns: { type: 'string' }, steps: { last: { $bind: 'value', via: 'not' } }, gives: { $bind: 'steps.last' }, cases: [] };
    const own = (webBundle({ ...definition, helpers: { said: helper } } as unknown as Definition) as unknown as { helpers: Cards }).helpers['said'];
    expect(own).toEqual({ returns: { type: 'string' }, steps: helper.steps, gives: helper.gives });
  });

  test('a change to what a card says reaches no site, and a change to what it draws does', () => {
    const button = definition.entries['button'] as Definition['entries'][string];
    const before = hashes(definition);
    expect(hashes({ ...definition, entries: { ...definition.entries, button: { ...button, purpose: 'Said another way.' } } } as Definition)).toEqual(before);
    expect(hashes({ ...definition, entries: { ...definition.entries, button: { ...button, slots: ['another'] } } } as unknown as Definition)['atoms']).not.toBe(before['atoms'] as string);
  });
});
