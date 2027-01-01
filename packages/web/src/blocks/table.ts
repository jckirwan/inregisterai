import { IrBlock, reflect } from './base.ts';
import { stopWhenNeeded } from './tab-stop.ts';
import { AFLOAT } from './floats.ts';
import { CUT, CutWords } from './cut-words.ts';
import { nextId } from './ids.ts';
import { screenWidth } from '../behaviours/screens.ts';
import { arrange } from '../render/arrange.ts';

/** A head that is read aloud and not drawn (0205): its cells take no room, and what is in them shows while it holds the focus. */
const UNSEEN_HEAD = 'ir:relative ir:p-0 ir:border-0 ir:leading-none ir:[&>*]:sr-only ir:[&>*:focus-within]:not-sr-only';
/** A short mark between two column heads. */
const HEAD_MARK = 'ir:[&:not(:last-child)]:after:absolute ir:[&:not(:last-child)]:after:inset-e-0 ir:[&:not(:last-child)]:after:top-1/2 ir:[&:not(:last-child)]:after:h-(--grid-head-mark-height) ir:[&:not(:last-child)]:after:-translate-y-1/2 ir:[&:not(:last-child)]:after:border-e ir:[&:not(:last-child)]:after:border-solid ir:[&:not(:last-child)]:after:border-ir-line ir:[&:not(:last-child)]:after:content-[\'\']';
/** A rule round the outside of the table. */
const EDGE = 'ir:border-solid ir:border-(length:--rule-width) ir:border-ir-line';
/** The blocks of a cell take its whole width, and so does the button or link in them. */
const STRETCH = 'ir:[&>*]:flex! ir:[&>*]:w-full! ir:[&>*>:is(button,a)]:flex-1 ir:[&>*>:is(button,a)]:justify-center';
/** A row whose tick box is ticked takes the chosen tint. The tick is the cue that is not colour. */
const TICKED = 'ir:[&:has(>*>ir-checkbox_input:checked)]:[--ir-row-fill:color-mix(in_srgb,var(--color-action)_var(--row-tint),transparent)] ir:[&:has(>*>ir-checkbox_input:checked)]:bg-(--ir-row-fill) ir:[:where(ir-band[tone=strong])_&]:bg-transparent';
const HEAD =
  'ir:border-b-(length:--table-head-line-width) ir:border-solid ir:border-(color:--table-head-line) ir:font-ir-body ir:font-(weight:--table-head-weight) ir:leading-(--table-leading) ir:text-ir-ink ir:ir-head-size';
/** The muted small look of a head (issue 352): regular weight, so bold words in it still stand out. */
const MUTED_HEAD = HEAD.replace('ir:font-(weight:--table-head-weight)', 'ir:font-(weight:--weight-regular) ir:text-ir-size-small').replace(
  'ir:text-ir-ink',
  // A block in the head draws its words in its own colour and size, so those take the head's. A tone or size the use gave it stays.
  'ir:text-ir-muted ir:ir-head-muted',
);
const CELL = 'ir:border-b-(length:--rule-width) ir:border-solid ir:border-ir-line ir:font-ir-body ir:leading-(--table-leading) ir:text-ir-ink';
/**
 * The brand's fill behind the column heads, as a layer of one colour, so it lies over the surface a stuck head already has and
 * draws nothing while `--table-head-surface` is unset. A grid draws the rule under its heads on the table, so its layer stops
 * short of that rule.
 */
const HEAD_FILL = 'ir:bg-[linear-gradient(var(--table-head-surface),var(--table-head-surface))]';
const GRID_HEAD_FILL = 'ir:bg-[linear-gradient(to_top,transparent_var(--table-head-line-width),var(--table-head-surface)_var(--table-head-line-width))]';
/** Which rules a plain table draws round its cells (0186). Rows is today's look: a rule under every row. */
const LINES = ['rows', 'columns', 'both', 'none'] as const;
const BETWEEN = 'ir:[&:not(:last-child)]:border-e-(length:--rule-width)';
/** A detail row is there only while its block is shown. A block that is hidden hides its row, with no script watching it. */
const DETAIL = 'ir:[&:has(>td>[hidden])]:hidden';
/** The most rows of groups over the column heads, so the work and the head stay small. */
const MOST_GROUP_ROWS = 4;
/** A group of columns is named over the middle of them. */
const GROUP = 'ir:text-center';
/** The foot's rule is above it, so it is told apart from the rows. */
const FOOT = 'ir:border-t-(length:--rule-width) ir:font-(weight:--table-head-weight)';
/** The last row of a plain table ends in the brand's last rule, which may be none. A grid keeps its rule under every row. */
const LAST = 'ir:border-b-(length:--table-last-rule-width)';
/** The grid look: a frame round the table, a header of its own height, rows of one height, and a thin mark between header cells. */
const GRID_BOX = 'ir:border-solid ir:border-(length:--rule-width) ir:border-ir-line ir:rounded-ir-control';
const GRID_HEAD = 'ir:relative ir:align-middle ir:h-(--grid-head-height) ir:border-b-0 ir:px-(--grid-padding-inline) ir:after:absolute ir:after:inset-e-0 ir:after:top-1/2 ir:after:h-(--grid-head-mark-height) ir:after:-translate-y-1/2 ir:after:border-e ir:after:border-solid ir:after:border-ir-line ir:after:content-[\'\']';
const GRID_CELL = 'ir:h-(--grid-row-height) ir:border-b-0 ir:px-(--grid-padding-inline) ir:align-middle';
/** The rules of a grid are on its rows, so they run across the room left after fixed columns. */
const GRID_RULE = 'ir:border-b-(length:--rule-width) ir:border-solid ir:border-ir-line';
/** The rule under a grid's header is the table's own background, as tall as the header, so it runs across the room left after fixed columns and stays inside the header's height. */
const GRID_HEAD_RULE = 'ir:bg-[linear-gradient(to_top,var(--table-head-line)_var(--table-head-line-width),transparent_var(--table-head-line-width))] ir:bg-size-[100%_var(--grid-head-height)] ir:bg-no-repeat';
// A cell is aligned one way only: two alignments in one class list would leave the order of the stylesheet to choose.
const START = 'ir:text-start';
/** A number column sits at the end of its cell, its digits drawn as the brand's --table-numbers says (all one width unless it sets another). */
const NUMBER = 'ir:text-end ir:[font-variant-numeric:var(--table-numbers)]';
/** A cell's room above and below is the brand's, so a brand gives cells their own while a head keeps `--table-head-padding-block`. */
const CELL_BLOCK = 'ir:py-(--table-cell-padding-block)';
/** Its room at the sides is the brand's too, the same for a head as for the cells under it, so their words line up. */
const CELL_SIDES = 'ir:px-(--table-cell-padding-inline)';
const ROOM = `${CELL_SIDES} ${CELL_BLOCK}`;

/**
 * The tones a row may take (issue 354). Each is a share (`--row-tint`) of one of the brand's own colours, see-through, so it lies
 * on whatever surface the table is on: the page, a card or an inverse panel. The check holds the words on each (`rowFloors`).
 * In a strong band, whose words have only the room its own pair holds, no row is tinted.
 */
const TINTED = 'ir:bg-(--ir-row-fill) ir:[:where(ir-band[tone=strong])_&]:bg-transparent ir:[:where(ir-band[tone=strong])_&]:[--ir-row-fill:transparent]';
const ROW_TINTS: Readonly<Record<string, string>> = {
  muted: `ir:[--ir-row-fill:color-mix(in_srgb,var(--color-text)_var(--row-tint),transparent)] ${TINTED}`,
  warning: `ir:[--ir-row-fill:color-mix(in_srgb,var(--color-warning)_var(--row-tint),transparent)] ${TINTED}`,
  danger: `ir:[--ir-row-fill:color-mix(in_srgb,var(--color-danger)_var(--row-tint),transparent)] ${TINTED}`,
  chosen: `ir:[--ir-row-fill:color-mix(in_srgb,var(--color-action)_var(--row-tint),transparent)] ${TINTED}`,
};
/** The look of an untinted row under a pointer. A tinted row keeps its tint, which says something. */
const ROW_HOVER = 'ir:hover:[--ir-row-fill:color-mix(in_srgb,var(--color-text)_var(--row-hover-tint),transparent)] ir:hover:bg-(--ir-row-fill) ir:[:where(ir-band[tone=strong])_&]:hover:bg-transparent';

