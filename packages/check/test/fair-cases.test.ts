/** Uses the check once refused though the product draws them, and beside each the use it still refuses. */
import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { expandCardComposition } from '../../definition/src/shorthand.ts';
import { checkWith, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const word = { shape: 'plain', required: false, purpose: 'A word.' };

/** The codes for one composition placed on a page of its own, without the ones every made card here earns. */
function checked(composition: readonly unknown[], extra: Record<string, unknown> = {}): string[] {
  const found = checkWith(definition => {
    const problems: string[] = [];
    const days = (field: string) => ({ type: 'object', properties: { events: { type: 'array', items: { type: 'object', properties: { [field]: { type: 'string' } } } } } });
    const add = (name: string, card: Record<string, unknown>): void => {
      definition.entries[name] = { ...expandCardComposition({ name, level: 'block', kind: 'composition', purpose: 'A test.', ...card } as never, definition.entries as never, problems), file: `compositions/${name}.json` } as never;
    };
    add('t-days', { props: days('day'), composition: [{ divider: {} }] });
    add('t-case', { text: { words: word }, composition, ...extra });
    add('t-page', { level: 'page', route: '/t', composition: [{ 't-case': {} }] });
    expect(problems).toEqual([]);
  });
  // The overlay with no handle is never placed on a page here.
  return found.map(problem => problem.code).filter(code => !['IR107', 'IR147', 'IR201'].includes(code));
}

const typedEvents = { props: { type: 'object', properties: { events: { type: 'array', items: { type: 'object', properties: { start: { type: 'string' } } } } } } };
const list = { shape: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, message: { type: 'string' }, own: { type: 'boolean' } }, required: ['key', 'message'] } }, start: [], purpose: 'Messages.' };
const appended = (message: unknown): CompositionNode[] => [{ 'text-field': { name: 'm', field: 'm', label: '@text.words', 'on change': { set: { 'local.list': { '@local.list': 'appended', item: { message, own: true } } } } } }] as never;

describe('fair cases', () => {
  test('a sheet at the full width may be as tall as what is in it, and no other height', () => {
    const sheet = (props: object): string[] => checked([{ overlay: { width: 'full', label: '@text.words', ...props } }]);
    expect(sheet({ side: 'bottom', height: 'fit' })).toEqual([]);
    expect(sheet({ height: 'fit' })).toContain('IR136');
    expect(sheet({ side: 'bottom', height: 'half' })).toContain('IR136');
  });

  test('a meter may be parts alone, but not nothing', () => {
    expect(checked([{ meter: { look: 'ring', sections: [{ value: 0.3, ring: 0 }], label: '@text.words' } }])).toEqual([]);
    expect(checked([{ meter: { label: '@text.words' } }])).toEqual(['IR136']);
  });

  test("a tree's data may be bound to JSON text, and not to a number", () => {
    const tree = (type: string): string[] => checked([{ 'data-tree': { label: '@text.words', data: '@props.json' } }], { props: { type: 'object', properties: { json: { type } } } });
    expect(tree('string')).toEqual([]);
    expect(tree('number')).toEqual(['IR105']);
  });

  test('by-day hands a typed list described items', () => {
    expect(checked([{ 't-days': { events: { '@props.events': 'by-day', from: 'start' } } }], typedEvents)).toEqual([]);
  });

  test('the rows of grouped-levels may be drawn by a plot', () => {
    expect(checked([{ plot: { label: '@text.words', x: 'label', series: [{ value: 'count', name: 'Count' }], rows: { '@local.list': 'grouped-levels', by: 'message', leaves: false } } }], { local: { list } })).not.toContain('IR105');
  });

  test('a new item may be made of binds and fixed values, each held to its field', () => {
    expect(checked(appended('@event.value'), { local: { list } })).toEqual([]);
    expect(checked(appended(3), { local: { list } })).toEqual(['IR311']);
  });
});
