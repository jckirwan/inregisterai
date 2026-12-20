import { IrBlock, reflect } from './base.ts';
import { nextId } from './ids.ts';

const HEAD =
  'ir:border-b-(length:--tier-border-width) ir:border-solid ir:border-(color:--table-head-line) ir:align-bottom ir:font-ir-body ir:font-(weight:--table-head-weight) ir:text-ir-ink';
const CELL = 'ir:border-b-(length:--rule-width) ir:border-solid ir:border-ir-line ir:align-top ir:font-ir-body ir:text-ir-ink';
// A cell is aligned one way only: two alignments in one class list would leave the order of the stylesheet to choose.
const START = 'ir:text-start';
const NUMBER = 'ir:text-end ir:tabular-nums';
const ROOM = 'ir:px-ir-3 ir:py-ir-2';

/**
 * `ir-table`: facts in rows and columns. Props: `numeric`, `rowheader`, `captionunseen`, `captionplace`, `padding`. Text slot: `caption` (required).
 * Slots: `headers` (one block for each column) and `cells` (one block for each cell, row by row).
 *
 * It draws a real `<table>` with a `<caption>`, a `<th scope="col">` for each column, and a `<td>` for each cell.
 * With `rowheader`, the first cell of every row is a `<th scope="row">`, so a screen reader names the row.
 * The caption is drawn above the table, or below it with `captionplace`, or read aloud only with `captionunseen`. `padding` is a step of the space scale for the room in each cell; the words in a cell are blocks of their own, which take their own size. The weight of the headers and the colour of the rule under them are brand settings.
 * `numeric` lists the columns (counted from 1, such as `2 3`) whose numbers sit at the end of the cell.
 * The number of headers is the number of columns. A row that is short is filled out with empty cells.
 * To make rows from data, repeat one block for every cell with `each`, or repeat a composite that draws one row's cells.
 *
 * The table scrolls sideways inside its own box when it is wider than the room, so the page never does.
 * That box can be reached with the keyboard, and the caption names it.
 * With no caption, or no headers, nothing is drawn, so a table is never unnamed or without column names.
 */
export class IrTable extends IrBlock {
  static readonly observedAttributes = ['caption', 'numeric', 'rowheader', 'captionunseen', 'captionplace', 'padding'] as const;

  declare caption: string;
  declare numeric: string;
  declare rowheader: string;
  declare captionunseen: string;
  declare captionplace: string;
  declare padding: string;

  #box: HTMLElement | undefined;
  /** The table, made once and kept (0053). A redraw changes its caption and rows, never the table. */
  #table: HTMLTableElement | undefined;
  #heads: HTMLElement[] = [];
  #cells: HTMLElement[] = [];
  #own = '';

  /** The blocks the page put in each slot. New ones replace the ones kept from before. */
  #take(): void {
    const given = (slot: string): HTMLElement[] => [...this.children].filter((child): child is HTMLElement => child instanceof HTMLElement && child.dataset.irSlot === slot);
    const heads = given('headers');
    const cells = given('cells');
    if (heads.length > 0) this.#heads = heads;
    if (cells.length > 0) this.#cells = cells;
  }

  /** The columns, counted from 1, that hold numbers. */
  #numbers(): ReadonlySet<number> {
    const listed = (this.getAttribute('numeric') ?? '').split(/[\s,]+/).map(Number);
    return new Set(listed.filter(column => Number.isInteger(column) && column > 0));
  }

  protected override update(): void {
    this.paint('ir:block ir:min-w-0');
    this.#take();
    const caption = this.getAttribute('caption') ?? '';
    if (caption === '' || this.#heads.length === 0) {
      this.#box?.remove();
      this.dataset.irMissing = caption === '' ? 'caption' : 'headers';
      return;
    }
    delete this.dataset.irMissing;
    if (this.#box === undefined) {
      this.#own = nextId('ir-table');
      const box = document.createElement('div');
      box.className = 'ir:ir-focus ir:block ir:max-w-full ir:min-w-0 ir:overflow-x-auto';
      // A box that scrolls must be reachable from the keyboard, and so it must have a name. The caption is that name.
      box.setAttribute('role', 'region');
      box.tabIndex = 0;
      box.setAttribute('aria-labelledby', `${this.#own}-caption`);
      this.#box = box;
    }
    const box = this.#box;
    if (box.parentElement !== this) this.append(box);

    const table = this.#table ?? document.createElement('table');
    this.#table = table;
    table.className = 'ir:w-full ir:border-collapse';
    const title = document.createElement('caption');
    title.id = `${this.#own}-caption`;
    const below = this.choice('captionplace', ['above', 'below'] as const, 'above') === 'below';
    title.className = this.flag('captionunseen') ? 'ir:sr-only' : below ? 'ir:caption-bottom ir:pt-ir-4 ir:text-center ir:font-ir-body ir:text-ir-size-body ir:text-ir-muted' : 'ir:pb-ir-2 ir:text-start ir:font-ir-body ir:text-ir-size-small ir:text-ir-muted';
    title.textContent = caption;

    // The room in each cell is the brand's third and second spaces, or one step of the space scale.
    const room = this.scaleStep('padding', '') === '' ? ROOM : this.space(['padding']);
    const numbers = this.#numbers();
    const columns = this.#heads.length;
    const top = document.createElement('tr');
    this.#heads.forEach((head, index) => {
      const cell = document.createElement('th');
      cell.setAttribute('scope', 'col');
      cell.className = `${HEAD} ${room} ${numbers.has(index + 1) ? NUMBER : START}`;
      cell.append(head);
      top.append(cell);
    });
    const header = document.createElement('thead');
    header.append(top);

    const body = document.createElement('tbody');
    for (let start = 0; start < this.#cells.length; start += columns) {
      const row = document.createElement('tr');
      for (let column = 0; column < columns; column += 1) {
        const first = column === 0 && this.flag('rowheader');
        const cell = document.createElement(first ? 'th' : 'td');
        if (first) cell.setAttribute('scope', 'row');
        cell.className = `${CELL} ${room} ${numbers.has(column + 1) ? NUMBER : START} ${first ? 'ir:font-(weight:--table-row-head-weight)' : ''}`;
        const held = this.#cells[start + column];
        if (held !== undefined) cell.append(held);
        row.append(cell);
      }
      body.append(row);
    }
    table.replaceChildren(title, header, body);
    if (table.parentElement !== box) box.replaceChildren(table);
  }
}

reflect(IrTable);
