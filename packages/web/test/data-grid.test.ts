import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { BASE_BEHAVIOURS } from '../src/behaviours/base.ts';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));

type Seen = Record<string, any> & { errors: string[] };
let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'data-grid.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('the data grid is composed of atoms and a behaviour (#229, 0053)', () => {
  test('every behaviour card of the product is in the base a release registers, so a site without the generator has it too', () => {
    expect(BASE_BEHAVIOURS.map(one => one.name).sort()).toEqual(Object.keys(SAMPLE.behaviours ?? {}).sort());
  });

  test('its parts are compositions, and the one new coded part is the grid-cells behaviour; nothing is said on the console', () => {
    for (const name of ['data-grid', 'data-grid-head', 'data-grid-row']) expect([SAMPLE.entries[name]?.kind, SAMPLE.entries[name]?.level]).toEqual(['composition', 'block']);
    expect(SAMPLE.behaviours?.['grid-cells']?.targets?.['web']).toContain('behaviours/grid-cells.ts');
    expect(seen.errors).toEqual([]);
  });

  test('the table is a grid: headers are column headers, cells grid cells, and the grid is one stop for Tab', () => {
    expect(seen['roles']).toEqual({ table: 'grid', heads: ['columnheader', 'columnheader', 'columnheader'], cell: 'gridcell', sort: [null, 'none', 'none'], stops: 1, shown: [['Jon', '14'], ['Cersei', '31']] });
  });

  test('with cells over several columns and rows, the arrows keep their column, reach every cell, and a heading over a group is not the sorted one', () => {
    expect(seen['spans']).toEqual({
      downThree: ['C', 'c1', 'c2', 'c3', 'c3', 'c2', 'c1', 'C', 'Group', 'C'],
      downTwo: ['B', 'b1', 'sum', 'c3', 'c2', 'b1'],
      across: ['a2', 'b1', 'c1', 'c2', 'b1', 'B'],
      sort: [null, null, null, 'ascending', 'none'],
      moved: ['3:3', '4:3', '5:3', '4:3'],
    });
  });

  test("a column head's second control is no Tab stop, and Control with Enter on the head presses it (0218)", () => {
    expect(seen['columnMenu']).toEqual({ stops: [0, -1], says: 'Control+Enter', opened: 1 });
  });

  test('a pick says how many rows are picked and which', () => {
    const picked = seen['picked'] as { action: string; count: number; keys: string[] }[];
    expect(picked.map(one => [one.action, one.count, one.keys.length])).toEqual([['picked', 1, 1], ['picked', 2, 2]]);
  });

  test("a header's button sorts by its column, again turns the order round, and aria-sort says which way; the arrow is the brand's icon", () => {
    expect(seen['ascending']).toEqual({ shown: [['Arya', '11'], ['Cersei', '31']], sort: [null, 'ascending', 'none'], arrows: 1 });
    expect(seen['descending']).toEqual({ shown: [['Jon', '14'], ['Cersei', '31']], sort: [null, 'descending', 'none'] });
    expect(seen['byAge'].shown).toEqual([['Arya', '11'], ['Jon', '14']]);
    expect(seen['byAge'].sort).toEqual([null, 'none', 'ascending']);
    expect(seen['byAge'].actions).toEqual([
      { action: 'sorted', column: 'name', direction: 'ascending' },
      { action: 'sorted', column: 'name', direction: 'descending' },
      { action: 'sorted', column: 'age', direction: 'ascending' },
    ]);
  });

  test('the arrow keys move cell by cell and stop at the edges; Home and End go to the ends of the row, with Control to the corners', () => {
    // From the age header: down, left twice to the box, End, Control+Home, Control+End. The stop stays one.
    expect(seen['keys']).toEqual({ walk: ['0:2', '1:2', '1:1', '1:0', '1:2', '0:0', '2:2'], stops: 1 });
  });

  test("a row's box picks it and the header's box shows part ticked; the header's box picks every row on the page", () => {
    expect(seen['one']).toEqual({ all: false, mixed: true, rows: [true, false], name: 'Select row' });
    expect(seen['all']).toEqual({ all: true, rows: [true, true] });
  });

  test('with a page size it shows that many rows, says the page, and the page buttons stop at the ends with a reason', () => {
    expect(seen['pageOne']).toEqual({ place: '1 of 2', previous: 'true', next: null });
    expect(seen['pageTwo']).toEqual({ place: '2 of 2', shown: [['Cersei', '31']], next: 'true' });
  });

  test('what the drawer holds is the whole truth: rows set to fewer, then to none, leave no old row on screen', () => {
    expect(seen['emptied']).toEqual({ all: ['Jon', 'Cersei', 'Arya'], fewer: ['Arya'], none: [], headers: 1 });
  });

  test('the box round a grid is no Tab stop of its own, since the arrows reach every cell; a plain table keeps its stop', () => {
    expect(seen['scrollStop']).toEqual({ grid: null, plain: '0' });
  });
});
