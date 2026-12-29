import { setAttr, text, type Behaviour } from './behaviour.ts';

/** How much one step of a key, or of a wheel turn, changes the size, and how far an arrow key moves, as a share of the frame. */
const STEP = 0.5;
const SHIFT = 0.1;

interface Point {
  readonly x: number;
  readonly y: number;
}

/**
 * `pan-zoom`: the first block in a frame is drawn larger and moved about in it, as a map or a close look at a picture is. `zoom` is
 * how large, 1 for as it comes, up to `most`. The page holds it: two fingers, the wheel with Control held, and the plus, minus and
 * 0 keys each raise `zoom` with the size asked for, as the page's own buttons set it.
 *
 * While it is larger, a drag or an arrow key moves it, and a press with no drag brings that point to the middle, so nobody has to
 * drag. It never moves past its own edges. At its own size nothing is held back: a finger scrolls the page and the arrow keys are
 * the page's. It slides over the brand's `motion-quick`, at once for a person who asked for less motion.
 */
export const behaviour: Behaviour = {
  name: 'pan-zoom',
  attach(context) {
    const { element } = context;
    let zoom = 1;
    let most = 4;
    /** Where the middle of the frame looks, as a share of the picture, so a frame that changes size keeps looking at the same place. */
    let at: Point = { x: 0.5, y: 0.5 };
    const fingers = new Map<number, Point>();
    let start: { readonly at: Point; readonly from: Point; readonly spread: number; readonly zoom: number } | undefined;
    let dragged = false;

    const inner = (): HTMLElement | undefined => context.items()[0]?.element;
    const hold = (value: number): number => {
      const room = 0.5 / zoom;
      return Math.min(1 - room, Math.max(room, value));
    };
    const draw = (slide: boolean): void => {
      at = { x: hold(at.x), y: hold(at.y) };
      const picture = inner();
      if (picture === undefined) return;
      picture.style.transition = slide ? `transform ${context.motion('motion-quick')}ms ease-out` : '';
      picture.style.transform = zoom === 1 ? '' : `scale(${zoom}) translate(${(0.5 - at.x) * 100}%, ${(0.5 - at.y) * 100}%)`;
      element.style.touchAction = zoom === 1 ? 'pan-x pan-y' : 'none';
      element.style.cursor = zoom === 1 ? '' : 'grab';
    };
    const ask = (to: number): void => {
      const next = Math.min(most, Math.max(1, Math.round(to * 100) / 100));
      if (next !== zoom) context.raise('zoom', { zoom: next });
    };
    /** A point on the screen as a share of the frame, from its middle. */
    const place = (event: { readonly clientX: number; readonly clientY: number }): Point => {
      const box = element.getBoundingClientRect();
      return { x: box.width === 0 ? 0 : (event.clientX - box.left) / box.width - 0.5, y: box.height === 0 ? 0 : (event.clientY - box.top) / box.height - 0.5 };
    };
    const spreadOf = (): number => {
      const [one, two] = [...fingers.values()];
      return one === undefined || two === undefined ? 0 : Math.hypot(one.x - two.x, one.y - two.y);
    };
    const begin = (from: Point): void => void (start = { at, from, spread: spreadOf(), zoom });

    const onKey = (event: KeyboardEvent): void => {
      if (event.target !== element || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === '+' || event.key === '=') ask(zoom + STEP);
      else if (event.key === '-') ask(zoom - STEP);
      else if (event.key === '0') ask(1);
      else {
        const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
        if (way === undefined || zoom === 1) return;
        at = { x: at.x + (way[0] ?? 0) * SHIFT / zoom, y: at.y + (way[1] ?? 0) * SHIFT / zoom };
        draw(true);
      }
      event.preventDefault();
    };
    const onWheel = (event: WheelEvent): void => {
      // A plain wheel scrolls the page. With Control, which a trackpad's pinch sends too, the browser would zoom all of it.
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      ask(zoom * (event.deltaY < 0 ? 1.1 : 1 / 1.1));
    };
    const onDown = (event: PointerEvent): void => {
      if (event.button !== 0) return;
      const from = place(event);
      fingers.set(event.pointerId, from);
      if (fingers.size === 1) dragged = false;
      begin(from);
      if (zoom > 1 || fingers.size > 1) element.setPointerCapture?.(event.pointerId);
    };
    const onMove = (event: PointerEvent): void => {
      if (start === undefined || !fingers.has(event.pointerId)) return;
      const now = place(event);
      fingers.set(event.pointerId, now);
      if (fingers.size > 1) {
        dragged = true;
        if (start.spread > 0) ask(start.zoom * (spreadOf() / start.spread));
        return;
      }
      const gone = { x: now.x - start.from.x, y: now.y - start.from.y };
      if (Math.hypot(gone.x, gone.y) > 0.01) dragged = true;
      if (zoom === 1 || !dragged) return;
      at = { x: start.at.x - gone.x / zoom, y: start.at.y - gone.y / zoom };
      draw(false);
    };
    const onUp = (event: PointerEvent): void => {
      if (!fingers.delete(event.pointerId)) return;
      const left = [...fingers.values()][0];
      if (left !== undefined) return begin(left);
      start = undefined;
      if (dragged || zoom === 1 || event.type !== 'pointerup') return;
      const to = place(event);
      at = { x: at.x + to.x / zoom, y: at.y + to.y / zoom };
      draw(true);
    };
    element.addEventListener('keydown', onKey);
    element.addEventListener('wheel', onWheel, { passive: false });
    element.addEventListener('pointerdown', onDown);
    element.addEventListener('pointermove', onMove);
    element.addEventListener('pointerup', onUp);
    element.addEventListener('pointercancel', onUp);
    // A picture is dragged by the browser itself unless told not to be.
    const still = (event: Event): void => event.preventDefault();
    element.addEventListener('dragstart', still);
    return {
      update(reads) {
        const was = zoom;
        most = typeof reads['most'] === 'number' && reads['most'] > 1 ? reads['most'] : 4;
        zoom = typeof reads['zoom'] === 'number' ? Math.min(most, Math.max(1, reads['zoom'])) : 1;
        setAttr(element, 'role', 'group');
        setAttr(element, 'tabindex', '0');
        setAttr(element, 'aria-label', text(reads['label']) || undefined);
        // Asked once for the brand's time, and only when the size changed: the first draw reads nothing (issue 445).
        draw(zoom !== was && fingers.size === 0);
      },
      detach() {
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('wheel', onWheel);
        element.removeEventListener('pointerdown', onDown);
        element.removeEventListener('pointermove', onMove);
        element.removeEventListener('pointerup', onUp);
        element.removeEventListener('pointercancel', onUp);
        element.removeEventListener('dragstart', still);
      },
    };
  },
};