/**
 * A head that stays in view (issue 354): on the brand's surface, so rows pass under it, and in the bar's layer, inside the
 * table's own stacking context, so a bar at the top of the page is still over it. `--ir-table-top` is where it stops.
 */
const STUCK_HEAD = 'ir:sticky ir:top-(--ir-table-top) ir:ir-layer-sticky ir:bg-ir-surface';
/**
 * The first columns that stay as the table scrolls sideways (issue 375): each cell has the surface of its own, so the others pass
 * under it, and the row's tint over that. The head of such a column is over the other heads, which stay too.
 */
const STAYS = ['ir:sticky ir:inset-s-0 ir:bg-ir-surface', 'ir:sticky ir:inset-s-(--ir-col-1) ir:bg-ir-surface'];
const STAYS_CELL = 'ir:z-1 ir:bg-[linear-gradient(var(--ir-row-fill,transparent),var(--ir-row-fill,transparent))]';
const STAYS_HEAD = 'ir:z-11';
/** A control past the columns that stay is scrolled clear of them when it takes focus (WCAG 2.4.11). */
const CLEAR_SIDE = 'ir:[&_tbody_:is(a,button,input,select,textarea,summary,[tabindex])]:[scroll-margin-inline-start:var(--ir-table-cols,0px)]';

/** While the table fits, the page scrolls it: the box clips nothing, so the heads stop under the page's bar. */
const PAGE_BOX = 'ir:ir-table-paged';
/** While it is wider than its room, the box scrolls both ways and is no taller than the screen between the bars. */
const SCROLL_BOX = 'ir:ir-table-boxed';
/** A control under the heads is scrolled clear of them when it takes focus, as of the page's bar (WCAG 2.4.11). */
const CLEAR = 'ir:[&_tbody_:is(a,button,input,select,textarea,summary,[tabindex])]:[scroll-margin-block-start:var(--ir-table-head,0px)]';

/**
 * `ir-table`: facts in rows and columns. Props: `numeric`, `rowheader`, `rowheadercolumn`, `sortcolumn`, `direction`, `headfit`, `pagescroll`, `captionunseen`, `captionplace`, `padding`, `look`, `headlook`, `widths`, `minheight`, `firstweight`, `nowrap`, `cut`, `minwidth`. Text slot: `caption` (required).
 * Slots: `headers` (one block for each column) and `cells` (one block for each cell, row by row).
 *
 * It draws a real `<table>` with a `<caption>`, a `<th scope="col">` for each column, and a `<td>` for each cell.
 * With `rowheader`, the first cell of every row is a `<th scope="row">`, so a screen reader names the row. `rowheadercolumn`
 * names another column for it, counted from 1.
 * `sortcolumn` and `direction` say which column the rows are sorted by and which way, as `aria-sort` on that head (issue 357). The
 * table stays a table, with the usual Tab order; a button in the head sorts, and the page sorts the rows. In a grid, the
 * `grid-cells` behaviour says this instead.
 * The caption is drawn above the table, or below it with `captionplace`, or read aloud only with `captionunseen`. `padding` is a step of the space scale for the room in each cell; the words in a cell are blocks of their own, which take their own size. The weight of the headers and the colour of the rule under them are brand settings.
 * `headlook: muted` draws the column heads small, muted and in the regular weight, and the text and rich text in them take
 * that look, with their bold words and links.
 * `look: grid` draws it as a data grid: a frame with the corners of a control, a header and rows of the brand's grid heights, the room at the sides of a cell the brand's grid room, and a thin mark at the end of each header cell. With `widths` it is drawn in fixed columns and the rest of the width is left empty, the rules still running across it. `widths` lists a step of the column scale for each column from the first, such as `narrow wide wide regular`, so a plain table can fix its first column alone. `minheight` is a step of the media height scale, the least height of the box, so a grid holds its place while it has few rows. `firstweight` is a step of the weight scale for the words of the first column, so a row's name stands out without being a header. The room above and below a cell and a header (`--table-cell-padding-block`, `--table-head-padding-block`), the height of a header row, where the words sit across the height of a header and of a cell (`--table-head-align`, `--table-body-align`), the line height of the words and the last rule are brand settings.
 * `paddinginline` and `paddingblock` are steps of the space scale for the sides and for the top and bottom of each cell, over
 * `padding`.
 * `rowtones` has one item for each row, in order: a tone (`muted`, `warning`, `danger`, `chosen`, or nothing), or the row's own
 * record, whose `tone` is read. Colour is never the only cue (WCAG 1.4.1): a cell must say what the tint means. `rowhover`
 * tints an untinted row under a pointer.
 * `stickyheads` keeps the column heads in view. While the table fits its room they stop at the top of the page, below a sticky
 * bar. While it is wider, the box scrolls both ways, no taller than the screen, and the heads stop at the top of the box.
 * `pagescroll`, with `stickyheads`, lets the page scroll both ways for a table wider than its room, from the `md` screen step up:
 * the heads stop at the top of the window, below a sticky bar, and move sideways with their columns. Narrower than that the
 * box scrolls as it does without it, so no page has to be scrolled both ways on a phone or at 400% zoom (WCAG 1.4.10).
 * `headunseen` reads the column heads aloud and does not draw them, `headrule: none` leaves out the rule under them,
 * `headmarks` puts a short mark between them, and `edge` rules the outside of the table. `stretch` lists the columns whose
 * blocks take the whole cell. `tintticked` tints a row whose tick box is ticked. `groupkeys`, one for each column, names the
 * groups over the heads from data; a list as a key gives a row of groups for each name in it, and the cells then list the
 * heads that name them in `headers`. `levels`, one for each row, draws them as a tree, opened from a button in the `treecolumn`.
 * In `widths`, `share` to `share-6` divide the width by their parts.
 * `minwidth` is a step of the frame scale, the least width of the rows: under it the table scrolls sideways and its columns do not get narrower.
 * `stickycolumns`, 1 or 2, keeps the first columns at the start as the table scrolls sideways, such as a column of names, with
 * the row's tint on them. Where they would take more than two thirds of the box, only as many stay as leave room to scroll.
 * In `widths`, `fit` is a column as narrow as what is in it, such as one of tick boxes, and `rest` one with no width of its own.
 * `cut` lists the columns, counted from 1, whose text and links are one line that ends in an ellipsis, so a long name does not
 * widen the column. The full words show in a note over the page, so no row moves (0118, `cut-words.ts`): when a mouse rests on
 * the cell, when the keyboard is on it or on a control in it, and when a finger touches the words. On a touch screen a link is
 * not cut, since a touch follows it. A screen reader always reads the words in full, and paper shows them.
 * `spans` lists the cells of the body that run across columns or down rows, each with the row and column it starts at (0186).
 * `groupspans` names groups of columns over the heads: one entry each, a number of columns for a block of the `groups` slot, or
 * `-` for one column with none. The `foot` slot draws a foot, its cells as wide as `footspans` says. With `detail`, each row
 * takes one block more, drawn in a row of its own under it, hidden while the block is. `lines` says which rules are drawn.
 * With `nowrap` the words in a cell stay on one line and the table scrolls sideways instead.
 * `numeric` lists the columns (counted from 1, such as `2 3`) whose numbers sit at the end of the cell. Their digits are drawn as the brand's `--table-numbers` says: all one width, so they line up, unless it sets another.
 * The number of headers is the number of columns. A row that is short is filled out with empty cells.
 * Each block is one cell. A composition that draws several blocks fills that many cells, so it can draw a row. A window over the
 * page, and a panel placed beside a button by `anchor-position`, is no cell of its own: it stays with the block before it.
 * To make rows from data, repeat one block for every cell with `each`, or repeat a composite that draws one row's cells.
 *
 * The table scrolls sideways inside its own box when it is wider than the room, so the page never does.
 * That box can be reached with the keyboard, and the caption names it.
 * With no caption, or no headers, nothing is drawn, so a table is never unnamed or without column names.
 */
