import { partAt, setAttr, type Behaviour } from './behaviour.ts';

/** The narrowest place, in rem, where two parts still stand side by side. It is the row's own step, under which a row stacks. */
const SIDE_BY_SIDE = 24;

const numberOr = (value: unknown, other: number): number => (typeof value === 'number' && Number.isFinite(value) ? value : other);

/**
 * `resize-parts`: a button between two parts of a row shares the width between them. `size` is the share of the row the part `part`
 * points at takes, out of 100, held between `least` and `most`. A drag follows the pointer; the arrow keys move it by `step`, Home
 * and End go to the ends. Each raises `resize` with the size asked for, and the page keeps it.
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
    let narrow = false;
    let watched: Element | undefined;
    const hold = (value: number): number => Math.min(most, Math.max(least, Math.round(value)));
    const place = (value: number): void => {
      if (part === null) return;
      // Said as important, since the row's own width for its parts is.
      if (narrow) part.style.removeProperty('flex');
      else part.style.setProperty('flex', `0 0 ${value}%`, 'important');
      if (controls !== null) controls.hidden = narrow;
    };
    const ask = (to: number): void => {
      const next = hold(to);
      if (next !== size) context.raise('resize', { size: next });
      else place(size);
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const back = context.rightToLeft() ? 'ArrowRight' : 'ArrowLeft';
      const on = context.rightToLeft() ? 'ArrowLeft' : 'ArrowRight';
      const to = event.key === back ? size - step : event.key === on ? size + step : event.key === 'Home' ? least : event.key === 'End' ? most : undefined;
      if (to === undefined) return;
      event.preventDefault();
      ask(to);
    };
    const onDown = (event: PointerEvent): void => {
      const row = part?.parentElement?.clientWidth ?? 0;
      if (event.button !== 0 || row === 0) return;
      drag = { from: event.clientX, size, row };
      element.setPointerCapture?.(event.pointerId);
    };
    const reached = (event: PointerEvent, from: NonNullable<typeof drag>): number => hold(from.size + ((event.clientX - from.from) / from.row) * 100 * (context.rightToLeft() ? -1 : 1));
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
      setAttr(context.control(), 'aria-valuenow', String(size));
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
        part = partAt(element, reads['part']);
        controls = partAt(element, reads['controls']);
        least = Math.max(0, numberOr(reads['least'], 20));
        most = Math.min(100, Math.max(least, numberOr(reads['most'], 80)));
        step = Math.max(1, numberOr(reads['step'], 5));
        size = hold(numberOr(reads['size'], 50));
        const control = context.control();
        setAttr(control, 'role', 'separator');
        setAttr(control, 'aria-orientation', 'vertical');
        setAttr(control, 'aria-valuemin', String(least));
        setAttr(control, 'aria-valuemax', String(most));
        setAttr(control, 'aria-valuenow', String(size));
        setAttr(control, 'aria-controls', part?.id);
        const row = part?.parentElement ?? undefined;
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
        part?.style.removeProperty('flex');
      },
    };
  },
};
