import { setAttr, text, type Behaviour, type Item } from './behaviour.ts';

/** The ways a move button inside an item can point, as `icon-button`'s `move` says. */
const WAYS = { up: -1, down: 1 } as const;

/** The move button of one way inside an item, if it has one: an `icon-button` with that `move`. */
function moveButton(item: Item, way: keyof typeof WAYS): HTMLElement | null {
  return item.element.querySelector<HTMLElement>(`[move="${way}"]`);
}

/** The control to focus in a move button: its real button once drawn, else the block itself. */
function controlOf(button: HTMLElement): HTMLElement {
  return button.querySelector<HTMLElement>('button') ?? button;
}

/**
 * `reorder`: the atom's items can be put in another order. Alt with an arrow key moves the item whose control has focus one
 * place along `orientation` (vertical unless said); a press on a move button in an item (an `icon-button` with `move` set to
 * `up` or `down`) moves it one place; a drag with the pointer moves an item to where it is let go. Each way raises `reorder`
 * with the item's key, the place it came from and the place it goes to (from 1), and the keys in the new order; the page, or
 * the composition's own local value, changes the list.
 *
 * A move button that would move its item off an end is `inert`: it stays in its place, so nothing shifts, and is out of reach.
 * The runtime keeps each item by its key, so the moved item keeps its elements. Focus is put back on the control that was used
 * once the list has changed: the move button pressed, or, when that one is now at an end, the other move button of the same
 * item. The item slides from where it was over the brand's `motion-quick`, at once for a person who asked for less motion.
 */
export const behaviour: Behaviour = {
  name: 'reorder',
  attach(context) {
    const { element } = context;
    let orientation = 'vertical';
    /** The item that moved, with where it was drawn before the move and the control that should keep focus. */
    let moving: { key: string; from: DOMRect | undefined; focus: HTMLElement | undefined } | undefined;
    let dragged: { item: Item; index: number } | undefined;
    const ask = (items: readonly Item[], from: number, to: number, focus: HTMLElement | undefined): void => {
      const item = items[from];
      if (item === undefined || to < 0 || to >= items.length || to === from) return;
      const keys = items.map(one => one.key);
      keys.splice(from, 1);
      keys.splice(to, 0, item.key);
      moving = { key: item.key, from: item.element.getBoundingClientRect?.(), focus };
      context.raise('reorder', { key: item.key, from: from + 1, to: to + 1, order: keys });
    };
    const indexOf = (items: readonly Item[], target: EventTarget | null): number => items.findIndex(item => target instanceof Node && item.element.contains(target));
    const onKey = (event: KeyboardEvent): void => {
      if (!event.altKey) return;
      const keys = orientation === 'horizontal' ? { back: context.rightToLeft() ? 'ArrowRight' : 'ArrowLeft', on: context.rightToLeft() ? 'ArrowLeft' : 'ArrowRight' } : { back: 'ArrowUp', on: 'ArrowDown' };
      const step = event.key === keys.back ? -1 : event.key === keys.on ? 1 : 0;
      if (step === 0) return;
      const items = context.items();
      const from = indexOf(items, event.target);
      const item = items[from];
      if (item === undefined) return;
      event.preventDefault();
      const active = element.ownerDocument.activeElement;
      // Focus on a move button's real button is kept as that move button, so it can pass to the other one at an end.
      const used = active instanceof HTMLElement && item.element.contains(active) ? (active.closest<HTMLElement>('[move]') ?? active) : item.control;
      ask(items, from, from + step, used);
    };
    // A press on a move button moves its item one place, and focus stays on that button.
    const onPress = (event: Event): void => {
      const button = event.target instanceof Element ? event.target.closest<HTMLElement>('[move]') : null;
      const way = button?.getAttribute('move');
      if (button === null || button === undefined || (way !== 'up' && way !== 'down') || button.hasAttribute('inert')) return;
      const items = context.items();
      const from = indexOf(items, button);
      if (from < 0) return;
      ask(items, from, from + WAYS[way], button);
    };
    // A drag: the item pressed on goes to the place of the item it is let go over. A press on a move button is not a drag.
    const onDown = (event: PointerEvent): void => {
      if (event.button !== 0 || (event.target instanceof Element && event.target.closest('[move]') !== null)) return;
      const items = context.items();
      const index = indexOf(items, event.target);
      const item = items[index];
      if (item !== undefined) dragged = { item, index };
    };
    const onUp = (event: PointerEvent): void => {
      const start = dragged;
      dragged = undefined;
      if (start === undefined) return;
      const items = context.items();
      const over = items.findIndex(item => {
        const box = item.element.getBoundingClientRect();
        return orientation === 'horizontal' ? event.clientX >= box.left && event.clientX <= box.right : event.clientY >= box.top && event.clientY <= box.bottom;
      });
      if (over >= 0) ask(items, start.index, over, undefined);
    };
    const doc = element.ownerDocument;
    element.addEventListener('keydown', onKey);
    element.addEventListener('press', onPress);
    element.addEventListener('pointerdown', onDown);
    doc.addEventListener('pointerup', onUp);
    /** The move buttons at the ends go inert, in their place; every other one is in reach. */
    const edges = (): void => {
      const items = context.items();
      items.forEach((item, index) => {
        for (const way of ['up', 'down'] as const) {
          const button = moveButton(item, way);
          if (button === null) continue;
          const edge = way === 'up' ? index === 0 : index === items.length - 1;
          setAttr(button, 'inert', edge ? '' : undefined);
        }
      });
    };
    const settle = (): void => {
      edges();
      const done = moving;
      if (done === undefined) return;
      const item = context.items().find(one => one.key === done.key);
      if (item === undefined) return;
      moving = undefined;
      if (done.focus !== undefined) {
        // The button used, or, now that it is at an end and out of reach, the other move button of the same item.
        const way = done.focus.getAttribute('move');
        const other = way === 'up' ? moveButton(item, 'down') : way === 'down' ? moveButton(item, 'up') : null;
        const target = done.focus.hasAttribute('inert') && other !== null ? controlOf(other) : way === null ? done.focus : controlOf(done.focus);
        if (target.isConnected && element.ownerDocument.activeElement !== target) target.focus();
      }
      const duration = context.motion('motion-quick');
      const now = item.element.getBoundingClientRect?.();
      if (duration <= 0 || done.from === undefined || now === undefined || typeof item.element.animate !== 'function') return;
      const dx = done.from.left - now.left;
      const dy = done.from.top - now.top;
      if (dx !== 0 || dy !== 0) item.element.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration, easing: 'ease-out' });
    };
    return {
      itemsChanged: () => settle(),
      update(reads) {
        orientation = text(reads['orientation']) || 'vertical';
        settle();
      },
      detach() {
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('press', onPress);
        element.removeEventListener('pointerdown', onDown);
        doc.removeEventListener('pointerup', onUp);
      },
    };
  },
};
