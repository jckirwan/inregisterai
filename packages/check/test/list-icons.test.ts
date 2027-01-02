/** A card may take an icon's name as a field of a list of any length; each use's list is held to every brand's set (0231). */
import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { expandCardComposition, expandCardShapes, iconsUsed } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { SAMPLE, checkWith, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const NAV = {
  name: 'place-list',
  level: 'block',
  kind: 'composition',
  purpose: 'Places, each with its symbol.',
  props: { places: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, symbol: { type: 'string', format: 'icon' }, label: { type: 'string' } }, required: ['key', 'label'] } } },
  composition: [{ stack: { children: [{ button: { each: '@props.places as place', key: '@place.key', icon: '@place.symbol', label: '@place.label' } }] } }],
};

const USE = (places: unknown): object => ({ name: 'uses-places', level: 'block', kind: 'composition', purpose: 'A use.', composition: [{ 'place-list': { places } }] });

const found = (places: unknown): { readonly codes: string[]; readonly used: readonly string[] } => {
  let used: readonly string[] = [];
  const problems = checkWith(definition => {
    const entries = definition.entries as Record<string, unknown>;
    for (const card of [NAV, USE(places)] as { name: string }[]) entries[card.name] = { ...expandCardComposition(expandCardShapes(card as never) as never, entries as never), file: `${card.name}.json` };
    used = iconsUsed(definition as Definition);
  });
  return { codes: problems.filter(one => one.where.includes('places') || one.message.includes('place')).map(one => one.code), used };
};

describe('an icon named in a list a card takes', () => {
  test('a typed list of any length passes, and a release carries its symbols', () => {
    const here = found([{ key: 'a', symbol: 'calendar', label: 'Days' }, { key: 'b', label: 'No symbol' }]);
    expect(here.codes).toEqual([]);
    expect(here.used).toContain('calendar');
    expect(SAMPLE.entries['place-list']).toBeUndefined();
  });

  test('a name a brand lacks is refused where the list is given', () => {
    expect(found([{ key: 'a', symbol: 'not-a-symbol', label: 'x' }]).codes).toContain('IR803');
  });

  test('a free name from data is still refused', () => {
    const here = checkWith(definition => {
      const entries = definition.entries as Record<string, unknown>;
      const page = { name: 'free-places', level: 'block', kind: 'composition', purpose: 'A use.', props: { given: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, symbol: { type: 'string' }, label: { type: 'string' } } } } }, composition: [{ 'place-list': { places: '@props.given' } }] };
      for (const card of [NAV, page] as { name: string }[]) entries[card.name] = { ...expandCardComposition(expandCardShapes(card as never) as never, entries as never), file: `${card.name}.json` };
    });
    expect(here.map(one => one.code)).toContain('IR806');
  });

  const ENTRIES = { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, icon: { enum: ['check', 'star'] }, kind: { type: 'string' }, size: { type: 'number' } }, required: ['key'] } };
  const over = (each: unknown, children: unknown) =>
    checkWith(definition => {
      const entries = definition.entries as Record<string, unknown>;
      const card = { name: 'marked', level: 'block', kind: 'composition', purpose: 'Entries, each with its symbol.', props: { entries: ENTRIES }, composition: [{ stack: { each, as: 'item', key: '@item.key', children } }] };
      entries['marked'] = { ...expandCardComposition(expandCardShapes(card as never) as never, entries as never), file: 'marked.json' };
    }).filter(one => one.code === 'IR806' || one.where.includes('marked'));
  const icon = (name: string) => ({ icon: { name, label: 'words.example.title' } });

  test.each([
    ['numbered', {}],
    ['sorted', { by: 'key' }],
    ['computed', { first: 'size', second: 'size', is: 'plus', as: 'sum' }],
    ['grouped-levels', { by: ['kind'] }],
    ['by-day', { start: 'key' }],
    ['taken', { most: 2 }],
  ])('a fixed list of names is kept through the list helper "%s"', (via, args) => {
    expect(over({ '@props.entries': via, ...args }, [icon('@item.icon')]).filter(one => one.code === 'IR806')).toEqual([]);
  });

  test('so are the items of a group, the values of one field and the one after', () => {
    expect(over({ '@props.entries': 'grouped', by: 'kind' }, [{ stack: { each: '@item.items', as: 'one', key: '@one.key', children: [icon('@one.icon')] } }]).filter(one => one.code === 'IR806')).toEqual([]);
    expect(over({ '@props.entries': 'values', field: 'icon' }, [icon('@item')]).filter(one => one.code === 'IR806')).toEqual([]);
    expect(over({ '@props.entries': 'numbered', next: 'icon' }, [icon('@item.next')]).filter(one => one.code === 'IR806')).toEqual([]);
  });

  test('a field a helper writes over is no longer from the list', () => {
    expect(over({ '@props.entries': 'computed', first: 'size', second: 'size', is: 'plus', as: 'icon' }, [icon('@item.icon')]).map(one => one.code)).toContain('IR806');
  });
});
