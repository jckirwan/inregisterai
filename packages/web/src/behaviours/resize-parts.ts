import { partAt, setAttr, type Behaviour } from './behaviour.ts';

/** The narrowest place, in rem, where two parts still stand side by side. It is the row's own step, under which a row stacks. */
const SIDE_BY_SIDE = 24;

const numberOr = (value: unknown, other: number): number => (typeof value === 'number' && Number.isFinite(value) ? value : other);

/**
 * `resize-parts`: a button between two parts of a row shares the width between them. `size` is the share of the row the part `part`
 * points at takes, out of 100, held between `least` and `most`. A drag follows the pointer; the arrow keys move it by `step`, Home
 * and End go to the ends. Each raises `resize` with the size asked for, and the page keeps it. With `reset`, Enter asks for that size.
 * A row may hold more than two parts, each with a button after it.
 *
 * With `down`, the parts are stacked, and `size` is the share of the window's height the part takes. With no `part`, the button
 * stands in a column head of a table and sizes its column, out of 100 of the table's width; a size of 0 leaves the column as the
 * table draws it (0185).
 *
 * It keeps the button a separator a screen reader can move: its role, the size, its least and its most, and the part it sizes. In a
 * place too narrow for two parts beside each other they stand one under the other, each as wide as the row, and the part `controls`
 * points at, which holds this button and any others that resize, is hidden.
 */
