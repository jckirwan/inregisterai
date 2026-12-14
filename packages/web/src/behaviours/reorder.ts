import { text, type Behaviour, type Item } from './behaviour.ts';

/**
 * `reorder`: the atom's items can be put in another order. Alt with an arrow key moves the item whose control has focus one
 * place along `orientation` (vertical unless said); a drag with the pointer moves an item to where it is let go. Either way
 * it raises `reorder` with the item's key, the place it came from and the place it goes to (from 1); the page changes the list.
 *
 * The runtime keeps each item by its key, so the moved item keeps its elements. Focus is put back on it once the list has
 * changed, and it slides from where it was over the brand's `motion-quick`, at once for a person who asked for less motion.
 */
export const behaviour: Behaviour = {
  name: 'reorder',
  attach(context) {
    const { element } = context;
    let orientation = 'vertical';
    /** The item that moved and should keep focus, with where it was drawn before the move. */
    let moving: { key: string; from: DOMRect | undefined; focus: boolean } | undefined;
    let dragged: { item: Item; index: number } | undefined;
    const ask = (item: Item, from: number, to: number, focus: boolean): void => {
      moving = { key: item.key, from: item.element.getBoundingClientRect?.(), focus };
      context.raise('reorder', { key: item.key, from: from + 1, to: to + 1 });
    };
    const onKey = (event: KeyboardEvent): void => {
      if (!event.altKey) return;
      const keys = orientation === 'horizontal' ? { back: context.rightToLeft() ? 'ArrowRight' : 'ArrowLeft', on: context.rightToLeft() ? 'ArrowLeft' : 'ArrowRight' } : { back: 'ArrowUp', on: 'ArrowDown' };
      const step = event.key === keys.back ? -1 : event.key === keys.on ? 1 : 0;
      if (step === 0) return;
      const items = context.items();
      const from = items.findIndex(item => event.target instanceof Node && item.element.contains(event.target));
      const item = items[from];
      const to = from + step;
      if (item === undefined) return;
      event.preventDefault();
      if (to < 0 || to >= items.length) return;
      ask(item, from, to, true);
    };
    // A drag: the item pressed on goes to the place of the item it is let go over.
    const onDown = (event: PointerEvent): void => {
      if (event.button !== 0) return;
      const items = context.items();
      const index = items.findIndex(item => event.target instanceof Node && item.element.contains(event.target));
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
      if (over >= 0 && over !== start.index) ask(start.item, start.index, over, false);
    };
    const doc = element.ownerDocument;
    element.addEventListener('keydown', onKey);
    element.addEventListener('pointerdown', onDown);
    doc.addEventListener('pointerup', onUp);
    const settle = (): void => {
      const done = moving;
      if (done === undefined) return;
      const item = context.items().find(one => one.key === done.key);
      if (item === undefined) return;
      moving = undefined;
      if (done.focus && element.ownerDocument.activeElement !== item.control) item.control.focus();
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
        element.removeEventListener('pointerdown', onDown);
        doc.removeEventListener('pointerup', onUp);
      },
    };
  },
};