export class IrTable extends IrBlock {
  static readonly observedAttributes = ['caption', 'numeric', 'rowheader', 'captionunseen', 'captionplace', 'padding', 'look', 'widths', 'minheight', 'firstweight', 'nowrap', 'minwidth', 'headlook', 'paddinginline', 'paddingblock', 'rowtones', 'rowhover', 'stickyheads', 'pagescroll', 'rowheadercolumn', 'sortcolumn', 'direction', 'stickycolumns', 'headfit', 'cut', 'spans', 'groupspans', 'footspans', 'detail', 'lines', 'headunseen', 'headrule', 'edge', 'headmarks', 'tintticked', 'stretch', 'groupkeys', 'levels', 'treecolumn', 'tabstop', 'rowheadercolumns', 'headless'] as const;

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
  declare headlook: string;
  declare paddinginline: string;
  declare paddingblock: string;
  declare rowhover: string;
  declare headfit: string;
  declare stickyheads: string;
  declare pagescroll: string;
  declare rowheadercolumn: string;
  declare sortcolumn: string;
  declare direction: string;
  declare stickycolumns: string;
  declare cut: string;
  declare groupspans: string;
  declare footspans: string;
  declare detail: string;
  declare lines: string;
  declare headunseen: string;
  declare headrule: string;
  declare edge: string;
  declare headmarks: string;
  declare tintticked: string;
  declare stretch: string;
  declare treecolumn: string;

  #groupkeys: unknown;
  #levels: unknown;
  /** Whether each row that has rows under it is open. What a press said, until a new list of levels is handed in. */
  #open = new WeakMap<HTMLTableRowElement, boolean>();
  /** Whether rows are drawn as a tree, so what that wrote is taken off when they no longer are. */
  #treed = false;
  #pressed = false;

  get groupkeys(): unknown {
    return this.#groupkeys ?? this.#listOf('groupkeys');
  }

  set groupkeys(next: unknown) {
    this.#groupkeys = next;
    if (this.isConnected) this.redraw();
  }

  get levels(): unknown {
    return this.#levels ?? this.#listOf('levels');
  }

  set levels(next: unknown) {
    // A list that holds the same rows in another order, as a sort does, keeps what a person opened and shut.
    if (!sameRows(this.#levels, next)) this.#open = new WeakMap();
    this.#levels = next;
    if (this.isConnected) this.redraw();
  }

  #listOf(name: string): unknown {
    const raw = this.getAttribute(name);
    if (raw === null || raw.trim() === '') return undefined;
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      console.warn(`InRegisterAi: the ${name} attribute of table is not JSON. It is left out.`);
      return undefined;
    }
  }