export const behaviour: Behaviour = {
  name: 'resize-parts',
  attach(context) {
    const { element } = context;
    let part: HTMLElement | null = null;
    let controls: HTMLElement | null = null;
    let size = 50;
    let least = 20;
    let most = 80;
    let step = 5;
    let drag: { readonly from: number; readonly size: number; readonly row: number } | undefined;
    let down = false;
    let column = false;
    let reset: number | undefined;
    let narrow = false;
    let watched: Element | undefined;
    const hold = (value: number): number => Math.min(most, Math.max(least, Math.round(value)));
    /** A column as the table drew it, out of 100 of its width. */
    const natural = (): number => {
      const table = part?.closest('table')?.clientWidth ?? 0;
      return table === 0 ? 50 : Math.round(((part?.offsetWidth ?? 0) / table) * 100);
    };
    const place = (value: number): void => {
      if (part === null) return;
      if (column) {
        const table = part.closest('table');
        part.style.width = value === 0 ? '' : `${value}%`;
        // A column with a width of its own is sized by its col, which comes before what its head asks.
        const col = table?.querySelector<HTMLElement>(`:scope > colgroup > col:nth-child(${[...(part.parentElement?.children ?? [])].indexOf(part) + 1})`);
        if (col) col.style.width = part.style.width;
        // Only fixed columns can be narrower than their longest word.
        if (table !== null && value !== 0) table.style.tableLayout = 'fixed';
        else if (table !== null && ![...(part.parentElement?.children ?? [])].some(head => (head as HTMLElement).style.width !== '')) table.style.tableLayout = '';
        return;
      }
      if (down) {
        part.style.setProperty('flex', '0 0 auto', 'important');
        part.style.height = `${value}vh`;
        part.style.overflow = 'auto';
        // A pane that scrolls must be reachable from the keyboard.
        setAttr(part, 'tabindex', '0');
        return;
      }
      // Said as important, since the row's own width for its parts is.
      if (narrow) part.style.removeProperty('flex');
      else part.style.setProperty('flex', `0 0 ${value}%`, 'important');
      if (controls !== null) controls.hidden = narrow;
    };
    /** Gives the part back the size the page draws it at. */
    const loose = (): void => {
      if (column) place(0);
      else if (down && part !== null) {
        for (const name of ['flex', 'height', 'overflow']) part.style.removeProperty(name);
        part.removeAttribute('tabindex');
      } else part?.style.removeProperty('flex');
    };
    const ask = (to: number): void => {
      const next = to === 0 && column ? 0 : hold(to);
      if (next !== size) context.raise('resize', { size: next });
      else place(size);
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const back = down ? 'ArrowUp' : context.rightToLeft() ? 'ArrowRight' : 'ArrowLeft';
      const on = down ? 'ArrowDown' : context.rightToLeft() ? 'ArrowLeft' : 'ArrowRight';
      const from = size === 0 ? natural() : size;
      const to = event.key === back ? from - step : event.key === on ? from + step : event.key === 'Home' ? least : event.key === 'End' ? most : event.key === 'Enter' ? reset : undefined;
      if (to === undefined) return;
      event.preventDefault();
      ask(to);
    };
    const at = (event: PointerEvent): number => (down ? event.clientY : event.clientX);
    const onDown = (event: PointerEvent): void => {
      const row = (column ? part?.closest('table')?.clientWidth : down ? element.ownerDocument.defaultView?.innerHeight : part?.parentElement?.clientWidth) ?? 0;
      if (event.button !== 0 || row === 0) return;
      drag = { from: at(event), size: size === 0 ? natural() : size, row };
      element.setPointerCapture?.(event.pointerId);
    };
    const reached = (event: PointerEvent, from: NonNullable<typeof drag>): number => hold(from.size + ((at(event) - from.from) / from.row) * 100 * (context.rightToLeft() && !down ? -1 : 1));
    const onMove = (event: PointerEvent): void => {
      if (drag === undefined) return;
      // Drawn as it is dragged, and told to the page once it is let go, so the page is not walked for each step of the pointer.
      const now = reached(event, drag);
      place(now);
      setAttr(context.control(), 'aria-valuenow', String(now));
    };
    const onUp = (event: PointerEvent): void => {
      const from = drag;
      drag = undefined;
      if (from === undefined) return;
      const to = event.type === 'pointercancel' ? from.size : reached(event, from);
      setAttr(context.control(), 'aria-valuenow', String(size === 0 ? natural() : size));
      ask(to);
    };
    element.addEventListener('keydown', onKey);
    element.addEventListener('pointerdown', onDown);
    element.addEventListener('pointermove', onMove);
    element.addEventListener('pointerup', onUp);
    element.addEventListener('pointercancel', onUp);
    element.style.touchAction = 'none';
    const watch = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(entries => {
      const width = entries.at(-1)?.contentRect.width ?? 0;
      if (width === 0) return;
      const rem = Number.parseFloat(getComputedStyle(element.ownerDocument.documentElement).fontSize) || 16;
      const now = width < SIDE_BY_SIDE * rem;
      if (now === narrow) return;
      narrow = now;
      place(size);
    });
    return {
      update(reads) {
        column = reads['part'] === undefined;
        part = column ? element.closest<HTMLElement>('th, td') : partAt(element, reads['part']);
        down = !column && reads['down'] === true;
        reset = typeof reads['reset'] === 'number' ? reads['reset'] : undefined;
        controls = partAt(element, reads['controls']);
        least = Math.max(0, numberOr(reads['least'], 20));
        most = Math.min(100, Math.max(least, numberOr(reads['most'], 80)));
        step = Math.max(1, numberOr(reads['step'], 5));
        const given = numberOr(reads['size'], column ? 0 : 50);
        size = column && given === 0 ? 0 : hold(given);
        const control = context.control();
        setAttr(control, 'role', 'separator');
        setAttr(control, 'aria-orientation', down ? 'horizontal' : 'vertical');
        setAttr(control, 'aria-valuemin', String(least));
        setAttr(control, 'aria-valuemax', String(most));
        setAttr(control, 'aria-valuenow', String(size === 0 ? natural() : size));
        setAttr(control, 'aria-controls', column ? undefined : part?.id);
        // Stacked parts and columns are sized the same in any width.
        const row = down || column ? undefined : (part?.parentElement ?? undefined);
        if (row === undefined) narrow = false;
        if (row !== watched) {
          watch?.disconnect();
          watched = row;
          if (row !== undefined) watch?.observe(row);
        }
        if (drag === undefined) place(size);
      },
      detach() {
        watch?.disconnect();
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('pointerdown', onDown);
        element.removeEventListener('pointermove', onMove);
        element.removeEventListener('pointerup', onUp);
        element.removeEventListener('pointercancel', onUp);
        loose();
      },
    };
  },
};
