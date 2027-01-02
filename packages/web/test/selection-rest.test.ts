import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));

let seen: Record<string, Record<string, unknown>> & { errors: string[] };

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'selection-rest.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as typeof seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('the rest of the selection group is composed (#174)', () => {
  test('pagination and segmented are recipes (0062), with their public words, settings and slots kept', () => {
    const card = (name: string) => SAMPLE.entries[name];
    expect(['pagination', 'segmented'].map(name => [name, card(name)?.kind, card(name)?.level, card(name)?.file])).toEqual([
      ['pagination', 'composition', 'block', '../recipes/pagination/blocks/pagination.json'],
      ['segmented', 'composition', 'block', '../recipes/segmented/blocks/segmented.json'],
    ]);
    expect(Object.keys(card('pagination')?.props?.properties ?? {}).sort()).toEqual(['arrows', 'chosentone', 'current', 'itempadding', 'pageframe', 'round', 'size', 'tap', 'tracking']);
    expect(Object.keys(card('pagination')?.text ?? {})).toEqual(['label']);
    expect(card('pagination')?.slots).toEqual(['items']);
    expect(Object.keys(card('segmented')?.props?.properties ?? {}).sort()).toEqual(['density', 'itempadding', 'tap']);
    expect(Object.keys(card('segmented')?.text ?? {})).toEqual(['label']);
    expect(card('segmented')?.slots).toEqual(['items']);
  });

  test('nothing is said on the console', () => {
    expect(seen.errors).toEqual([]);
  });
});

describe('pagination, composed', () => {
  test('a labelled navigation holding a list of links and no buttons, the current place marked by mark-current, kept off paper', () => {
    expect(seen['pagination']).toEqual({
      list: 'list',
      items: ['listitem', 'listitem', 'listitem', 'listitem'],
      links: ['Previous', '1', '2', 'Next'],
      buttons: 0,
      current: [null, 'page', null, null],
      // Previous and next carry the brand's symbols, hidden from a screen reader; numbers carry none.
      chevrons: ['back', null, null, 'next'],
      print: 'hide',
      tap: ['ir-tap-roomy'],
    });
  });

  test('follows the place and the words: a previous that becomes a number loses its symbol, and nothing else is drawn again', () => {
    expect(seen['paginationChanged']).toEqual({ current: [null, null, 'page', null], chevrons: [null, null, null, 'next'], same: true });
  });

  test('a page drawn on a server marks the current place', () => {
    expect(seen['server']?.['current']).toEqual([null, 'page', null, null]);
  });
});

describe('segmented, composed', () => {
  test('a named radio group of real radios as joined segments, strays not shown, its tap step on every radio, kept off paper', () => {
    expect(seen['segmented']).toEqual({ role: 'radiogroup', label: 'Billing', radios: ['month', 'year'], look: true, strayHidden: true, tap: ['ir-tap-compact'], print: 'hide' });
  });

  test('a page drawn on a server is already the named group', () => {
    expect(seen['server']?.['group']).toEqual(['radiogroup', 'Billing']);
  });
});
