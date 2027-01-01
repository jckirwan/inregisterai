import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Page } from 'playwright';
import { drawing, type Drawn } from './miss-tables-page.ts';

/** Tables, boards and lists of terms (0252, 0253, 0254), used in Chromium as a person uses them. */
setDefaultTimeout(60_000);

let drawn: Drawn;
beforeAll(async () => {
  drawn = await drawing();
}, 180_000);
afterAll(async () => {
  await drawn?.close();
});

const words = (text: string) => ({ text: { text } });
const focused = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const at = document.activeElement as HTMLElement;
    return `${at.localName} ${at.textContent?.trim()}`;
  });
const rowsOf = (page: Page): Promise<string[]> =>
  page.$$eval('ir-table tbody tr', all => all.filter(row => !(row as HTMLElement).hidden).map(row => [...row.children].map(cell => cell.textContent).join('|')));
const menu = (label: string) => ({ menu: { label: `${label} menu`, reveal: 'hover', items: [{ button: { label: `Hide ${label}`, emphasis: 'quiet' } }, { button: { label: `Pin ${label}`, emphasis: 'quiet' } }] } });
const head = (label: string) => ({ row: { gap: 1, narrow: 'keep', children: [{ button: { label: `Sort ${label}`, emphasis: 'text' } }, menu(label)] } });

describe('a grid with a menu in a column head', () => {
  const grid = () => drawn.open([{ card: { children: [words('Card'), { table: { caption: 'People', behaviours: [{ 'grid-cells': {} }], headers: [head('Name'), head('Age')], cells: [menu('Row'), words('3'), words('Bo'), words('4')] } }] } }], ['menu']);

  test('the arrows move in the open menu and not the grid', async () => {
    const page = await grid();
    await page.getByRole('button', { name: 'Sort Name' }).focus();
    await page.keyboard.press('Control+Enter');
    await page.waitForSelector('[role=menu]');
    await page.waitForTimeout(100);
    expect(await focused(page)).toBe('button Hide Name');
    await page.keyboard.press('ArrowDown');
    expect(await focused(page)).toBe('button Pin Name');
    await page.keyboard.press('ArrowRight');
    expect(await focused(page)).toBe('button Pin Name');
    await page.keyboard.press('Home');
    expect(await focused(page)).toBe('button Hide Name');
    await page.keyboard.press('Escape');
    await page.keyboard.press('ArrowRight');
    expect(await focused(page)).toBe('button Sort Age');
    await page.close();
  });

  test('the arrows on a cell whose only control opens a menu move the grid, and Enter opens it', async () => {
    const page = await grid();
    const opener = page.getByRole('button', { name: 'Row menu' });
    await opener.focus();
    await page.keyboard.press('ArrowDown');
    expect(await focused(page)).toBe('td Bo');
    expect(await opener.getAttribute('aria-expanded')).toBe('false');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
    expect(await focused(page)).toBe('button Hide Row');
    await page.close();
  });

  test('reveal shows one head at a time, and a card round the table shows none', async () => {
    const page = await grid();
    const seen = () => page.$$eval('[data-ir-reveal]:not(ir-card)', all => all.map(one => getComputedStyle(one).opacity));
    await page.mouse.move(900, 600);
    expect(await seen()).toEqual(['0', '0', '0']);
    await page.getByText('Card').hover();
    expect(await seen()).toEqual(['0', '0', '0']);
    await page.locator('thead th').nth(1).hover();
    expect(await seen()).toEqual(['0', '1', '0']);
    await page.close();
  });
});

