import { listed, partAt, setAttr, type Behaviour } from './behaviour.ts';

/** The narrowest place, in rem, where two parts still stand side by side. It is the row's own step, under which a row stacks. */
const SIDE_BY_SIDE = 24;

const numberOr = (value: unknown, other: number): number => (typeof value === 'number' && Number.isFinite(value) ? value : other);

/**
 * `resize-parts`: a button between two parts of a row shares the width between them. `size` is the share of the row the part `part`
 * points at takes, out of 100, held between `least` and `most`. A drag follows the pointer; the arrow keys move it by `step`, Home
 * and End go to the ends. Each raises `resize` with the size asked for, and the page keeps it. With `reset`, Enter asks for that size.
 * A row may hold more than two parts, each with a button after it.
 *
 * With `part` at an overlay it sizes that window from its free edge: a sheet's height, or a side drawer's width, out of 100 of the
 * screen. With `points` it rests only at those sizes. With `collapsible`, 0 hides the part, and Enter or a drag past half the least
 * folds it away and back. A double press asks for `reset` too, where Enter does.
 *
 * With `down`, the parts are stacked, and `size` is the share of the window's height the part takes, or with `ofgroup` of the height
 * of what holds them. With no `part`, the button
 * stands in a column head of a table and sizes its column, out of 100 of the table's width; a size of 0 leaves the column as the
 * table draws it (0185).
 *
 * With `onrelease`, a drag moves only the button, and the parts take the size once it is let go (0329). Keys size at once.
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
    let group = false;
    let onRelease = false;
    let collapsible = false;
    /** The sizes it rests at, smallest first, when the page names them. */
    let points: readonly number[] = [];
    /** The edge a window stands against, when what is sized is an overlay. */
    let side: string | null = null;
    /** The size it had before it was folded away. */
    let before = 50;
    const hold = (value: number): number => (collapsible && value < least / 2 ? 0 : Math.min(most, Math.max(least, Math.round(value))));
    const nearest = (value: number): number => points.reduce((best, one) => (Math.abs(one - value) < Math.abs(best - value) ? one : best), points[0] ?? value);
    /** The window of an overlay, once it has drawn it. */
    const windowOf = (): HTMLElement | null => part?.querySelector<HTMLElement>(':scope > dialog') ?? null;
    /** A column as the table drew it, out of 100 of its width. */
    const natural = (): number => {
      const table = part?.closest('table')?.clientWidth ?? 0;
      return table === 0 ? 50 : Math.round(((part?.offsetWidth ?? 0) / table) * 100);
    };
    /**
     * The size a key or a pointer starts from. Columns beside it with widths of their own may leave a column less room than it
     * was given. It then starts from what is drawn, so the first step makes it narrower.
     */
    const standing = (): number => (!column ? size : size === 0 ? natural() : Math.min(size, natural()));
    const place = (value: number): void => {
      if (part === null) return;
      if (side !== null) {
        const dialog = windowOf();
        const [name, unit] = side === 'top' || side === 'bottom' ? ['height', 'dvh'] : ['width', 'vw'];
        for (const one of [name, `max-${name}`]) dialog?.style.setProperty(one as string, `${value}${unit}`, 'important');
        return;
      }
      if (collapsible) {
        // Folded away, what it holds is out of reach of the keyboard and a screen reader, not only out of sight.
        part.style.visibility = value === 0 ? 'hidden' : '';
        part.style.minWidth = part.style.minHeight = value === 0 ? '0' : '';
        if (value === 0) part.style.overflow = 'hidden';
        else if (!down) part.style.removeProperty('overflow');
      }
      if (column) {
        const table = part.closest('table');
        // A column with a width of its own is sized by its col, which comes before what its head asks. Said as important,
        // since a column's named step is.
        const col = table?.querySelector<HTMLElement>(`:scope > colgroup > col:nth-child(${[...(part.parentElement?.children ?? [])].indexOf(part) + 1})`);
        for (const one of col ? [part, col] : [part]) one.style.setProperty('width', value === 0 ? '' : `${value}%`, 'important');
        // Only fixed columns can be narrower than their longest word.
        if (table !== null && value !== 0) table.style.tableLayout = 'fixed';
        else if (table !== null && ![...(part.parentElement?.children ?? [])].some(head => (head as HTMLElement).style.width !== '')) table.style.tableLayout = '';
        return;
      }
      if (down) {
        part.style.setProperty('flex', '0 0 auto', 'important');
        part.style.height = group ? `${value}%` : `${value}vh`;
        part.style.overflow = value === 0 ? 'hidden' : 'auto';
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
      if (side !== null) {
        for (const name of ['height', 'max-height', 'width', 'max-width']) windowOf()?.style.removeProperty(name);
      } else if (column) place(0);
      else if (down && part !== null) {
        for (const name of ['flex', 'height', 'overflow']) part.style.removeProperty(name);
        part.removeAttribute('tabindex');
      } else for (const name of ['flex', 'visibility', 'min-width', 'min-height', 'overflow']) part?.style.removeProperty(name);
    };
    const ask = (to: number): void => {
      const next = to === 0 && column ? 0 : points.length > 0 && !(collapsible && to === 0) ? nearest(to) : hold(to);
      if (next !== size) context.raise('resize', { size: next });
      else place(size);
    };
    /** Whether the size is a height, moved by Up and Down. */
    const upright = (): boolean => (side === null ? down : side === 'top' || side === 'bottom');
    /** Whether moving toward the start of the screen, or up, makes it larger: a window on the far edge grows from its near one. */
    const backwards = (): boolean => side === 'bottom' || side === 'end';
    const onKey = (event: KeyboardEvent): void => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const low = upright() ? 'ArrowUp' : context.rightToLeft() ? 'ArrowRight' : 'ArrowLeft';
      const high = upright() ? 'ArrowDown' : context.rightToLeft() ? 'ArrowLeft' : 'ArrowRight';
      const [back, on] = backwards() ? [high, low] : [low, high];
      const from = standing();
      const step_ = (way: number): number => (points.length === 0 ? from + way * step : ((way > 0 ? points.find(one => one > from) : [...points].reverse().find(one => one < from)) ?? from));
      const enter = (): number | undefined => (reset !== undefined ? reset : !collapsible ? undefined : size === 0 ? before : 0);
      const to = event.key === back ? step_(-1) : event.key === on ? step_(1) : event.key === 'Home' ? least : event.key === 'End' ? most : event.key === 'Enter' ? enter() : undefined;
      if (to === undefined) return;
      event.preventDefault();
      if (to === 0 && collapsible) before = size || before;
      ask(to);
    };
    const onDouble = (): void => {
      if (reset !== undefined) ask(reset);
    };
    const at = (event: PointerEvent): number => (upright() ? event.clientY : event.clientX);
    const onDown = (event: PointerEvent): void => {
      const view = element.ownerDocument.defaultView;
      const row = (column ? part?.closest('table')?.clientWidth : side !== null ? (upright() ? view?.innerHeight : view?.innerWidth) : down ? (group ? part?.parentElement?.clientHeight : view?.innerHeight) : part?.parentElement?.clientWidth) ?? 0;
      if (event.button !== 0 || row === 0) return;
      drag = { from: at(event), size: standing(), row };
      context.raise('resizestart', { size: drag.size });
      element.setPointerCapture?.(event.pointerId);
    };
    const reached = (event: PointerEvent, from: NonNullable<typeof drag>): number => hold(from.size + ((at(event) - from.from) / from.row) * 100 * (context.rightToLeft() && !upright() ? -1 : 1) * (backwards() ? -1 : 1));
    /** The button, drawn so far from its place, or back in it. */
    const ghost = (by?: number): void => {
      const style = (context.control() as HTMLElement | null)?.style;
      if (style === undefined) return;
      style.translate = by === undefined ? '' : upright() ? `0 ${by}px` : `${by}px 0`;
      style.position = by === undefined ? '' : 'relative';
      style.zIndex = by === undefined ? '' : '1';
    };
    const onMove = (event: PointerEvent): void => {
      if (drag === undefined) return;
      const now = reached(event, drag);
      // Only the button goes with the pointer, over what is beside it. The parts keep their size, and the separator says so.
      if (onRelease) return ghost(((now - drag.size) / 100) * drag.row * (context.rightToLeft() && !upright() ? -1 : 1) * (backwards() ? -1 : 1));
      // Drawn as it is dragged, and told to the page once it is let go, so the page is not walked for each step of the pointer.
      place(now);
      setAttr(context.control(), 'aria-valuenow', String(now));
    };
    const onUp = (event: PointerEvent): void => {
      const from = drag;
      drag = undefined;
      if (from === undefined) return;
      if (onRelease) ghost();
      const to = event.type === 'pointercancel' ? from.size : reached(event, from);
      setAttr(context.control(), 'aria-valuenow', String(size === 0 && column ? natural() : size));
      if (to === 0 && collapsible) before = from.size || before;
      ask(to);
      context.raise('resizeend', { size: points.length > 0 && to !== 0 ? nearest(to) : to });
    };
    element.addEventListener('keydown', onKey);
    element.addEventListener('dblclick', onDouble);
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
        // An overlay hands its id to its window once it has drawn one, so the part found may be either of the two.
        if (part?.localName === 'dialog' && part.parentElement?.localName === 'ir-overlay') part = part.parentElement;
        side = part?.localName === 'ir-overlay' ? (part.getAttribute('side') ?? 'bottom') : null;
        down = !column && side === null && reads['down'] === true;
        group = down && reads['ofgroup'] === true;
        onRelease = reads['onrelease'] === true;
        collapsible = !column && side === null && reads['collapsible'] === true;
        points = listed(reads['points']).map(Number).filter(one => Number.isFinite(one) && one > 0 && one <= 100).sort((a, b) => a - b);
        reset = typeof reads['reset'] === 'number' ? reads['reset'] : undefined;
        controls = partAt(element, reads['controls']);
        least = Math.max(0, numberOr(reads['least'], 20));
        most = Math.min(100, Math.max(least, numberOr(reads['most'], 80)));
        step = Math.max(1, numberOr(reads['step'], 5));
        if (points.length > 0) [least, most] = [points[0]!, points[points.length - 1]!];
        const given = numberOr(reads['size'], column ? 0 : 50);
        size = (column || collapsible) && given === 0 ? 0 : hold(given);
        const control = context.control();
        setAttr(control, 'role', 'separator');
        setAttr(control, 'aria-orientation', upright() ? 'horizontal' : 'vertical');
        setAttr(control, 'aria-valuemin', String(collapsible ? 0 : least));
        setAttr(control, 'aria-valuemax', String(most));
        setAttr(control, 'aria-valuenow', String(size === 0 && column ? natural() : size));
        setAttr(control, 'aria-controls', column ? undefined : (side === null ? part?.id : windowOf()?.id || part?.id) || undefined);
        // Stacked parts and columns are sized the same in any width.
        const row = down || column || side !== null ? undefined : (part?.parentElement ?? undefined);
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
        if (drag !== undefined) ghost();
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('dblclick', onDouble);
        element.removeEventListener('pointerdown', onDown);
        element.removeEventListener('pointermove', onMove);
        element.removeEventListener('pointerup', onUp);
        element.removeEventListener('pointercancel', onUp);
        loose();
      },
    };
  },
};
