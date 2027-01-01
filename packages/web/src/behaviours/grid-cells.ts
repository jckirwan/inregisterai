import { text, type Behaviour } from './behaviour.ts';

/** What a person can operate inside a cell. The first one found takes focus in the cell's place. */
const CONTROL = 'button, input, select, textarea, a[href], [tabindex]:not(td):not(th)';

/** A window over a cell, such as a menu or a dialog opened from it. */
const WINDOW = '[popover], dialog, [role="menu"], [role="listbox"], [role="dialog"]';

/** Whether something is in a window its cell holds: its keys are the window's, and it takes no focus in the cell's place. */
const inWindow = (one: Element, cell: Element): boolean => {
  const window = one.closest(WINDOW);
  return window !== null && window !== cell && cell.contains(window);
};

/** What a person can operate in a cell itself, not counting what is in a window it holds. */
const controlsIn = (cell: Element): HTMLElement[] => [...cell.querySelectorAll<HTMLElement>(CONTROL)].filter(one => !inWindow(one, cell));

/** Where a cell stands: the columns it covers, from 0, and the last row it reaches. */
interface Stand { readonly from: number; readonly to: number; readonly row: number; readonly last: number }

const spanOf = (cell: HTMLTableCellElement, name: 'colspan' | 'rowspan'): number => Math.max(1, Number.parseInt(cell.getAttribute(name) ?? '1', 10) || 1);

/** Where each cell stands, or nothing for a table in which no cell covers more than its own place: there a cell's number is its column. */
function standsOf(rows: readonly (readonly HTMLTableCellElement[])[]): ReadonlyMap<HTMLTableCellElement, Stand> | undefined {
  if (!rows.some(row => row.some(cell => cell.hasAttribute('colspan') || cell.hasAttribute('rowspan')))) return undefined;
  const stands = new Map<HTMLTableCellElement, Stand>();
  /** For each column, the last row a cell from above still covers. */
  const covered: number[] = [];
  rows.forEach((row, at) => {
    // A cell reaches no further than the part of the table it is in.
    const section = row[0]?.parentElement?.parentElement;
    let end = at;
    while (rows[end + 1] !== undefined && rows[end + 1]?.[0]?.parentElement?.parentElement === section) end += 1;
    let column = 0;
    for (const cell of row) {
      while ((covered[column] ?? -1) >= at) column += 1;
      const to = column + spanOf(cell, 'colspan') - 1;
      const last = Math.min(end, at + spanOf(cell, 'rowspan') - 1);
      stands.set(cell, { from: column, to, row: at, last });
      for (let each = column; each <= to; each += 1) covered[each] = last;
      column = to + 1;
    }
  });
  return stands;
}

/**
 * `grid-cells`: a table is a grid a person moves round cell by cell (#229). The table says it is a grid, each cell says what
 * it is, and the grid is one stop for the Tab key: one cell, or the control in it, holds the stop. The arrow keys move to the
 * cell beside it, Home and End to the ends of the row, and Control with Home or End to the first and last cell of the grid.
 * Left and Right turn round in a language read right to left. Each move raises `move` with the row and column, from 1.
 * Where a cell covers several columns or rows, Up and Down keep to the column they set out in, and every cell is reached
 * from each of the places beside it.
 *
 * A cell that holds a control, such as a header's sort button or a row's box to tick, hands its stop to that control, so a
 * press of Enter or Space works it. The header of the column the rows are sorted by says which way, in `aria-sort`; with
 * `sortable` every other header says none.
 *
 * A second control in a column head that opens something or waits for the pointer, such as a column menu, is no Tab stop:
 * Control with Enter on the head presses it.
 *
 * The table draws its rows again when its content changes, so the behaviour watches it and puts its ARIA back each time.
 */