describe('a column of a set width', () => {
  const sized = (label: string) => ({ 'resizable-head': { label, handlelabel: `Width of ${label}`, narrowerlabel: `Narrower ${label}`, widerlabel: `Wider ${label}`, resetlabel: `Reset ${label}` } });

  for (const [name, more] of [['plain', {}], ['grid', { look: 'grid', behaviours: [{ 'grid-cells': {} }] }]] as const) {
    test(`is sized by key in a ${name} table`, async () => {
      const page = await drawn.open([{ table: { caption: 'People', widths: 'narrow wide wide', ...more, headers: ['Name', 'Age', 'City'].map(sized), cells: ['Ann', '3', 'Oslo'].map(words) } }], ['resizable-head'], { width: 1100 });
      const width = () => page.locator('thead th').first().evaluate(cell => cell.getBoundingClientRect().width);
      const before = await width();
      await page.getByRole('separator', { name: 'Width of Name' }).focus();
      await page.keyboard.press('End');
      await page.waitForTimeout(100);
      expect(await width()).toBeGreaterThan(before * 2);
      // The arrow sizes the column, and the focus stays on the handle.
      const wide = await width();
      await page.keyboard.press('ArrowLeft');
      await page.waitForTimeout(100);
      expect(await width()).toBeLessThan(wide);
      expect(await page.evaluate(() => document.activeElement?.getAttribute('role'))).toBe('separator');
      await page.close();
    });
  }
});

describe('a table drawn as a tree', () => {
  for (const [name, more, sides] of [['plain', {}, 14], ['with a side step', { paddinginline: 3 }, 14], ['with a room step', { padding: 2 }, 8], ['in the grid look', { look: 'grid' }, 14]] as const) {
    test(`steps each level in, ${name}`, async () => {
      const page = await drawn.open([{ table: { caption: 'Tree', ...more, levels: [1, 2, 3], headers: [words('Name')], cells: ['a', 'b', 'c'].map(words) } }]);
      expect(await page.$$eval('tbody td', all => all.map(cell => Number.parseFloat(getComputedStyle(cell).paddingInlineStart)))).toEqual([sides, sides + 32, sides + 64]);
      await page.close();
    });
  }

  test('sorts among rows under the same one, and keeps what was shut', async () => {
    const rows = [{ key: 'docs', level: 1, cells: ['Docs'] }, { key: 'z', level: 2, cells: ['Zeta'] }, { key: 'a', level: 2, cells: ['Alpha'] }, { key: 'bin', level: 1, cells: ['Bin'] }, { key: 'b', level: 2, cells: ['Beta'] }];
    const sorted = { '@props.rows': 'grid-rows', columns: [{ key: 'name' }], by: '@local.by', direction: '@local.direction', level: 'level', part: 'rows' };
    const turn = { '@local.direction': 'match', to: 'ascending', then: 'descending', else: 'ascending' };
    const tree = {
      name: 'sort-tree', level: 'block', kind: 'composition', purpose: 'A tree that sorts.',
      props: { rows: { type: 'array', items: { type: 'object' } } },
      local: { by: { shape: 'string', start: '' }, direction: { shape: 'string', start: 'none' } },
      composition: [{ table: {
        caption: 'Files', levels: sorted,
        behaviours: [{ 'grid-cells': { sortable: true, direction: '@local.direction', sortcolumn: { '@local.by': 'match', to: 'name', then: 1, else: 0 } } }],
        headers: [{ button: { label: 'Name', emphasis: 'text', 'on press': [{ set: { 'local.by': 'name' } }, { set: { 'local.direction': turn } }] } }],
        cells: [{ button: { label: '@row.cells.0', emphasis: 'text', each: sorted, as: 'row', key: '@row.key' } }],
      } }],
    };
    const page = await drawn.open([{ 'sort-tree': { rows } }], [], { cards: [tree] });
    await page.getByRole('button', { name: 'Bin' }).click();
    expect(await rowsOf(page)).toEqual(['Docs', 'Zeta', 'Alpha', 'Bin']);
    await page.getByRole('button', { name: 'Name' }).click();
    await page.waitForTimeout(100);
    expect(await rowsOf(page)).toEqual(['Bin', 'Docs', 'Alpha', 'Zeta']);
    await page.getByRole('button', { name: 'Name' }).click();
    await page.waitForTimeout(100);
    expect(await rowsOf(page)).toEqual(['Docs', 'Zeta', 'Alpha', 'Bin']);
    await page.close();
  });
});