  /**
   * The rows of groups over the heads, the top one first: as written, or worked out from the keys, one for each column. A key
   * may be a list, one name for each row. Keys side by side that match, and match in every row above, are one group.
   */
  #groupsOver(): readonly (readonly string[])[] {
    const written = (this.getAttribute('groupspans') ?? '').split(/\s+/).filter(entry => entry !== '');
    const keys = this.groupkeys;
    if (written.length > 0) return [written];
    if (!Array.isArray(keys)) return [];
    const names = (keys as readonly unknown[]).map(key => {
      const value = typeof key === 'object' && key !== null && !Array.isArray(key) ? (key as { group?: unknown }).group : key;
      return (Array.isArray(value) ? (value as readonly unknown[]) : [value]).slice(0, MOST_GROUP_ROWS).map(one => (typeof one === 'string' || typeof one === 'number' ? String(one) : ''));
    });
    const deep = names.reduce((most, column) => Math.max(most, column.length), 0);
    return Array.from({ length: deep }, (_, row) => {
      const out: string[] = [];
      names.forEach((column, at) => {
        const name = column[row] ?? '';
        const before = names[at - 1];
        if (name !== '' && before !== undefined && column.slice(0, row + 1).every((one, index) => one === before[index])) out[out.length - 1] = String(Number(out[out.length - 1]) + 1);
        else out.push(name === '' ? '-' : '1');
      });
      return out;
    });
  }

  /** How many row headers have been given an id, so none is given twice. */
  #named = 0;

  /**
   * With two or more rows of groups, each column head and body cell lists the heads that name it, in `headers` (0218): a
   * screen reader cannot always tell that from where they stand. With one row or none, `scope` says it and nothing is added.
   */
  #headers(columns: number, over: readonly (readonly string[])[], heading: number): void {
    const many = over.length > 1;
    if (!many && !this.#listedHeads) return;
    this.#listedHeads = many;
    const header = this.#header as HTMLTableSectionElement;
    /** For each column, the ids of the heads over it, the top one first. */
    const above: string[][] = Array.from({ length: columns }, () => []);
    over.forEach((entries, row) => {
      let at = 0;
      entries.forEach((entry, index) => {
        const cell = header.children[row]?.children[index];
        const wide = Math.max(1, Number(entry) || 1);
        if (cell !== undefined) {
          if (many && cell.localName === 'th') {
            write(cell, 'id', `${this.#own}-group-${row}-${index}`);
            listed(cell, above[at] ?? []);
            for (let column = at; column < Math.min(columns, at + wide); column += 1) above[column]?.push(`${this.#own}-group-${row}-${index}`);
          } else {
            cell.removeAttribute('id');
            cell.removeAttribute('headers');
          }
        }
        at += wide;
      });
    });
    [...(header.lastElementChild?.children ?? [])].forEach((cell, column) => {
      if (many) {
        write(cell, 'id', `${this.#own}-column-${column}`);
        listed(cell, above[column] ?? []);
        above[column]?.push(`${this.#own}-column-${column}`);
      } else {
        cell.removeAttribute('id');
        cell.removeAttribute('headers');
      }
    });
    for (const section of [this.#body, this.#footer]) {
      // How many more rows each column is covered for by a cell from above.
      const covered = new Array<number>(columns).fill(0);
      for (const row of section?.children ?? []) {
        if (row.hasAttribute('data-ir-detail')) continue;
        let name = '';
        if (many && heading >= 0) {
          const head = [...row.children].find(cell => cell.getAttribute('scope') === 'row');
          if (head !== undefined) {
            name = head.getAttribute('id') ?? '';
            if (!name.startsWith(`${this.#own}-row-`)) head.setAttribute('id', (name = `${this.#own}-row-${(this.#named += 1)}`));
          }
        }
        let at = 0;
        for (const cell of row.children) {
          while ((covered[at] ?? 0) > 0) at += 1;
          const across = Number(cell.getAttribute('colspan') ?? 1);
          covered.fill(Number(cell.getAttribute('rowspan') ?? 1), at, at + across);
          const ids = many ? [...new Set(above.slice(at, at + across).flat())] : [];
          if (cell.getAttribute('scope') !== 'row' && name !== '') ids.push(name);
          listed(cell, ids);
          at += across;
        }
        for (let column = 0; column < columns; column += 1) if ((covered[column] as number) > 0) covered[column] = (covered[column] as number) - 1;
      }
    }
  }

  /** Whether the cells list their heads, so the lists are taken off when the rows of groups go. */
  #listedHeads = false;

  /**
   * Draws the rows as a tree (0205): each row's cell in the tree column stands in by its level, a row with rows under it says on
   * its button whether it is open, and rows under a closed one are hidden. A row under another says which, so the depth is not
   * told by the room alone.
   */
  #tree(): void {
    const given = this.levels;
    const list = Array.isArray(given) ? (given as readonly unknown[]) : [];
    if (list.length === 0 && !this.#treed) return;
    this.#treed = list.length > 0;
    if (!this.#pressed) {
      this.#pressed = true;
      this.addEventListener('press', event => this.#toggle(event));
    }
    const at = Math.max(1, Math.trunc(Number(this.getAttribute('treecolumn')) || 1)) - 1;
    const level = (index: number): number => {
      const one = list[index];
      const value = typeof one === 'object' && one !== null ? (one as { level?: unknown }).level : one;
      return typeof value === 'number' && value >= 1 ? Math.trunc(value) : 1;
    };
    // What a cell's own room at the sides is, so a row stands in from there.
    const own = this.scaleStep('paddinginline', '') || this.scaleStep('padding', '');
    const side = this.getAttribute('look') === 'grid' ? 'var(--grid-padding-inline)' : own === '' ? 'var(--table-cell-padding-inline)' : `var(--space-${own})`;
    /** The rows this one is under, the nearest last. */
    const above: { readonly level: number; readonly open: boolean; readonly name: string }[] = [];
    this.#order.forEach((row, index) => {
      const cell = row.children[at] as HTMLElement | undefined;
      const deep = level(index);
      while (above.length > 0 && above[above.length - 1]!.level >= deep) above.pop();
      const parent = index + 1 < this.#order.length && level(index + 1) > deep;
      const one = list[index];
      const open = this.#open.get(row) ?? !(typeof one === 'object' && one !== null && (one as { open?: unknown }).open === false);
      const hidden = above.some(up => !up.open);
      if (row.hidden !== hidden) row.hidden = hidden;
      if (list.length > 0) write(row, 'data-ir-level', String(deep));
      else row.removeAttribute('data-ir-level');
      if (cell !== undefined) {
        // Said as important, since a class for the cell's room may be.
        cell.style.setProperty('padding-inline-start', deep > 1 ? `calc(${side} + ${deep - 1} * var(--space-5))` : '', 'important');
        const under = above.at(-1)?.name ?? '';
        if (under === '') cell.removeAttribute('aria-description');
        else write(cell, 'aria-description', under);
        const control = cell.querySelector('button');
        if (control !== null) {
          if (parent) write(control, 'aria-expanded', String(open));
          else control.removeAttribute('aria-expanded');
        }
      }
      if (parent) above.push({ level: deep, open, name: cell?.textContent?.trim() ?? '' });
    });
  }

  /** A press on the button of a row that has rows under it opens or closes it, and tells the page. */
  #toggle(event: Event): void {
    const control = (event.target as Element).querySelector?.('button[aria-expanded]') ?? (event.target as Element).closest?.('button[aria-expanded]');
    const row = control?.closest('tr');
    const index = row === null || row === undefined ? -1 : this.#order.indexOf(row);
    const column = Math.max(1, Math.trunc(Number(this.getAttribute('treecolumn')) || 1)) - 1;
    if (!this.#treed || control === null || control === undefined || index < 0 || row?.children[column]?.contains(control) !== true) return;
    const open = control.getAttribute('aria-expanded') !== 'true';
    this.#open.set(row as HTMLTableRowElement, open);
    this.#tree();
    this.raise('expand', { row: index + 1, open });
  }

  #spans: unknown;
  /** Whether a cell ran across or down when it was last drawn. What a page wrote may have, so it is so at first. */
  #ran = true;
  #groups: HTMLElement[][] = [];
  #foot: HTMLElement[][] = [];
  #footer: HTMLTableSectionElement | undefined;
  /** The row under each row that holds its detail. */
  readonly #details = new WeakMap<HTMLTableRowElement, HTMLTableRowElement>();

  get spans(): unknown {
    if (this.#spans !== undefined) return this.#spans;
    const raw = this.getAttribute('spans');
    if (raw === null || raw.trim() === '') return undefined;
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      console.warn('InRegisterAi: the spans attribute of table is not JSON. No cell is spanned.');
      return undefined;
    }
  }

  set spans(next: unknown) {
    this.#spans = next;
    if (this.isConnected) this.redraw();
  }

  /** How far the cell that starts at a row and column of the body runs, both counted from 1. */
  #spanned(): ReadonlyMap<string, { readonly across: number; readonly down: number }> {
    const given = this.spans;
    const whole = (value: unknown): number => (typeof value === 'number' && Number.isInteger(value) && value > 1 ? value : 1);
    return new Map(
      (Array.isArray(given) ? (given as readonly unknown[]) : []).flatMap(one => {
        if (typeof one !== 'object' || one === null) return [];
        const { row, column, across, down } = one as Record<string, unknown>;
        return [[`${Number(row)},${Number(column)}`, { across: whole(across), down: whole(down) }] as const];
      }),
    );
  }

  /** The heads this table has said are sorted, so it takes back only what it said: a behaviour may say its own. */
  readonly #marked = new WeakSet<Element>();

  #tones: unknown;
  /** The tones already said to be unknown, so each is said once. */
  #said = new Set<string>();
  #watch: ResizeObserver | undefined;
  /** The settings the box was last fitted for: what is watched is only sizes, and these change none. */
  #fitted = '';
  /** Whether the table was last seen wider than its box. */
  #wide = false;
  /** How many of the columns asked to stay have room to: none where they would cover most of the box. */
  #held = 2;

  get rowtones(): unknown {
    if (this.#tones !== undefined) return this.#tones;
    const raw = this.getAttribute('rowtones');
    if (raw === null || raw.trim() === '') return undefined;
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      console.warn('InRegisterAi: the rowtones attribute of table is not JSON. No row is tinted.');
      return undefined;
    }
  }

  set rowtones(next: unknown) {
    this.#tones = next;
    if (this.isConnected) this.#tintSoon();
  }

  /** The rows as they are drawn now, in order. */
  #order: readonly HTMLTableRowElement[] = [];
  #tinting = false;

  /**
   * Tints the rows once the page has finished changing them. The tones and the rows arrive one after the other when a list is
   * sorted or filtered, so tinting at once would write a row twice; a row that moved already carries its own tint.
   */
  #tintSoon(): void {
    if (this.#tinting) return;
    this.#tinting = true;
    queueMicrotask(() => {
      this.#tinting = false;
      this.#tint();
    });
  }

  #tint(): void {
    const grid = this.choice('look', ['plain', 'grid'] as const, 'plain') === 'grid';
    const tints = this.#tints();
    const hover = this.flag('rowhover') ? ROW_HOVER : '';
    const ticked = this.flag('tintticked') ? TICKED : '';
    this.#order.forEach((row, index) => write(row, 'class', `${grid ? GRID_RULE : ''} ${tints[index] || `${hover} ${ticked}`.trim()}`.trim()));
  }

  /** The tint of each row, by its place. */
  #tints(): readonly string[] {
    const given = this.rowtones;
    if (!Array.isArray(given)) return [];
    return (given as readonly unknown[]).map(item => {
      const tone = typeof item === 'object' && item !== null ? (item as { tone?: unknown }).tone : item;
      if (typeof tone !== 'string' || tone === '' || tone === 'none') return '';
      if (Object.hasOwn(ROW_TINTS, tone)) return ROW_TINTS[tone] as string;
      if (!this.#said.has(tone)) console.warn(`InRegisterAi: table was given the row tone ${JSON.stringify(tone)}. The tones are ${Object.keys(ROW_TINTS).join(', ')} and none. The row is not tinted.`);
      this.#said.add(tone);
      return '';
    });
  }

  /** The room in a head or a cell: a side or a top and bottom step over `padding`, or the usual. */
  #room(): string {
    const all = this.scaleStep('padding', '');
    const sides = this.scaleStep('paddinginline', '');
    const ends = this.scaleStep('paddingblock', '');
    if (sides === '' && ends === '') return all === '' ? ROOM : this.space(['padding']);
    const inline = sides !== '' ? `ir-paddinginline-${sides}` : all !== '' ? `ir-paddinginline-${all}` : CELL_SIDES;
    const block = ends !== '' ? `ir-paddingblock-${ends}` : all !== '' ? `ir-paddingblock-${all}` : CELL_BLOCK;
    return `${inline} ${block}`;
  }

  /** The box's classes: how it scrolls, which depends on whether the table fits while the heads stay in view. */
  #dress(box: HTMLElement, grid: boolean, stuck: boolean): void {
    const scroll = !stuck ? 'ir:overflow-x-auto' : `ir:isolate ${this.#wide ? SCROLL_BOX : PAGE_BOX}`;
    write(box, 'class', `ir:ir-focus ir:block ir:max-w-full ir:min-w-0 ${scroll} ${grid ? GRID_BOX : ''} ${this.looks(['minheight'])}`.replace(/\s+/g, ' ').trim());
  }

  /** The columns asked to stay, one or two; none in a grid, whose rules are on its rows. */
  #asked(): number {
    const wanted = Math.min(2, Math.max(0, Math.trunc(this.count('stickycolumns') ?? 0)));
    return this.choice('look', ['plain', 'grid'] as const, 'plain') === 'grid' ? 0 : wanted;
  }

  /**
   * Watches the room and the table while the heads or the first columns stay in view: whether it fits, how tall the heads are and
   * how wide the columns, which is how far a focused control is kept from them. A browser that cannot watch gets the box that
   * scrolls, so nothing is ever cut off.
   */
  #stick(box: HTMLElement, table: HTMLTableElement, stuck: boolean): void {
    if (!stuck && this.#asked() === 0) {
      this.#watch?.disconnect();
      this.#watch = undefined;
      for (const name of ['--ir-table-head', '--ir-table-cols', '--ir-col-1']) box.style.removeProperty(name);
      return;
    }
    if (typeof ResizeObserver !== 'function') {
      this.#wide = stuck;
      this.#held = 1;
      return;
    }
    const settings = `${stuck} ${this.flag('pagescroll')} ${this.#asked()}`;
    const changed = settings !== this.#fitted;
    this.#fitted = settings;
    if (this.#watch !== undefined) {
      if (changed) this.#fitSoon(box, table);
      return;
    }
    // On the next frame, since changing the box inside the watch would change what is being watched.
    this.#watch = new ResizeObserver(() => this.#fitSoon(box, table));
    this.#watch.observe(box);
    this.#watch.observe(table);
  }

  /** The tables to be fitted at the next frame. */
  static readonly #unfitted = new Map<IrTable, readonly [HTMLElement, HTMLTableElement]>();

  /**
   * Fits on the next frame, with every other table asked for by then: all are measured before any is written, since a size read
   * after a write has the browser style and lay out the page again.
   */
  #fitSoon(box: HTMLElement, table: HTMLTableElement): void {
    IrTable.#unfitted.set(this, [box, table]);
    requestAnimationFrame(() => {
      const due = [...IrTable.#unfitted];
      IrTable.#unfitted.clear();
      const writes = due.map(([one, parts]) => one.#fit(...parts));
      for (const write of writes) write?.();
    });
  }

  /** Reads how the table fits, and gives back what is to be written for it. */
  #fit(box: HTMLElement, table: HTMLTableElement): (() => void) | undefined {
    const room = box.clientWidth;
    if (room === 0) return undefined;
    const columns = this.#columnsFit(room);
    const heads = this.flag('stickyheads');
    const head = heads ? `${this.#header?.offsetHeight ?? 0}px` : '';
    // Where the page scrolls for a wide table, the table is treated as one that fits: the box clips nothing.
    const paged = heads && this.flag('pagescroll') && typeof matchMedia === 'function' && matchMedia(`(min-width: ${screenWidth('md')})`).matches;
    const wide = heads && !paged && table.offsetWidth > room + 1;
    return () => {
      for (const [name, value] of columns.sizes) {
        if (box.style.getPropertyValue(name) !== value) box.style.setProperty(name, value);
      }
      if (columns.held !== this.#held && this.#asked() !== 0) {
        this.#held = columns.held;
        this.update();
      }
      if (!heads) return;
      if (box.style.getPropertyValue('--ir-table-head') !== head) box.style.setProperty('--ir-table-head', head);
      if (wide === this.#wide) return;
      this.#wide = wide;
      this.#dress(box, this.choice('look', ['plain', 'grid'] as const, 'plain') === 'grid', true);
      table.classList.toggle(CLEAR, !wide);
    };
  }

  /** Keeps only as many columns as leave a third of the box to scroll in, and says how wide they are. */
  #columnsFit(room: number): { held: number; sizes: readonly (readonly [string, string])[] } {
    const heads = [...(this.#header?.lastElementChild?.children ?? [])].slice(0, this.#asked()) as HTMLElement[];
    let width = 0;
    let held = 0;
    for (const head of heads) {
      if (width + head.offsetWidth > (room * 2) / 3) break;
      width += head.offsetWidth;
      held += 1;
    }
    return { held, sizes: [['--ir-col-1', `${heads[0]?.offsetWidth ?? 0}px`], ['--ir-table-cols', `${width}px`]] };
  }

  #box: HTMLElement | undefined;
  /** The table, made once and kept (0053). A redraw changes its caption and rows, never the table. */
  #table: HTMLTableElement | undefined;
  #title: HTMLTableCaptionElement | undefined;
  #group: HTMLTableColElement | undefined;
  /** What the colgroup was made from. */
  #fixed = '';
  #header: HTMLTableSectionElement | undefined;
  #body: HTMLTableSectionElement | undefined;
  /** Each row drawn, by the first block in it. */
  #rows = new Map<Node, HTMLTableRowElement>();
  /** What each head and cell holds: one block, and any part that floats beside it. */
  #heads: HTMLElement[][] = [];
  #cells: HTMLElement[][] = [];
  #own = '';

  protected override readonly takesHeld = true;

  /** The rows taken off the page since the page drawer last asked. */
  #gone = new Set<Node>();

  override takenWhole(): ReadonlySet<Node> {
    const gone = this.#gone;
    this.#gone = new Set();
    return gone;
  }

  /**
   * The blocks the page put in each slot. From the page drawer, what it holds now, in order, so rows that are sorted or paged
   * are drawn in their new order (issue 229), and an empty list empties them. Otherwise its own children, as a framework or a
   * server's page gives them: new ones replace the ones kept from before.
   */
  #take(): void {
    const from = this.held ?? [...this.children];
    // Sorted by slot in one pass: a long table holds thousands, and is drawn again on each letter typed.
    const slots: Record<string, HTMLElement[]> = { headers: [], cells: [], groups: [], foot: [] };
    for (const child of from) if (child instanceof HTMLElement) slots[child.getAttribute('data-ir-slot') ?? '']?.push(child);
    const given = (slot: string): HTMLElement[][] => inCells(slots[slot] ?? []);
    const heads = given('headers');
    const cells = given('cells');
    const groups = given('groups');
    const foot = given('foot');
    // What the drawer holds is the whole truth, even when it is empty, so rows set to none leave no old row on screen.
    // Its own children are kept only until new ones come, as a server's page or a framework hands them over.
    if (this.held !== undefined || heads.length > 0) this.#heads = heads;
    if (this.held !== undefined || cells.length > 0) this.#cells = cells;
    if (this.held !== undefined || groups.length > 0) this.#groups = groups;
    if (this.held !== undefined || foot.length > 0) this.#foot = foot;
  }

  /** The columns a setting lists, counted from 1: those that hold numbers, or whose words are cut. */
  #listed(setting: 'numeric' | 'cut' | 'stretch' | 'rowheadercolumns'): ReadonlySet<number> {
    const listed = (this.getAttribute(setting) ?? '').split(/[\s,]+/).map(Number);
    return new Set(listed.filter(column => Number.isInteger(column) && column > 0));
  }

  /** Says on a head which way its column is sorted, and takes back what the table itself said before. */
  #sorted(cell: Element, column: number): void {
    const direction = this.getAttribute('direction');
    if (Number(this.getAttribute('sortcolumn')) === column && (direction === 'ascending' || direction === 'descending')) {
      write(cell, 'aria-sort', direction);
      this.#marked.add(cell);
    } else if (this.#marked.delete(cell)) cell.removeAttribute('aria-sort');
  }

  #needed: (() => void) | undefined;

  /** The box that scrolls is a Tab stop, unless what it holds is a grid, whose cells the arrows reach one by one. */
  #stop(box: HTMLElement, table: HTMLElement): void {
    // With `tabstop: needed`, only while it overflows and nothing in it takes focus.
    if (this.getAttribute('tabstop') === 'needed') {
      this.#needed ??= stopWhenNeeded(box, () => table.getAttribute('role') === 'grid');
      return;
    }
    this.#needed?.();
    this.#needed = undefined;
    if (table.getAttribute('role') === 'grid' || table.getAttribute('role') === 'treegrid') box.removeAttribute('tabindex');
    else if (box.getAttribute('tabindex') !== '0') box.tabIndex = 0;
  }

  /**
   * Takes over the table a server drew in this element (issue 184), with its rows and the blocks in them, as it first wakes. The
   * blocks are in their cells already, so none of them is a child of this element, and the page drawer's first word on what the
   * slots hold draws nothing again (`takeHeld`). Read from anywhere else, the table would find no heads (issue 434).
   */
  #adopt(): void {
    // The page drawer numbers what it makes, so its table is known by its place, and what the box says is written again below.
    const box = this.querySelector<HTMLDivElement>(this.hasAttribute('data-ir-made') ? ':scope > div' : ':scope > div[role="region"]');
    const table = box?.querySelector<HTMLTableElement>(':scope > table');
    if (box === null || table === undefined || table === null) return;
    this.#box = box;
    this.#table = table;
    this.#title = table.caption ?? undefined;
    // Only an id a table gives itself: another would tie this table to something else on the page.
    this.#own = /^(.*ir-table-\d+)-caption$/.exec(table.caption?.id ?? '')?.[1] ?? nextId('ir-table');
    write(box, 'role', 'region');
    write(box, 'aria-labelledby', `${this.#own}-caption`);
    for (const row of table.tHead?.children ?? []) row.removeAttribute('class');
    // What ties a cell to its heads, or describes it, is written again by the draw that follows, so none is taken on trust.
    for (const cell of table.querySelectorAll(':scope > * > tr > *')) {
      cell.removeAttribute('headers');
      cell.removeAttribute('aria-description');
      cell.removeAttribute('aria-sort');
      if (cell.parentElement?.parentElement === table.tHead) cell.removeAttribute('id');
    }
    // The rows of the head and the foot take no class of their own, and a column's head runs over its own column alone.
    for (const cell of table.tHead?.lastElementChild?.children ?? []) cell.removeAttribute('colspan');
    for (const row of table.tFoot?.children ?? []) row.removeAttribute('class');
    // Which way a column is sorted is this table's to take off, though a server wrote it.
    for (const cell of table.tHead?.querySelectorAll('[aria-sort]') ?? []) this.#marked.add(cell);
    this.#header = table.tHead ?? undefined;
    this.#body = table.tBodies[0];
    this.#footer = table.tFoot ?? undefined;
    this.#group = table.querySelector<HTMLTableColElement>(':scope > colgroup') ?? undefined;
    const all = [...(this.#body?.children ?? [])] as HTMLTableRowElement[];
    const rows = all.filter(row => !row.hasAttribute('data-ir-detail') && !row.hasAttribute('data-ir-gap'));
    for (const row of rows) {
      const under = row.nextElementSibling as HTMLTableRowElement | null;
      if (under?.hasAttribute('data-ir-detail') === true) this.#details.set(row, under);
    }
    // A server's row headers may hold ids counted from 1, so new ones are counted on from the rows it drew.
    this.#named = rows.length;
    this.#rows = new Map(rows.flatMap(row => (row.firstElementChild?.firstElementChild ? [[row.firstElementChild.firstElementChild, row] as const] : [])));
    this.#order = rows;
    // Each cell holds its own blocks, floats and all. The empty cells that fill out a short row hold none.
    const inside = (cells: Iterable<Element>): HTMLElement[][] => [...cells].map(cell => [...cell.children].filter((one): one is HTMLElement => one instanceof HTMLElement)).filter(blocks => blocks.length > 0);
    // By their children: a server's document has no list of rows or of cells.
    const top = this.#header?.children ?? [];
    this.#heads = inside(top[top.length - 1]?.children ?? []);
    this.#groups = inside([...top].slice(0, -1).flatMap(row => [...row.children]));
    this.#listedHeads = top.length > 2;
    this.#cells = inside(all.flatMap(row => [...row.children]));
    this.#foot = inside([...(this.#footer?.children ?? [])].flatMap(row => [...row.children]));
    // The list of spans reaches the table after it wakes, so until then they are read from what was drawn, and no cell moves.
    if (this.spans === undefined) this.#spans = drawnSpans(rows, top[top.length - 1]?.children.length ?? 0);
    if (typeof MutationObserver !== 'undefined') new MutationObserver(() => this.#stop(box, table)).observe(table, { attributes: true, attributeFilter: ['role'] });
  }

  /** What shows the full words of a cut cell, made at the first use of `cut`. */
  #words: CutWords | undefined;

  disconnectedCallback(): void {
    this.#words?.show(undefined);
  }

  protected override update(): void {
    if (this.hasAttribute('cut')) this.#words ??= new CutWords(this);
    this.paint('ir:block ir:min-w-0');
    // Groups of columns may come from the columns' keys, which are a list, so a server's rows of them wait for the list.
    if (this.#box === undefined && !this.groupkeys && this.querySelector(':scope > div > table > thead > tr + tr') !== null && this.leftToDrawer()) return;
    if (this.#box === undefined) this.#adopt();
    this.#take();
    const caption = this.getAttribute('caption') ?? '';
    // A table with no column heads says how many columns it has.
    const headless = this.#heads.length > 0 ? 0 : Math.max(0, Math.trunc(this.count('headless') ?? 0));
    const columns = this.#heads.length || headless;
    if (caption === '' || columns === 0) {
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
    const stuck = this.flag('stickyheads') && !grid;
    this.#dress(box, grid, stuck);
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
    // Heads that stay take their own rules with them only when the cells' edges are apart.
    const stays = Math.min(this.#asked(), this.#held);
    const apart = `ir:border-separate ir:border-spacing-0 ${stays > 0 ? CLEAR_SIDE : ''}`;
    const edges = stuck ? (this.#wide ? apart : `${apart} ${CLEAR}`) : this.#asked() > 0 ? apart : 'ir:border-collapse';
    // Written only when it says something new: a class set again, even to the same words, has the browser style the whole table anew.
    const unseen = this.flag('headunseen') && !grid;
    write(table, 'class', `ir:w-full ${edges} ${this.looks(['minwidth'])} ${grid ? `ir:table-fixed ${GRID_HEAD_RULE}` : ''} ${this.flag('edge') && !grid ? EDGE : ''}`.replace(/\s+/g, ' ').trim());
    this.#stick(box, table, stuck);
    const title = (this.#title ??= document.createElement('caption'));
    write(title, 'id', `${this.#own}-caption`);
    const below = this.choice('captionplace', ['above', 'below'] as const, 'above') === 'below';
    write(title, 'class', this.flag('captionunseen') ? 'ir:sr-only' : below ? 'ir:caption-bottom ir:pt-ir-4 ir:text-center ir:font-ir-body ir:text-ir-size-body ir:text-ir-muted' : 'ir:pb-ir-2 ir:text-start ir:font-ir-body ir:text-ir-size-small ir:text-ir-muted');
    if (title.textContent !== caption) title.textContent = caption;

    // The room in each cell is the brand's third and second spaces, unless the use gives its own.
    const room = grid ? '' : this.#room();
    // One column of the colgroup for each step listed. A grid in fixed columns has one more with no width, which takes what is left.
    const widths = (this.getAttribute('widths') ?? '').split(/\s+/).filter(step => /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(step));
    // Columns that share the width take it by their parts: share-3 beside share is three times as wide.
    const shareOf = (step: string): number => Number(/^share(?:-([2-6]))?$/.exec(step)?.[1] ?? (step === 'share' ? 1 : 0));
    const shared = widths.reduce((sum, step) => sum + shareOf(step), 0);
    const fixed = `${grid} ${widths.join(' ')}`;
    if (this.#group === undefined || this.#fixed !== fixed) {
      const group = document.createElement('colgroup');
      for (const step of widths) {
        const column = document.createElement('col');
        // As an attribute, which a server's drawing carries: the property alone left the column wide until it woke.
        // A column that fits is asked to be 1px and is never narrower than what is in it. A grid's fixed columns cannot do that.
        if (shareOf(step) > 0) column.setAttribute('width', `${Math.round((shareOf(step) / shared) * 10_000) / 100}%`);
        else if (step === 'fit' && !grid) column.setAttribute('width', '1');
        else if (step !== 'fit' && step !== 'rest') column.className = `ir-colwidth-${step}`;
        group.append(column);
      }
      if (grid && widths.length > 0) group.append(document.createElement('col'));
      // The one a server drew is kept while it says the same, so its table is not taken apart to put in another.
      if (this.#group?.isEqualNode(group) !== true) this.#group = group;
      this.#fixed = fixed;
    }
    const lead = this.scaleStep('firstweight', '') === '' ? '' : `ir-weight-${this.scaleStep('firstweight', '')}`;
    const numbers = this.#listed('numeric');
    const cut = this.#listed('cut');
    const keep = this.flag('nowrap') ? 'ir:whitespace-nowrap' : '';

    const header = (this.#header ??= document.createElement('thead'));
    // The groups of columns have rows of their own over the column heads, which are always the last row.
    const over = this.#groupsOver();
    const top = header.lastElementChild ?? header.appendChild(document.createElement('tr'));
    while (header.children.length - 1 > over.length) header.firstElementChild?.remove();
    while (header.children.length - 1 < over.length) header.insertBefore(document.createElement('tr'), header.firstElementChild);
    // With no room of the use's own, a head takes the brand's, so it may be tighter than the cells under it.
    const headRoom = room.replace(CELL_BLOCK, 'ir:py-(--table-head-padding-block)');
    const chosen = this.choice('headlook', ['plain', 'muted'] as const, 'plain') === 'muted' ? MUTED_HEAD : HEAD;
    const headLook = this.getAttribute('headrule') === 'none' && !grid ? chosen.replace('ir:border-b-(length:--table-head-line-width)', 'ir:border-b-0') : chosen;
    // A mark is placed from its head, which a head that stays in view already is.
    const marks = this.flag('headmarks') && !grid ? `${HEAD_MARK} ${stuck ? '' : 'ir:relative'}` : '';
    this.#heads.forEach((head, index) => {
      let cell = top.children[index];
      if (cell === undefined) cell = top.appendChild(document.createElement('th'));
      write(cell, 'scope', 'col');
      const up = stuck ? STUCK_HEAD : '';
      const still = index < stays ? `${STAYS[index]} ${STAYS_HEAD}` : '';
      write(cell, 'class', unseen ? UNSEEN_HEAD : `${headLook} ${still === '' ? up : up.replace(' ir:ir-layer-sticky', '')} ${still} ${keep} ${grid ? GRID_HEAD_FILL : HEAD_FILL} ${grid ? GRID_HEAD : `ir:align-(--table-head-align) ir:h-(--table-head-height) ${headRoom}`} ${this.flag('headfit') ? 'ir:ir-head-fit' : ''} ${marks} ${numbers.has(index + 1) ? NUMBER : START}`);
      this.#sorted(cell, index + 1);
      hold(cell, head);
    });
    while (top.children.length > columns) top.lastElementChild?.remove();
    let group = 0;
    over.forEach((entries, line) => {
      const above = header.children[line] as HTMLElement;
      entries.forEach((entry, index) => {
        // "-" is one column with no group, left empty over its head.
        const wide = Number(entry);
        const tag = wide >= 1 ? 'th' : 'td';
        let cell = above.children[index];
        if (cell === undefined) cell = above.appendChild(document.createElement(tag));
        else if (cell.localName !== tag) {
          const made = document.createElement(tag);
          cell.replaceWith(made);
          cell = made;
        }
        if (tag === 'th') write(cell, 'scope', 'colgroup');
        write(cell, 'colspan', String(wide >= 1 ? wide : 1));
        write(cell, 'class', unseen ? UNSEEN_HEAD : tag === 'th' ? `${headLook} ${grid ? '' : `ir:align-(--table-head-align) ${headRoom}`} ${GROUP}` : '');
        hold(cell, tag === 'th' ? this.#groups[group++] : []);
      });
      while (above.children.length > entries.length) above.lastElementChild?.remove();
    });

    // Each row is kept by its first block, so rows that stay keep their <tr> and <td>, however rows before them change (0074).
    // The column that heads each row, from 0, or none.
    const named = Number(this.getAttribute('rowheadercolumn'));
    const heading = Number.isInteger(named) && named > 0 ? named - 1 : this.flag('rowheader') ? 0 : -1;
    const listedHeads = this.#listed('rowheadercolumns');
    const headings: ReadonlySet<number> = new Set(listedHeads.size > 0 ? [...listedHeads].map(column => column - 1) : [heading]);
    // The classes of each column are worked out once, not once for each cell of a long table (issue 362).
    const lines = grid ? 'rows' : this.choice('lines', LINES, 'rows');
    const ruled = lines === 'rows' || lines === 'both' ? CELL : CELL.replace('ir:border-b-(length:--rule-width)', '');
    const between = lines === 'columns' || lines === 'both' ? BETWEEN : '';
    const stretched = this.#listed('stretch');
    const column = (index: number, end: string): string =>
      `${stretched.has(index + 1) ? STRETCH : ''} ${ruled} ${between} ${cut.has(index + 1) ? CUT : keep} ${grid ? GRID_CELL : `ir:align-(--table-body-align) ${room}`} ${numbers.has(index + 1) ? NUMBER : START} ${headings.has(index) ? 'ir:font-(weight:--table-row-head-weight)' : index === 0 ? lead : ''} ${index < stays ? `${STAYS[index]} ${STAYS_CELL}` : ''} ${end}`.replace(/\s+/g, ' ').trim();
    const plain = Array.from({ length: columns }, (_, index) => column(index, ''));
    const last = lines === 'rows' || lines === 'both' ? Array.from({ length: columns }, (_, index) => column(index, LAST)) : plain;
    const body = (this.#body ??= document.createElement('tbody'));
    const rows = new Map<Node, HTMLTableRowElement>();
    const order: HTMLTableRowElement[] = [];
    const drawn: HTMLTableRowElement[] = [];
    const spans = this.#spanned();
    const detailed = this.flag('detail');
    // A long table is drawn again on each letter typed, so one whose cells all stand alone asks nothing of each.
    const runs = spans.size > 0;
    const ran = this.#ran;
    this.#ran = runs;
    /** How many more rows each column is covered for by a cell from above. */
    const covered = new Array<number>(columns).fill(0);
    for (let next = 0, line = 1; next < this.#cells.length; line += 1) {
      const first = this.#cells[next]?.[0] as HTMLElement;
      const row = this.#rows.get(first) ?? document.createElement('tr');
      rows.set(first, row);
      order.push(row);
      drawn.push(row);
      // A new row is drawn plain, and tinted with the rest.
      if (!row.hasAttribute('class')) row.setAttribute('class', grid ? GRID_RULE : '');
      const placed: { readonly at: number; readonly across: number; readonly down: number; readonly held: HTMLElement[] | undefined }[] = [];
      for (let at = 0; at < columns; ) {
        if ((covered[at] as number) > 0) {
          at += 1;
          continue;
        }
        const span = runs ? spans.get(`${line},${at + 1}`) : undefined;
        let across = 1;
        while (across < (span?.across ?? 1) && at + across < columns && covered[at + across] === 0) across += 1;
        const down = span?.down ?? 1;
        if (runs) covered.fill(down, at, at + across);
        placed.push({ at, across, down, held: this.#cells[next] });
        next += 1;
        at += across;
      }
      if (runs) for (let at = 0; at < columns; at += 1) if ((covered[at] as number) > 0) covered[at] = (covered[at] as number) - 1;
      const under = detailed ? this.#cells[next] : undefined;
      if (detailed) next += 1;
      const looks = !grid && next >= this.#cells.length ? last : plain;
      placed.forEach(({ at, across, down, held }, index) => {
        const cell = cellAt(row, index, headings.has(at));
        if (runs || ran) {
          span(cell, 'colspan', across);
          span(cell, 'rowspan', down);
        }
        write(cell, 'class', looks[at] as string);
        hold(cell, held);
      });
      while (row.children.length > placed.length) row.lastElementChild?.remove();
      if (under !== undefined) {
        let detail = this.#details.get(row);
        if (detail === undefined) this.#details.set(row, (detail = document.createElement('tr')));
        write(detail, 'data-ir-detail', '');
        write(detail, 'class', DETAIL);
        const cell = detail.firstElementChild ?? detail.appendChild(document.createElement('td'));
        span(cell, 'colspan', columns);
        write(cell, 'class', `${ruled} ${grid ? GRID_CELL : room} ${START}`.replace(/\s+/g, ' ').trim());
        hold(cell, under);
        drawn.push(detail);
      }
    }
    this.#footing(columns, headings, [...this.#listed('numeric')], room);
    this.#rows = rows;
    this.#order = order;
    this.#tree();
    const tinted = this.rowtones !== undefined || this.flag('rowhover') || this.flag('tintticked');
    if (tinted || order.some(row => row.className !== (grid ? GRID_RULE : ''))) this.#tintSoon();
    // Rows that went are taken out first, so the rows that stay are already in order and are not moved.
    const wanted = new Set<Node>(drawn);
    for (const row of [...body.children]) {
      if (wanted.has(row)) continue;
      row.remove();
      this.#gone.add(row);
    }
    // Where the browser can move a node without taking it off the page, a row moved by a sort keeps its blocks as they are, and focus.
    const moveBefore = (body as { moveBefore?: (node: Node, before: Node | null) => void }).moveBefore;
    arrange(body, drawn, moveBefore === undefined ? undefined : (node, before) => moveBefore.call(body, node, before));
    // Once the rows are in the body: each cell lists the heads over it.
    this.#headers(columns, over, Math.min(...headings));

    const parts = [title, ...(widths.length > 0 ? [this.#group] : []), ...(headless > 0 ? [] : [header]), body, ...(this.#foot.length > 0 ? [this.#footer as HTMLTableSectionElement] : [])];
    if (parts.length !== table.children.length || parts.some((part, index) => table.children[index] !== part)) table.replaceChildren(...parts);
    if (table.parentElement !== box) box.replaceChildren(table);
  }

  /** The foot: its cells fill it row by row, each as wide as `footspans` says for its place among them. */
  #footing(columns: number, headings: ReadonlySet<number>, numbers: readonly number[], room: string): void {
    if (this.#foot.length === 0) {
      this.#footer?.remove();
      return;
    }
    const footer = (this.#footer ??= document.createElement('tfoot'));
    const wide = (this.getAttribute('footspans') ?? '').split(/\s+/).map(Number);
    let next = 0;
    let line = 0;
    for (; next < this.#foot.length; line += 1) {
      // By its children: a server's document has no list of rows.
      const row = (footer.children[line] as HTMLTableRowElement | undefined) ?? footer.appendChild(document.createElement('tr'));
      let index = 0;
      for (let at = 0; at < columns; index += 1) {
        const across = Math.min(columns - at, Math.max(1, Math.trunc(wide[next] || 1)));
        const cell = cellAt(row, index, headings.has(at));
        span(cell, 'colspan', across);
        write(cell, 'class', `${FOOT} ir:border-solid ir:border-ir-line ir:font-ir-body ir:leading-(--table-leading) ir:text-ir-ink ${room} ${numbers.includes(at + 1) ? NUMBER : START}`.replace(/\s+/g, ' ').trim());
        hold(cell, this.#foot[next]);
        next += 1;
        at += across;
      }
      while (row.children.length > index) row.lastElementChild?.remove();
    }
    while (footer.children.length > line) footer.lastElementChild?.remove();
  }
}

/** The cells of a drawn body that run across or down, as `spans` lists them. Nothing when none does. */
function drawnSpans(rows: readonly HTMLTableRowElement[], columns: number): readonly object[] | undefined {
  const found: object[] = [];
  const covered = new Array<number>(columns).fill(0);
  rows.forEach((row, line) => {
    let at = 0;
    for (const cell of row.children) {
      while ((covered[at] ?? 0) > 0) at += 1;
      const across = Number(cell.getAttribute('colspan') ?? 1);
      const down = Number(cell.getAttribute('rowspan') ?? 1);
      if (across > 1 || down > 1) found.push({ row: line + 1, column: at + 1, across, down });
      covered.fill(down, at, at + across);
      at += across;
    }
    for (let column = 0; column < columns; column += 1) if ((covered[column] as number) > 0) covered[column] = (covered[column] as number) - 1;
  });
  return found.length > 0 ? found : undefined;
}

/** The cell at a place in a row, a `th` for the row where it heads it, made once and kept. */
/** Whether two lists of levels hold the same rows by their keys, each as deep and as open, whatever their order. */
function sameRows(one: unknown, other: unknown): boolean {
  if (!Array.isArray(one) || !Array.isArray(other) || one.length !== other.length) return false;
  const said = (item: unknown): string => {
    const { key, level, open } = (typeof item === 'object' && item !== null ? item : {}) as { key?: unknown; level?: unknown; open?: unknown };
    return key === undefined ? '' : JSON.stringify([key, level, open]);
  };
  const held = new Set((one as readonly unknown[]).map(said));
  return !held.has('') && (other as readonly unknown[]).every(item => held.has(said(item)));
}

function cellAt(row: HTMLTableRowElement, index: number, header: boolean): Element {
  const tag = header ? 'th' : 'td';
  let cell = row.children[index];
  if (cell === undefined) cell = row.appendChild(document.createElement(tag));
  else if (cell.localName !== tag) {
    const made = document.createElement(tag);
    cell.replaceWith(made);
    cell = made;
  }
  if (header) write(cell, 'scope', 'row');
  return cell;
}

/** Says how far a cell runs, and nothing for a cell of one. */
function span(cell: Element, name: 'colspan' | 'rowspan', wide: number): void {
  if (wide > 1) write(cell, name, String(wide));
  else cell.removeAttribute(name);
}

/** Says which heads name a cell, or nothing when none are listed. */
function listed(cell: Element, ids: readonly string[]): void {
  if (ids.length > 0) write(cell, 'headers', ids.join(' '));
  else cell.removeAttribute('headers');
}

/** Sets an attribute only when it says something new. */
function write(element: Element, name: string, value: string): void {
  if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}

/**
 * The blocks of a slot, one group for each cell. A window over the page, or a panel placed beside a button, is never a cell of
 * its own: it stays with the block before it, so a composition of a button and its panel is one cell, not two (issue 375).
 */
function inCells(blocks: readonly HTMLElement[]): HTMLElement[][] {
  const cells: HTMLElement[][] = [];
  let ahead: HTMLElement[] = [];
  for (const block of blocks) {
    const floats = block.localName === 'ir-overlay' || Reflect.get(block, AFLOAT) === true;
    const before = cells[cells.length - 1];
    if (!floats) {
      cells.push([...ahead, block]);
      ahead = [];
    } else if (before !== undefined) before.push(block);
    else ahead.push(block);
  }
  // With no other block there is nothing to stay with, and a window must not be lost.
  if (ahead.length > 0) cells.push(ahead);
  return cells;
}

/** Puts blocks in their cell, only when they are not what is already there. */
function hold(cell: Element, held: readonly HTMLElement[] = []): void {
  if (cell.childNodes.length !== held.length || held.some((block, index) => cell.childNodes[index] !== block)) cell.replaceChildren(...held);
}

reflect(IrTable);
