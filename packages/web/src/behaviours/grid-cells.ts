import { text, type Behaviour } from './behaviour.ts';

/** What a person can operate inside a cell. The first one found takes focus in the cell's place. */
const CONTROL = 'button, input, select, textarea, a[href], [tabindex]:not(td):not(th)';

/**
 * `grid-cells`: a table is a grid a person moves round cell by cell (#229). The table says it is a grid, each cell says what
 * it is, and the grid is one stop for the Tab key: one cell, or the control in it, holds the stop. The arrow keys move to the
 * cell beside it, Home and End to the ends of the row, and Control with Home or End to the first and last cell of the grid.
 * Left and Right turn round in a language read right to left. Each move raises `move` with the row and column, from 1.
 *
 * A cell that holds a control, such as a header's sort button or a row's box to tick, hands its stop to that control, so a
 * press of Enter or Space works it. The header of the column the rows are sorted by says which way, in `aria-sort`; with
 * `sortable` every other header says none.
 *
 * The table draws its rows again when its content changes, so the behaviour watches it and puts its ARIA back each time.
 */
export const behaviour: Behaviour = {
  name: 'grid-cells',
  attach(context) {
    let sortcolumn = 0;
    let direction = 'none';
    let sortable = false;
    /** The row and column, from 0, that hold the stop. */
    let at = { row: 0, column: 0 };
    let applying = false;

    const grid = (): readonly (readonly HTMLTableCellElement[])[] => context.cells().filter(row => row.length > 0);
    /** What takes focus in a cell: the control in it, or the cell itself. */
    const target = (cell: HTMLTableCellElement): HTMLElement => cell.querySelector<HTMLElement>(CONTROL) ?? cell;

    const apply = (): void => {
      if (applying) return;
      applying = true;
      try {
        const table = context.control();
        if (table.getAttribute('role') !== 'grid') table.setAttribute('role', 'grid');
        const rows = grid();
        if (rows.length === 0) return;
        at = { row: Math.min(at.row, rows.length - 1), column: Math.min(at.column, (rows[Math.min(at.row, rows.length - 1)]?.length ?? 1) - 1) };
        rows.forEach((row, rowIndex) => {
          row.forEach((cell, columnIndex) => {
            const header = cell.localName === 'th';
            const role = header ? (cell.getAttribute('scope') === 'row' ? 'rowheader' : 'columnheader') : 'gridcell';
            if (cell.getAttribute('role') !== role) cell.setAttribute('role', role);
            if (header && cell.getAttribute('scope') !== 'row') {
              const sorted = columnIndex + 1 === sortcolumn && (direction === 'ascending' || direction === 'descending');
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
            const value = holds ? 0 : -1;
            if (focusable.tabIndex !== value || !focusable.hasAttribute('tabindex')) focusable.tabIndex = value;
          });
        });
      } finally {
        applying = false;
      }
    };

    const onKey = (event: KeyboardEvent): void => {
      if (event.altKey || event.metaKey) return;
      const rows = grid();
      const from = rows.findIndex(row => row.some(cell => cell.contains(event.target as Node)));
      if (from < 0) return;
      const column = rows[from]?.findIndex(cell => cell.contains(event.target as Node)) ?? -1;
      // A field in a cell keeps its own arrow keys.
      if (event.target instanceof HTMLInputElement && event.target.type !== 'checkbox' && event.target.type !== 'radio') return;
      const backwards = context.rightToLeft();
      const last = rows.length - 1;
      const width = (rows[from]?.length ?? 1) - 1;
      const corner = event.ctrlKey;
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
      if (cell === undefined) return;
      at = { row, column: next };
      apply();
      target(cell).focus();
      context.raise('move', { row: row + 1, column: next + 1 });
    };

    /** A press or focus by pointer moves the stop there too, so Tab comes back to where the person was. */
    const onFocus = (event: FocusEvent): void => {
      const rows = grid();
      const row = rows.findIndex(one => one.some(cell => cell.contains(event.target as Node)));
      if (row < 0) return;
      const column = rows[row]?.findIndex(cell => cell.contains(event.target as Node)) ?? 0;
      if (row === at.row && column === at.column) return;
      at = { row, column };
      apply();
    };

    const element = context.element;
    /** Whether focus is in the grid, so focus lost when the table draws its rows again is put back where it was. */
    let inside = false;
    const onLeave = (event: FocusEvent): void => {
      const next = event.relatedTarget;
      if (next instanceof Node && !element.contains(next)) inside = false;
    };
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
          })
        : undefined;
    watch?.observe(element, { childList: true, subtree: true });

    return {
      update(reads) {
        sortcolumn = typeof reads['sortcolumn'] === 'number' ? reads['sortcolumn'] : Number(reads['sortcolumn'] ?? 0) || 0;
        direction = text(reads['direction']) || 'none';
        sortable = reads['sortable'] === true;
        apply();
      },
      detach() {
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('focusin', onEnter);
        element.removeEventListener('focusout', onLeave);
        watch?.disconnect();
      },
    };
  },
};