describe('a table with no column heads', () => {
  test('has two row headers in a row, and no head to hear', async () => {
    const page = await drawn.open([{ table: { caption: 'Server', headless: 4, rowheadercolumns: '1 3', lines: 'both', edge: true, spans: [{ row: 2, column: 2, across: 3 }], cells: ['Product', 'Cloud', 'Billing', 'Prepaid', 'Remark', 'None'].map(words) } }]);
    expect(await page.getByRole('rowheader').allTextContents()).toEqual(['Product', 'Billing', 'Remark']);
    expect(await page.getByRole('columnheader').count()).toBe(0);
    expect(await page.locator('thead').count()).toBe(0);
    await page.close();
  });
});

describe('a button in a cell', () => {
  test('fills it in a column listed in stretch, alone and in a stack', async () => {
    const page = await drawn.open([{ table: { caption: 'Month', widths: 'wide wide', stretch: '1 2', headers: [words('A'), words('B')], cells: [{ button: { label: 'One' } }, { stack: { gap: 1, children: [{ button: { label: 'Two' } }, { button: { label: 'Three' } }] } }] } }]);
    const short = await page.$$eval('tbody td button', all => all.map(button => button.closest('td')!.clientWidth - button.getBoundingClientRect().width));
    expect(short.every(room => room < 40)).toBe(true);
    await page.close();
  });
});

describe('grid keys on whole rows', () => {
  test('a row takes focus, and typing goes to the row it names', async () => {
    const page = await drawn.open([{ table: { caption: 'Files', rowheader: true, behaviours: [{ 'grid-cells': { rows: true, typeahead: true } }], headers: [words('Name'), words('Size')], cells: ['Apple', '1', 'Banana', '2', 'Cherry', '3'].map(words) } }]);
    await page.locator('tbody th').first().click();
    await page.keyboard.press('ArrowLeft');
    expect(await focused(page)).toBe('tr Apple1');
    await page.keyboard.type('c');
    expect(await focused(page)).toBe('tr Cherry3');
    await page.close();
  });
});

describe('a pivot table', () => {
  const records = [['East', 'Ann', 'Tea', 'Q1', '2025', 2], ['East', 'Bo', 'Tea', 'Q1', '2026', 4], ['West', 'Cy', 'Coffee', 'Q2', '2026', 7]].map(([region, who, product, quarter, year, sales], at) => ({ key: String(at), region, who, product, quarter, year, sales }));
  const table = { 'pivot-table': { records, rows: ['region', 'who', 'product'], across: ['year', 'quarter'], values: [{ field: 'sales', label: 'Sum' }, { field: 'sales', is: 'average', label: 'Mean' }], total: true, caption: 'Sales', rowlabel: 'Group', totallabel: 'All' } };

  test('has heads in rows worked out from the records, rows as a tree and a total', async () => {
    const page = await drawn.open([table], ['pivot-table'], { width: 1200 });
    expect(await page.$$eval('thead tr', all => all.map(row => [...row.children].map(cell => cell.textContent).filter(text => text !== '')))).toEqual([
      ['2025', '2026'],
      ['Q1', 'Q1', 'Q2'],
      ['Group', 'Sum', 'Mean', 'Sum', 'Mean', 'Sum', 'Mean', 'All Sum', 'All Mean'],
    ]);
    expect((await rowsOf(page)).slice(0, 3)).toEqual(['East|2|2|4|4|||6|3', 'Ann|2|2|||||2|2', 'Tea|2|2|||||2|2']);
    const east = page.getByRole('button', { name: 'East' });
    await east.focus();
    await page.keyboard.press('Enter');
    expect(await east.getAttribute('aria-expanded')).toBe('false');
    expect((await rowsOf(page))[1]).toStartWith('West|');
    await page.close();
  });
});

