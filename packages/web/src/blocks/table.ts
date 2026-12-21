import { IrBlock, reflect } from './base.ts';
import { nextId } from './ids.ts';

const HEAD =
  'ir:border-b-(length:--tier-border-width) ir:border-solid ir:border-(color:--table-head-line) ir:font-ir-body ir:font-(weight:--table-head-weight) ir:leading-(--table-leading) ir:text-ir-ink';
const CELL = 'ir:border-b-(length:--rule-width) ir:border-solid ir:border-ir-line ir:font-ir-body ir:leading-(--table-leading) ir:text-ir-ink';
/** The last row of a plain table ends in the brand's last rule, which may be none. A grid keeps its rule under every row. */
const LAST = 'ir:border-b-(length:--table-last-rule-width)';
/** The grid look: a frame round the table, a header of its own height, rows of one height, and a thin mark between header cells. */
const GRID_BOX = 'ir:border-solid ir:border-(length:--rule-width) ir:border-ir-line ir:rounded-ir-control';
const GRID_HEAD = 'ir:relative ir:align-middle ir:h-(--grid-head-height) ir:border-b-0 ir:px-(--grid-padding-inline) ir:after:absolute ir:after:inset-e-0 ir:after:top-1/2 ir:after:h-(--grid-head-mark-height) ir:after:-translate-y-1/2 ir:after:border-e ir:after:border-solid ir:after:border-ir-line ir:after:content-[\'\']';
const GRID_CELL = 'ir:h-(--grid-row-height) ir:border-b-0 ir:px-(--grid-padding-inline) ir:align-middle';
/** The rules of a grid are on its rows, so they run across the room left after fixed columns. */
const GRID_RULE = 'ir:border-b-(length:--rule-width) ir:border-solid ir:border-ir-line';
/** The rule under a grid's header is the table's own background, as tall as the header, so it runs across the room left after fixed columns and stays inside the header's height. */
const GRID_HEAD_RULE = 'ir:bg-[linear-gradient(to_top,var(--table-head-line)_var(--tier-border-width),transparent_var(--tier-border-width))] ir:bg-size-[100%_var(--grid-head-height)] ir:bg-no-repeat';
// A cell is aligned one way only: two alignments in one class list would leave the order of the stylesheet to choose.
const START = 'ir:text-start';
/** A number column sits at the end of its cell, its digits drawn as the brand's --table-numbers says (all one width unless it sets another). */
const NUMBER = 'ir:text-end ir:[font-variant-numeric:var(--table-numbers)]';
const ROOM = 'ir:px-ir-3 ir:py-ir-2';

/**
 * `ir-table`: facts in rows and columns. Props: `numeric`, `rowheader`, `captionunseen`, `captionplace`, `padding`, `look`, `widths`, `minheight`, `firstweight`, `nowrap`, `minwidth`. Text slot: `caption` (required).
 * Slots: `headers` (one block for each column) and `cells` (one block for each cell, row by row).
 *
 * It draws a real `<table>` with a `<caption>`, a `<th scope="col">` for each column, and a `<td>` for each cell.
 * With `rowheader`, the first cell of every row is a `<th scope="row">`, so a screen reader names the row.
 * The caption is drawn above the table, or below it with `captionplace`, or read aloud only with `captionunseen`. `padding` is a step of the space scale for the room in each cell; the words in a cell are blocks of their own, which take their own size. The weight of the headers and the colour of the rule under them are brand settings.
 * `look: grid` draws it as a data grid: a frame with the corners of a control, a header and rows of the brand's grid heights, the room at the sides of a cell the brand's grid room, and a thin mark at the end of each header cell. With `widths` it is drawn in fixed columns and the rest of the width is left empty, the rules still running across it. `widths` lists a step of the column scale for each column from the first, such as `narrow wide wide regular`, so a plain table can fix its first column alone. `minheight` is a step of the media height scale, the least height of the box, so a grid holds its place while it has few rows. `firstweight` is a step of the weight scale for the words of the first column, so a row's name stands out without being a header. The room in a header, the height of its row, where the words sit across the height of a header and of a cell (`--table-head-align`, `--table-body-align`), the line height of the words and the last rule are brand settings.
 * `minwidth` is a step of the frame scale, the least width of the rows: under it the table scrolls sideways and its columns do not get narrower.
 * With `nowrap` the words in a cell stay on one line and the table scrolls sideways instead.
 * `numeric` lists the columns (counted from 1, such as `2 3`) whose numbers sit at the end of the cell. Their digits are drawn as the brand's `--table-numbers` says: all one width, so they line up, unless it sets another.
 * The number of headers is the number of columns. A row that is short is filled out with empty cells.
 * To make rows from data, repeat one block for every cell with `each`, or repeat a composite that draws one row's cells.
 *
 * The table scrolls sideways inside its own box when it is wider than the room, so the page never does.
 * That box can be reached with the keyboard, and the caption names it.
 * With no caption, or no headers, nothing is drawn, so a table is never unnamed or without column names.
 */