export const behaviour: Behaviour = {
  name: 'grid-cells',
  attach(context) {
    let sortcolumn = 0;
    let direction = 'none';
    let sortable = false;
    /** Whether a whole row takes the stop, in the body: column -1 is the row itself. */
    let byRow = false;
    let typing = false;
    let typed = '';
    let typedAt = 0;
    /** The row and column, from 0, that hold the stop. */
    let at = { row: 0, column: 0 };
    /** The column Up and Down keep to, while they pass through cells that cover several. */
    let lane: number | undefined;
    let applying = false;
    /** Whether a person has moved the stop, after which a starting cell no longer counts. */
    let used = false;

    // A row a tree has closed away is no part of the grid until it opens.
    const grid = (): readonly (readonly HTMLTableCellElement[])[] => context.cells().filter(row => row.length > 0 && row[0]?.parentElement?.hidden !== true);
    const lineOf = (row: readonly HTMLTableCellElement[] | undefined): HTMLElement | null => (row?.[0]?.parentElement as HTMLElement | null | undefined) ?? null;
    const inBody = (row: readonly HTMLTableCellElement[] | undefined): boolean => lineOf(row)?.parentElement?.localName === 'tbody';
    /**
     * The other controls of a column head that open something or wait for the pointer, such as a column menu: no Tab stop of
     * their own, and Control with Enter on the head presses the first of them.
     */
    const extras = (cell: HTMLTableCellElement): HTMLElement[] =>
      cell.localName !== 'th' || cell.getAttribute('scope') === 'row' ? [] : controlsIn(cell).slice(1).filter(one => one.closest('[aria-haspopup], [popovertarget], [data-ir-reveal]') !== null);
    /** What takes focus in a cell: the control in it, or the cell itself. */
    const target = (cell: HTMLTableCellElement): HTMLElement => {
      const first = cell.querySelector<HTMLElement>(CONTROL);
      return first === null || !inWindow(first, cell) ? (first ?? cell) : (controlsIn(cell)[0] ?? cell);
    };

    const apply = (): void => {
      if (applying) return;
      applying = true;
      try {
        const table = context.control();
        const rows = grid();
        // Rows with a depth make it a tree grid: each says how deep it is, and whether it is open.
        const tree = rows.some(row => lineOf(row)?.hasAttribute('data-ir-level') === true);
        const kind = tree ? 'treegrid' : 'grid';
        if (table.getAttribute('role') !== kind) table.setAttribute('role', kind);
        if (rows.length === 0) return;
        const held = Math.min(at.row, rows.length - 1);
        const least = byRow && inBody(rows[held]) ? -1 : 0;
        at = { row: held, column: Math.max(least, Math.min(at.column, (rows[held]?.length ?? 1) - 1)) };
        rows.forEach((row, index) => {
          const line = lineOf(row);
          if (line === null) return;
          const depth = line.getAttribute('data-ir-level');
          const open = line.querySelector('[aria-expanded]')?.getAttribute('aria-expanded');
          for (const [name, value] of [['aria-level', tree ? depth : null], ['aria-expanded', tree ? (open ?? null) : null]] as const) {
            if (value === null || value === undefined) line.removeAttribute(name);
            else if (line.getAttribute(name) !== value) line.setAttribute(name, value);
          }
          if (!byRow || !inBody(row)) line.removeAttribute('tabindex');
          else {
            const value = index === at.row && at.column === -1 ? '0' : '-1';
            if (line.getAttribute('tabindex') !== value) line.setAttribute('tabindex', value);
          }
        });
        const stands = standsOf(rows);
        rows.forEach((row, rowIndex) => {
          row.forEach((cell, columnIndex) => {
            const header = cell.localName === 'th';
            const role = header ? (cell.getAttribute('scope') === 'row' ? 'rowheader' : 'columnheader') : 'gridcell';
            if (cell.getAttribute('role') !== role) cell.setAttribute('role', role);
            if (header && cell.getAttribute('scope') !== 'row') {
              // A heading over several columns is the heading of none of them, so the rows are not sorted by it.
              const stand = stands?.get(cell);
              const column = stand === undefined ? columnIndex : stand.from === stand.to ? stand.from : -1;
              const sorted = column + 1 === sortcolumn && (direction === 'ascending' || direction === 'descending');
              // Only a header with a button to press can be sorted: a header that holds a box to tick every row is not.
              const sorts = target(cell).localName === 'button';
              const says = sorted ? direction : sortable && sorts ? 'none' : undefined;
              if (says === undefined) cell.removeAttribute('aria-sort');
              else if (cell.getAttribute('aria-sort') !== says) cell.setAttribute('aria-sort', says);
            }
            const holds = rowIndex === at.row && columnIndex === at.column;
            const focusable = target(cell);
            // The stop is on the control in the cell when there is one, so the cell itself is passed over.
            if (focusable !== cell) cell.removeAttribute('tabindex');
            const more = extras(cell);
            for (const one of more) if (one.getAttribute('tabindex') !== '-1') one.setAttribute('tabindex', '-1');
            if (more.length > 0) focusable.setAttribute('aria-keyshortcuts', 'Control+Enter');
            const value = holds ? 0 : -1;
            if (focusable.tabIndex !== value || !focusable.hasAttribute('tabindex')) focusable.tabIndex = value;
          });
        });
      } finally {
        applying = false;
      }
    };

    /** Moves the stop and focus to a cell, by its number in its row, and says the column it stands in. */
    const go = (row: number, index: number, column: number): void => {
      const cell = grid()[row]?.[index];
      if (cell === undefined) return;
      used = true;
      at = { row, column: index };
      lane = undefined;
      apply();
      target(cell).focus();
      context.raise('move', { row: row + 1, column: column + 1 });
    };

    /** Moves the stop to a row itself. */
    const goRow = (row: number): void => {
      at = { row, column: -1 };
      lane = undefined;
      apply();
      lineOf(grid()[row])?.focus();
      context.raise('move', { row: row + 1, column: 0 });
    };

    /** Typing goes to the next row whose name starts with what was typed: its row header, or its first cell with words. */
    const find = (event: KeyboardEvent, rows: ReturnType<typeof grid>, from: number): boolean => {
      if (!typing || event.key.length !== 1 || event.key === ' ' || event.ctrlKey) return false;
      const now = Date.now();
      typed = now - typedAt > 500 ? event.key : typed + event.key;
      typedAt = now;
      const wanted = typed.toLowerCase();
      const start = from + (typed.length === 1 ? 1 : 0);
      for (let step = 0; step < rows.length; step += 1) {
        const next = (start + step) % rows.length;
        const row = rows[next]!;
        const name = row.find(cell => cell.getAttribute('scope') === 'row') ?? row.find(cell => (cell.textContent ?? '').trim() !== '');
        if (!inBody(row) || !(name?.textContent ?? '').trim().toLowerCase().startsWith(wanted)) continue;
        event.preventDefault();
        if (byRow && at.column === -1) goRow(next);
        else go(next, Math.max(0, at.column), Math.max(0, at.column));
        return true;
      }
      return false;
    };

    /** The keys of a row that holds the stop itself. */
    const onRow = (event: KeyboardEvent, rows: ReturnType<typeof grid>, from: number): void => {
      const line = lineOf(rows[from])!;
      const forward = event.key === (context.rightToLeft() ? 'ArrowLeft' : 'ArrowRight');
      const back = event.key === (context.rightToLeft() ? 'ArrowRight' : 'ArrowLeft');
      const open = line.getAttribute('aria-expanded');
      const button = line.querySelector<HTMLElement>('[aria-expanded]');
      if ((forward && open === 'false') || (back && open === 'true')) {
        event.preventDefault();
        button?.click();
        apply();
        line.focus();
      } else if (forward) {
        event.preventDefault();
        go(from, 0, 0);
      } else if (back) {
        event.preventDefault();
        const depth = Number(line.getAttribute('data-ir-level') ?? 1);
        for (let up = from - 1; depth > 1 && up >= 0; up -= 1) if (Number(lineOf(rows[up])?.getAttribute('data-ir-level') ?? 1) < depth) return goRow(up);
      } else if (event.key === ' ') {
        event.preventDefault();
        line.querySelector<HTMLInputElement>('input[type="checkbox"], input[type="radio"]')?.click();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        (line.querySelector<HTMLElement>('a[href]') ?? line.querySelector<HTMLElement>('button'))?.click();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        const to = event.key === 'Home' ? 0 : event.key === 'End' ? rows.length - 1 : Math.min(rows.length - 1, Math.max(0, from + (event.key === 'ArrowDown' ? 1 : -1)));
        if (inBody(rows[to])) goRow(to);
        else if (event.key === 'ArrowUp') go(to, 0, 0);
        else goRow(rows.findIndex(inBody));
      } else find(event, rows, from);
    };

    const onKey = (event: KeyboardEvent): void => {
      // A key something inside has already taken, such as the arrows of a column's resize handle, is not the grid's too.
      if (event.altKey || event.metaKey || event.defaultPrevented) return;
      const rows = grid();
      if (byRow) {
        const own = rows.findIndex(row => lineOf(row) === event.target);
        if (own >= 0) return onRow(event, rows, own);
      }
      const from = rows.findIndex(row => row.some(cell => cell.contains(event.target as Node)));
      if (from < 0) return;
      const column = rows[from]?.findIndex(cell => cell.contains(event.target as Node)) ?? -1;
      const held = rows[from]?.[column];
      // A menu or a dialog open over a cell keeps every key.
      if (held !== undefined && inWindow(event.target as Element, held)) return;
      const more = event.key === 'Enter' && event.ctrlKey && held !== undefined ? extras(held)[0] : undefined;
      if (more !== undefined) {
        event.preventDefault();
        more.click();
        return;
      }
      // A field in a cell keeps its own arrow keys.
      if (event.target instanceof HTMLInputElement && event.target.type !== 'checkbox' && event.target.type !== 'radio') return;
      const backwards = context.rightToLeft();
      const last = rows.length - 1;
      const width = (rows[from]?.length ?? 1) - 1;
      const corner = event.ctrlKey;
      if (find(event, rows, from)) return;
      // From the first cell of a row, the way back is to the row.
      if (byRow && column === 0 && inBody(rows[from]) && event.key === (backwards ? 'ArrowRight' : 'ArrowLeft')) {
        event.preventDefault();
        return goRow(from);
      }
      const stands = standsOf(rows);
      const own = stands?.get(rows[from]?.[column] as HTMLTableCellElement);
      if (stands !== undefined && own !== undefined && !corner && event.key.startsWith('Arrow')) {
        const across = event.key === 'ArrowRight' || event.key === 'ArrowLeft';
        const on = (event.key === 'ArrowRight') !== backwards ? own.to + 1 : own.from - 1;
        const kept = lane !== undefined && lane >= own.from && lane <= own.to ? lane : own.from;
        const [row, place] = across ? [from, on] : [event.key === 'ArrowDown' ? own.last + 1 : own.row - 1, kept];
        event.preventDefault();
        for (const [cell, stand] of stands) if (stand.row <= row && stand.last >= row && stand.from <= place && stand.to >= place) {
          go(stand.row, rows[stand.row]?.indexOf(cell) ?? 0, stand.from);
          lane = across ? undefined : kept;
          return;
        }
        return;
      }
      const moves: Readonly<Record<string, { row: number; column: number } | undefined>> = {
        ArrowRight: corner ? undefined : { row: from, column: column + (backwards ? -1 : 1) },
        ArrowLeft: corner ? undefined : { row: from, column: column + (backwards ? 1 : -1) },
        ArrowDown: corner ? undefined : { row: from + 1, column },
        ArrowUp: corner ? undefined : { row: from - 1, column },
        Home: corner ? { row: 0, column: 0 } : { row: from, column: 0 },
        End: corner ? { row: last, column: (rows[last]?.length ?? 1) - 1 } : { row: from, column: width },
      };
      const wanted = moves[event.key];
      if (wanted === undefined) return;
      event.preventDefault();
      // A grid stops at its edges: it does not wrap.
      const row = Math.min(last, Math.max(0, wanted.row));
      const next = Math.min((rows[row]?.length ?? 1) - 1, Math.max(0, wanted.column));
      const cell = rows[row]?.[next];
      if (cell !== undefined) go(row, next, stands?.get(cell)?.from ?? next);
    };

    /**
     * The arrows on a cell's button that opens something move the grid, as everywhere in a grid, and do not open it: Enter or
     * Space opens it. Taken before the button's own keys see them, and only while what it opens is shut.
     */
    const onOpener = (event: KeyboardEvent): void => {
      const from = event.target;
      if (!event.key.startsWith('Arrow') || !(from instanceof Element) || !from.hasAttribute('aria-haspopup') || from.getAttribute('aria-expanded') === 'true') return;
      onKey(event);
      if (event.defaultPrevented) event.stopPropagation();
    };

    /** A press or focus by pointer moves the stop there too, so Tab comes back to where the person was. */
    const onFocus = (event: FocusEvent): void => {
      const rows = grid();
      const whole = byRow ? rows.findIndex(one => lineOf(one) === event.target) : -1;
      if (whole >= 0) {
        if (whole !== at.row || at.column !== -1) {
          at = { row: whole, column: -1 };
          apply();
        }
        return;
      }
      const row = rows.findIndex(one => one.some(cell => cell.contains(event.target as Node)));
      if (row < 0) return;
      const column = rows[row]?.findIndex(cell => cell.contains(event.target as Node)) ?? 0;
      used = true;
      if (row === at.row && column === at.column) return;
      at = { row, column };
      lane = undefined;
      apply();
    };

    const element = context.element;
    /** Whether focus is in the grid, so focus lost when the table draws its rows again is put back where it was. */
    let inside = false;
    const onLeave = (event: FocusEvent): void => {
      const next = event.relatedTarget;
      if (next instanceof Node && !element.contains(next)) inside = false;
    };
    element.addEventListener('keydown', onOpener, true);
    element.addEventListener('keydown', onKey);
    const onEnter = (event: FocusEvent): void => {
      inside = true;
      onFocus(event);
    };
    element.addEventListener('focusin', onEnter);
    element.addEventListener('focusout', onLeave);
    // The table draws its rows again when what is in it changes, such as a sort: put the roles and the stop back each time.
    // A node the table moved loses focus, so a person who pressed a header's sort button stays on it.
    const watch =
      typeof MutationObserver === 'function'
        ? new MutationObserver(() => {
            apply();
            const active = element.ownerDocument.activeElement;
            if (!inside || (active !== null && active !== element.ownerDocument.body && active.isConnected)) return;
            const cell = grid()[at.row]?.[at.column];
            if (cell !== undefined) target(cell).focus();
            else if (at.column === -1) lineOf(grid()[at.row])?.focus();
          })
        : undefined;
    watch?.observe(element, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'aria-expanded', 'data-ir-level'] });

    return {
      update(reads) {
        sortcolumn = typeof reads['sortcolumn'] === 'number' ? reads['sortcolumn'] : Number(reads['sortcolumn'] ?? 0) || 0;
        direction = text(reads['direction']) || 'none';
        sortable = reads['sortable'] === true;
        byRow = reads['rows'] === true;
        typing = reads['typeahead'] === true;
        const startRow = Number(reads['startrow'] ?? 0) || 0;
        const startColumn = Number(reads['startcolumn'] ?? 0) || 0;
        if (!used && (startRow > 0 || startColumn > 0)) at = { row: Math.max(0, startRow - 1), column: Math.max(0, startColumn - 1) };
        apply();
      },
      detach() {
        element.removeEventListener('keydown', onOpener, true);
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('focusin', onEnter);
        element.removeEventListener('focusout', onLeave);
        watch?.disconnect();
      },
    };
  },
};