describe('a board with a search', () => {
  test('shows the cards that hold the words, moved ones too', async () => {
    const search = { 'text-field': { name: 'q', label: 'Search', 'on change': { set: { 'local.q': '@event.value' } } } };
    const board = { board: { search: '@local.q', lanes: [{ key: 'a', label: 'To do' }, { key: 'b', label: 'Done' }], entries: [{ key: '1', label: 'Region', lane: 'a' }, { key: '2', label: 'Sales', lane: 'a' }, { key: '3', label: 'Year', lane: 'b' }], backlabel: 'Back', onlabel: 'On', movedlabel: 'Moved to' } };
    const page = await drawn.open([search, board], ['board'], { holder: { local: { q: { shape: 'string', start: '' } } } });
    const lanes = () => page.$$eval('ir-list', all => all.map(list => [...list.children].filter(card => !(card as HTMLElement).hidden).map(card => card.querySelector('p')?.textContent)));
    await page.getByRole('button', { name: /^On Region/ }).click();
    await page.waitForTimeout(100);
    for (const [typed, shown] of [['REG', [[], ['Region']]], ['year', [[], ['Year']]], ['back', [[], []]], ['', [['Sales'], ['Year', 'Region']]]] as const) {
      await page.getByRole('textbox', { name: 'Search' }).fill(typed);
      await page.keyboard.press('Tab');
      await page.waitForTimeout(100);
      expect(await lanes()).toEqual(shown as never);
    }
    await page.close();
  });
});

describe('a list of names and values that fits its names', () => {
  const list = { 'term-list': { nameplace: 'fit', names: ['ID', 'User name', 'Where they live'].map(words), values: ['4', 'Zhou', 'A value long enough to wrap over more than one line of a narrow list'].map(words) } };
  const places = (page: Page) =>
    page.$$eval('ir-term-list > [role]', all => all.map(one => {
      const box = one.getBoundingClientRect();
      return { left: box.left, right: box.right, top: Math.round(box.top) };
    }));

  for (const width of [900, 360]) {
    test(`puts each value straight after its name, a pair to a line, at ${width}px`, async () => {
      const page = await drawn.open([list], [], { width });
      const found = await places(page);
      const [names, values] = [found.slice(0, 3), found.slice(3)];
      names.forEach((name, at) => {
        expect(values[at]!.top).toBe(name.top);
        expect(Math.abs(values[at]!.left - name.right)).toBeLessThan(1);
      });
      expect(new Set(names.map(name => name.top)).size).toBe(3);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      // Right to left, the value is before its name.
      await page.evaluate(() => document.querySelector('main')!.setAttribute('dir', 'rtl'));
      const turned = await places(page);
      expect(Math.abs(turned[3]!.right - turned[0]!.left)).toBeLessThan(1);
      await page.close();
    });
  }
});

describe('columns the page gives', () => {
  test('are each drawn by their kind, and an action says its row', async () => {
    const columns = [{ key: 'name', label: 'Name' }, { key: 'site', label: 'Site', kind: 'link', to: 'url' }, { key: 'tags', label: 'Tags', kind: 'tags' }, { key: 'do', label: 'Actions', kind: 'actions', actions: [{ key: 'drop', label: 'Delete' }] }];
    const rows = [{ key: 'a', name: 'Ann', site: 'Home', url: '/a', tags: ['new', 'paid'] }, { key: 'b', name: 'Bo', site: 'Blog', url: '/b', tags: [] }];
    const table = { 'column-table': { caption: 'People', columns, rows, 'on act': { set: { 'local.said': { '@event.row': 'join', with: '@event.action' } } } } };
    const page = await drawn.open([table, words('@local.said')], ['column-table'], { holder: { local: { said: { shape: 'string', start: '' } } } });
    expect(await page.getByRole('link', { name: 'Home' }).getAttribute('href')).toBe('/a');
    expect(await rowsOf(page)).toEqual(['Ann|Home|newpaid|Delete', 'Bo|Blog||Delete']);
    await page.getByRole('button', { name: 'Delete' }).nth(1).click();
    await page.waitForTimeout(100);
    expect(await page.getByText('b drop').count()).toBe(1);
    await page.close();
  });
});

test('nothing is said on the console', () => {
  expect(drawn.errors).toEqual([]);
});