export class IrTable extends IrBlock {
  static readonly observedAttributes = ['caption', 'numeric', 'rowheader', 'captionunseen', 'captionplace', 'padding', 'look', 'widths', 'minheight', 'firstweight', 'nowrap', 'minwidth'] as const;

  declare caption: string;
  declare numeric: string;
  declare rowheader: string;
  declare captionunseen: string;
  declare captionplace: string;
  declare padding: string;
  declare look: string;
  declare widths: string;
  declare minheight: string;
  declare firstweight: string;
  declare nowrap: string;
  declare minwidth: string;

  #box: HTMLElement | undefined;
  /** The table, made once and kept (0053). A redraw changes its caption and rows, never the table. */
  #table: HTMLTableElement | undefined;
  #heads: HTMLElement[] = [];
  #cells: HTMLElement[] = [];
  #own = '';

  protected override readonly takesHeld = true;

  /**
   * The blocks the page put in each slot. From the page drawer, what it holds now, in order, so rows that are sorted or paged
   * are drawn in their new order (issue 229), and an empty list empties them. Otherwise its own children, as a framework or a
   * server's page gives them: new ones replace the ones kept from before.
   */
  #take(): void {
    const from = this.held ?? [...this.children];
    const given = (slot: string): HTMLElement[] => from.filter((child): child is HTMLElement => child instanceof HTMLElement && child.dataset.irSlot === slot);
    const heads = given('headers');
    const cells = given('cells');
    // What the drawer holds is the whole truth, even when it is empty, so rows set to none leave no old row on screen.
    // Its own children are kept only until new ones come, as a server's page or a framework hands them over.
    if (this.held !== undefined || heads.length > 0) this.#heads = heads;
    if (this.held !== undefined || cells.length > 0) this.#cells = cells;
  }

  /** The columns, counted from 1, that hold numbers. */
  #numbers(): ReadonlySet<number> {
    const listed = (this.getAttribute('numeric') ?? '').split(/[\s,]+/).map(Number);
    return new Set(listed.filter(column => Number.isInteger(column) && column > 0));
  }

  /** The box that scrolls is a Tab stop, unless what it holds is a grid, whose cells the arrows reach one by one. */
  #stop(box: HTMLElement, table: HTMLElement): void {
    if (table.getAttribute('role') === 'grid') box.removeAttribute('tabindex');
    else if (box.getAttribute('tabindex') !== '0') box.tabIndex = 0;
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
      // A box that scrolls must be reachable from the keyboard, and so it must have a name. The caption is that name.
      box.setAttribute('role', 'region');
      box.setAttribute('aria-labelledby', `${this.#own}-caption`);
      this.#box = box;
    }
    const box = this.#box;
    const grid = this.choice('look', ['plain', 'grid'] as const, 'plain') === 'grid';
    box.className = `ir:ir-focus ir:block ir:max-w-full ir:min-w-0 ir:overflow-x-auto ${grid ? GRID_BOX : ''} ${this.looks(['minheight'])}`.replace(/\s+/g, ' ').trim();
    if (box.parentElement !== this) this.append(box);

    let table = this.#table;
    if (table === undefined) {
      table = document.createElement('table');
      this.#table = table;
      // A behaviour may make the table a grid (grid-cells). Then a person moves cell by cell with the arrows and the view follows
      // focus, so the box that scrolls is no Tab stop of its own: one stop for the grid, as the grid pattern asks (issue 229).
      const made = table;
      if (typeof MutationObserver !== 'undefined') new MutationObserver(() => this.#stop(box, made)).observe(table, { attributes: true, attributeFilter: ['role'] });
    }
    this.#stop(box, table);
    table.className = `ir:w-full ir:border-collapse ${this.looks(['minwidth'])} ${grid ? `ir:table-fixed ${GRID_HEAD_RULE}` : ''}`.trim();
    const title = document.createElement('caption');
    title.id = `${this.#own}-caption`;
    const below = this.choice('captionplace', ['above', 'below'] as const, 'above') === 'below';
    title.className = this.flag('captionunseen') ? 'ir:sr-only' : below ? 'ir:caption-bottom ir:pt-ir-4 ir:text-center ir:font-ir-body ir:text-ir-size-body ir:text-ir-muted' : 'ir:pb-ir-2 ir:text-start ir:font-ir-body ir:text-ir-size-small ir:text-ir-muted';
    title.textContent = caption;

    // The room in each cell is the brand's third and second spaces, or one step of the space scale.
    const room = grid ? '' : this.scaleStep('padding', '') === '' ? ROOM : this.space(['padding']);
    // One column of the colgroup for each step listed. A grid in fixed columns has one more with no width, which takes what is left.
    const widths = (this.getAttribute('widths') ?? '').split(/\s+/).filter(step => /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(step));
    const group = document.createElement('colgroup');
    for (const step of widths) {
      const column = document.createElement('col');
      column.className = `ir-colwidth-${step}`;
      group.append(column);
    }
    if (grid && widths.length > 0) group.append(document.createElement('col'));
    const lead = this.scaleStep('firstweight', '') === '' ? '' : `ir-weight-${this.scaleStep('firstweight', '')}`;
    const numbers = this.#numbers();
    const keep = this.flag('nowrap') ? 'ir:whitespace-nowrap' : '';
    const columns = this.#heads.length;
    const top = document.createElement('tr');
    this.#heads.forEach((head, index) => {
      const cell = document.createElement('th');
      cell.setAttribute('scope', 'col');
      cell.className = `${HEAD} ${keep} ${grid ? GRID_HEAD : `ir:align-(--table-head-align) ir:h-(--table-head-height) ${room}`} ${numbers.has(index + 1) ? NUMBER : START}`;
      cell.append(head);
      top.append(cell);
    });
    const header = document.createElement('thead');
    header.append(top);

    const body = document.createElement('tbody');
    for (let start = 0; start < this.#cells.length; start += columns) {
      const row = document.createElement('tr');
      row.className = grid ? GRID_RULE : '';
      const ends = !grid && start + columns >= this.#cells.length;
      for (let column = 0; column < columns; column += 1) {
        const first = column === 0 && this.flag('rowheader');
        const cell = document.createElement(first ? 'th' : 'td');
        if (first) cell.setAttribute('scope', 'row');
        cell.className = `${CELL} ${keep} ${grid ? GRID_CELL : `ir:align-(--table-body-align) ${room}`} ${numbers.has(column + 1) ? NUMBER : START} ${first ? 'ir:font-(weight:--table-row-head-weight)' : column === 0 ? lead : ''} ${ends ? LAST : ''}`.replace(/\s+/g, ' ').trim();
        const held = this.#cells[start + column];
        if (held !== undefined) cell.append(held);
        row.append(cell);
      }
      body.append(row);
    }
    table.replaceChildren(title, ...(widths.length > 0 ? [group] : []), header, body);
    if (table.parentElement !== box) box.replaceChildren(table);
  }
}

reflect(IrTable);
