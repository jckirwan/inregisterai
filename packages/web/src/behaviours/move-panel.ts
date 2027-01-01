import { partAt, type Behaviour } from './behaviour.ts';

/** How far an arrow key moves it, in CSS pixels, and how far a press travels before it is a drag. */
const STEP = 24;
const SLOP = 4;

/** Where one press after another takes it, as shares of the room left on each axis. The first is where it stands of itself. */
const PLACES: readonly (readonly [number, number] | undefined)[] = [undefined, [1, 0], [0, 0], [0, 1], [1, 1]];

/**
 * `move-panel`: a button moves the part `part` points at anywhere over the page, kept inside the window. A drag follows the
 * pointer. The arrow keys move it by a step and Home puts it back. A press without a drag takes it to each corner in turn and
 * then back, so it is moved by one pointer with no dragging (WCAG 2.5.7). At an overlay it moves the window. It moves it with
 * `translate` only, so the page is not laid out again.
 */
export const behaviour: Behaviour = {
  name: 'move-panel',
  attach(context) {
    const { element } = context;
    const view = element.ownerDocument.defaultView;
    let part: HTMLElement | null = null;
    let x = 0;
    let y = 0;
    let corner = 0;
    let dragged = false;
    let drag: { readonly x: number; readonly y: number; readonly left: number; readonly top: number } | undefined;
    const target = (): HTMLElement | null => (part?.localName === 'ir-overlay' ? part.querySelector<HTMLElement>(':scope > dialog') : part);
    /** The room there is for the box to move from where it stands of itself. */
    const bounds = (box: HTMLElement): { left: number; right: number; top: number; bottom: number } => {
      const at = box.getBoundingClientRect();
      const [left, top] = [at.left - x, at.top - y];
      return { left: -left, right: (view?.innerWidth ?? 0) - left - at.width, top: -top, bottom: (view?.innerHeight ?? 0) - top - at.height };
    };
    const place = (toX: number, toY: number): void => {
      const box = target();
      if (box === null) return;
      const room = bounds(box);
      x = Math.round(Math.min(Math.max(room.right, room.left), Math.max(room.left, toX)));
      y = Math.round(Math.min(Math.max(room.bottom, room.top), Math.max(room.top, toY)));
      box.style.translate = x === 0 && y === 0 ? '' : `${x}px ${y}px`;
    };
    const home = (): void => {
      corner = 0;
      x = y = 0;
      const box = target();
      if (box !== null) box.style.translate = '';
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const by: Readonly<Record<string, readonly [number, number]>> = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] };
      const step = by[event.key];
      if (step === undefined && event.key !== 'Home') return;
      event.preventDefault();
      if (step === undefined) home();
      else place(x + step[0], y + step[1]);
    };
    const onPress = (): void => {
      // The click that ends a drag is not a press.
      if (dragged) {
        dragged = false;
        return;
      }
      const box = target();
      if (box === null) return;
      corner = (corner + 1) % PLACES.length;
      const spot = PLACES[corner];
      if (spot === undefined) {
        home();
        return;
      }
      const room = bounds(box);
      place(spot[0] === 0 ? room.left : room.right, spot[1] === 0 ? room.top : room.bottom);
    };
    const onDown = (event: PointerEvent): void => {
      dragged = false;
      if (event.button !== 0) return;
      drag = { x: event.clientX, y: event.clientY, left: x, top: y };
      element.setPointerCapture?.(event.pointerId);
    };
    const onMove = (event: PointerEvent): void => {
      if (drag === undefined) return;
      const [dx, dy] = [event.clientX - drag.x, event.clientY - drag.y];
      if (!dragged && Math.hypot(dx, dy) < SLOP) return;
      dragged = true;
      // The box follows the pointer at once, with none of its own motion.
      const box = target();
      if (box !== null) box.style.transition = 'none';
      place(drag.left + dx, drag.top + dy);
    };
    const onUp = (): void => {
      drag = undefined;
      const box = target();
      if (box !== null) box.style.transition = '';
    };
    /** Held in the window as the window changes size. */
    const onResize = (): void => {
      if (x !== 0 || y !== 0) place(x, y);
    };
    element.addEventListener('keydown', onKey);
    element.addEventListener('click', onPress);
    element.addEventListener('pointerdown', onDown);
    element.addEventListener('pointermove', onMove);
    element.addEventListener('pointerup', onUp);
    element.addEventListener('pointercancel', onUp);
    view?.addEventListener('resize', onResize);
    element.style.touchAction = 'none';
    return {
      update(reads) {
        const now = partAt(element, reads['part']);
        if (now === part) return;
        home();
        part = now;
      },
      detach() {
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('click', onPress);
        element.removeEventListener('pointerdown', onDown);
        element.removeEventListener('pointermove', onMove);
        element.removeEventListener('pointerup', onUp);
        element.removeEventListener('pointercancel', onUp);
        view?.removeEventListener('resize', onResize);
        home();
      },
    };
  },
};
