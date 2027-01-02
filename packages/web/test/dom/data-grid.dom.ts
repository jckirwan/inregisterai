/**
 * The data grid composed (#229): the table atom with the grid look and the grid-cells behaviour, sort buttons in the headers,
 * boxes that pick rows, and paging. Drawn by the live runtime in a fake DOM (happy-dom). Run in its own process by
 * `data-grid.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLImageElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { useDefinition } = await import('../../src/defaults.ts');
const { definition: bundle } = await import('../../src/definition.ts');

const columns = [
  { key: 'name', label: 'Name' },
  { key: 'age', label: 'Age' },
];
const rows = [
  { key: 'a', cells: ['Jon', 14] },
  { key: 'b', cells: ['Cersei', 31] },
  { key: 'c', cells: ['Arya', 11] },
];
const page = {
  name: 'grid-test',
  level: 'page',
  kind: 'composition',
  route: '/grid-test',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    {
      use: 'data-grid',
      props: { columns, rows, selectable: true, pagesize: 2 },
      text: { caption: 'People', selectlabel: 'Select row', selectalllabel: 'Select all rows', previouslabel: 'Previous page', nextlabel: 'Next page', pagesword: 'of', previousreason: 'First page', nextreason: 'Last page' },
      on: { sort: { action: 'sorted', args: { column: { $bind: 'event.column' }, direction: { $bind: 'event.direction' } } }, select: { action: 'picked', args: { count: { $bind: 'event.count' }, keys: { $bind: 'event.keys' } } } },
    },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, [page.name]: page } };
useDefinition(definition as never);
const target = document.createElement('div');
document.body.append(target);
const actions: unknown[] = [];
drawPage(target, { definition: definition as never, page: page.name, language: 'en', onAction: ({ action, args }) => void actions.push({ action, ...args }) });
const tick = (): Promise<void> => new Promise(done => setTimeout(done, 40));
await tick();

const table = (): HTMLTableElement => target.querySelector('table') as HTMLTableElement;
const words = (cell: Element): string => (cell.textContent ?? '').trim();
const body = (): string[][] => [...table().querySelectorAll('tbody > tr')].map(row => [...row.querySelectorAll(':scope > td, :scope > th')].slice(1).map(words));
const heads = (): HTMLTableCellElement[] => [...table().querySelectorAll<HTMLTableCellElement>('thead > tr > th')];
const stops = (): number => [...table().querySelectorAll('[tabindex="0"]')].length;
function press(key: string, extra: Record<string, unknown> = {}): void {
  const on = document.activeElement ?? document.body;
  on.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra }) as unknown as Event);
}
const focusedCell = (): string => {
  const cell = (document.activeElement as HTMLElement | null)?.closest('td, th');
  if (cell === null || cell === undefined) return 'none';
  const rows: Element[] = [...table().querySelectorAll('tr')];
  const row = cell.parentElement as Element;
  return `${rows.indexOf(row)}:${[...row.children].indexOf(cell)}`;
};
const seen: Record<string, unknown> = {};

seen["roles"] = {
  table: table().getAttribute('role'),
  heads: heads().map(cell => cell.getAttribute('role')),
  cell: table().querySelector('tbody > tr > td + td')?.getAttribute('role'),
  sort: heads().map(cell => cell.getAttribute('aria-sort')),
  stops: stops(),
  shown: body(),
};

// Sort by name: ascending, then descending, with the arrow drawn and aria-sort on the header.
const sortButton = (place: number): HTMLButtonElement => heads()[place]!.querySelector('button') as HTMLButtonElement;
sortButton(1).click();
await tick();
seen['ascending'] = { shown: body(), sort: heads().map(cell => cell.getAttribute('aria-sort')), arrows: heads()[1]!.querySelectorAll('ir-icon').length };
sortButton(1).click();
await tick();
seen['descending'] = { shown: body(), sort: heads().map(cell => cell.getAttribute('aria-sort')) };
sortButton(2).click();
await tick();
seen['byAge'] = { shown: body(), sort: heads().map(cell => cell.getAttribute('aria-sort')), actions: [...actions] };
actions.length = 0;

// The keys: from the age header, down, left, Home and Control with End.
sortButton(2).focus();
const walk: string[] = [focusedCell()];
for (const [key, extra] of [['ArrowDown', {}], ['ArrowLeft', {}], ['ArrowLeft', {}], ['End', {}], ['Home', { ctrlKey: true }], ['End', { ctrlKey: true }]] as const) {
  press(key, extra);
  walk.push(focusedCell());
}
seen['keys'] = { walk, stops: stops() };
// The box round a grid that scrolls is no Tab stop of its own: the arrows reach every cell, and the view follows focus. A plain table's box still is one.
const boxOf = (host: Element | null): string | null | undefined => host?.querySelector(':scope > [role="region"]')?.getAttribute('tabindex');
const plain = document.createElement('ir-table');
plain.setAttribute('caption', 'Plain');
const plainHead = document.createElement('ir-text');
plainHead.setAttribute('text', 'Name');
plainHead.dataset['irSlot'] = 'headers';
plain.append(plainHead);
document.body.append(plain);
await tick();
seen['scrollStop'] = { grid: boxOf(document.querySelector('ir-table[look="grid"]')), plain: boxOf(plain) };
plain.remove();

// Picking rows: one box, then the box for every row on the page.
const boxes = (): HTMLInputElement[] => [...table().querySelectorAll<HTMLInputElement>('input[type=checkbox]')];
boxes()[1]!.click();
await tick();
seen['one'] = { all: boxes()[0]!.checked, mixed: boxes()[0]!.indeterminate, rows: boxes().slice(1).map(box => box.checked), name: boxes()[1]!.closest('label')?.textContent?.trim() };
boxes()[0]!.click();
await tick();
seen['all'] = { all: boxes()[0]!.checked, rows: boxes().slice(1).map(box => box.checked) };
seen['picked'] = [...actions];

// Paging.
const pager = (): HTMLButtonElement[] => [...target.querySelectorAll<HTMLButtonElement>('ir-button[iconframe] button')];
const place = (): string => [...target.querySelectorAll('ir-text')].map(words).filter(one => / of /.test(one))[0] ?? '';
seen['pageOne'] = { place: place(), previous: pager()[0]?.getAttribute('aria-disabled'), next: pager()[1]?.getAttribute('aria-disabled') };
pager()[1]!.click();
await tick();
seen['pageTwo'] = { place: place(), shown: body(), next: pager()[1]?.getAttribute('aria-disabled') };

// What the drawer holds is the whole truth, even when it is empty: rows set to fewer, then to none, leave no old row (#229 review).
const lone = document.createElement('ir-table') as HTMLElement & { takeHeld(nodes: readonly Node[]): void };
lone.setAttribute('caption', 'Lone');
const part = (slot: string, words: string): HTMLElement => {
  const one = document.createElement('ir-text');
  one.setAttribute('text', words);
  one.dataset['irSlot'] = slot;
  return one;
};
const head = part('headers', 'Name');
const [jon, cersei, arya] = ['Jon', 'Cersei', 'Arya'].map(name => part('cells', name)) as [HTMLElement, HTMLElement, HTMLElement];
lone.append(head, jon, cersei, arya);
lone.takeHeld([head, jon, cersei, arya]);
document.body.append(lone);
await tick();
const loneRows = (): string[] => [...lone.querySelectorAll('tbody > tr')].map(row => (row.textContent ?? '').trim());
const all = loneRows();
lone.takeHeld([head, arya]);
await tick();
const fewer = loneRows();
lone.takeHeld([head]);
await tick();
seen['emptied'] = { all, fewer, none: loneRows(), headers: lone.querySelectorAll('thead th').length };

// Cells over several columns and rows: a heading over two columns, one that runs down two rows, and a wide foot.
const { behaviour: gridCells } = await import('../../src/behaviours/grid-cells.ts');
const spanned = document.createElement('div');
spanned.innerHTML = '<table><thead><tr><th>-</th><th colspan="2">Group</th></tr><tr><th>A</th><th><button>B</button></th><th><button>C</button></th></tr></thead><tbody><tr><td>a1</td><td rowspan="2">b1</td><td>c1</td></tr><tr><td>a2</td><td>c2</td></tr></tbody><tfoot><tr><td colspan="2">sum</td><td>c3</td></tr></tfoot></table>';
document.body.append(spanned);
const spannedTable = spanned.querySelector('table') as HTMLTableElement;
const moved: string[] = [];
const attached = gridCells.attach({
  element: spanned, control: () => spannedTable, cells: () => [...spannedTable.querySelectorAll('tr')].map(row => [...row.children] as HTMLTableCellElement[]), rightToLeft: () => false,
  raise: (_name: string, detail: { row: number; column: number }) => void moved.push(`${detail.row}:${detail.column}`),
} as never) as { update(reads: Record<string, unknown>): void };
attached.update({ sortcolumn: 2, direction: 'ascending', sortable: true });
const standing = (): string => words((document.activeElement as HTMLElement).closest('td, th') as Element);
const pass = (start: string, keys: readonly string[]): string[] => {
  const cell = [...spannedTable.querySelectorAll<HTMLElement>('td, th')].find(one => words(one) === start) as HTMLElement;
  (cell.querySelector('button') ?? cell).focus();
  return [start, ...keys.map(key => (press(key), standing()))];
};
seen['spans'] = {
  downThree: pass('C', ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowDown']),
  downTwo: pass('B', ['ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft']),
  across: pass('a2', ['ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']),
  sort: [...spannedTable.querySelectorAll('th')].map(cell => cell.getAttribute('aria-sort')),
  moved: moved.slice(0, 4),
};

// A column menu beside a head's sort button: no Tab stop, and Control with Enter on the head presses it (0218).
const menued = document.createElement('div');
menued.innerHTML = '<table><thead><tr><th><button>Name</button><button aria-haspopup="menu">Column menu</button></th></tr></thead><tbody><tr><td>a</td></tr></tbody></table>';
document.body.append(menued);
const menuedTable = menued.querySelector('table') as HTMLTableElement;
(gridCells.attach({
  element: menued, control: () => menuedTable, cells: () => [...menuedTable.querySelectorAll('tr')].map(row => [...row.children] as HTMLTableCellElement[]), rightToLeft: () => false, raise: () => {},
} as never) as { update(reads: Record<string, unknown>): void }).update({});
const [firstButton, menuButton] = [...menued.querySelectorAll('button')] as [HTMLButtonElement, HTMLButtonElement];
let opened = 0;
menuButton.addEventListener('click', () => (opened += 1));
firstButton.focus();
firstButton.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true }) as never);
seen['columnMenu'] = { stops: [firstButton.tabIndex, menuButton.tabIndex], says: firstButton.getAttribute('aria-keyshortcuts'), opened };

console.log(JSON.stringify({ ...seen, errors }));
