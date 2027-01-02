import { holdsFocus } from '../blocks/root.ts';
import { moveFocus } from '../quiet-focus.ts';
import { partsOf, tabbable, text, type Behaviour, type Item } from './behaviour.ts';

/** What each list of a board holds now, by its element, so one list can find what another holds. */
const boards = new WeakMap<HTMLElement, { readonly lane: () => string; readonly items: () => readonly Item[]; readonly over: (over: boolean) => void }>();

/**
 * `move-between`: the items of several lists beside each other, as the columns of a board, go from one list to another. It sits on
 * each list, told its own name (`lane`) and every list there is (`lanes`). Alt with the arrow toward the start or the end sends the
 * item that has focus to the list on that side; an item that raises `send`, from a button of its own, goes one list back (`by` -1) or
 * on (1); a drag lets it go over any of them. Each raises `move` with the item's key, the list it was in and the one it goes
 * to, and the two together as a list of one, `moved`, to add to a list the page keeps, and the page keeps which list holds what. While
 * an item is held over another list, that list raises `over`.
 *
 * The item is drawn again in its new list, and focus follows it there: to its first button after a move back, to its last after a
 * move on, so a person who sends it on twice presses the same button twice.
 */
export const behaviour: Behaviour = {
  name: 'move-between',
  attach(context) {
    const { element } = context;
    let lane = '';
    let lanes: readonly HTMLElement[] = [];
    /** The item sent last, which way it went, and whether focus was in it, until the page has moved it. */
    let sent: { readonly key: string; readonly way: -1 | 1; readonly focused: boolean } | undefined;
    let dragged: string | undefined;
    boards.set(element, { lane: () => lane, items: () => context.items(), over: over => context.raise('over', { over }) });
    const itemOf = (target: EventTarget | null): Item | undefined => context.items().find(item => target instanceof Node && item.element.contains(target));
    const send = (item: Item, to: HTMLElement | undefined): void => {
      const where = to === undefined ? undefined : boards.get(to)?.lane();
      if (to === undefined || where === undefined || where === lane) return;
      sent = { key: item.key, way: lanes.indexOf(to) < lanes.indexOf(element) ? -1 : 1, focused: holdsFocus(item.element) };
      context.raise('move', { key: item.key, from: lane, to: where, moved: [{ key: item.key, lane: where }] });
    };
    const beside = (step: number): HTMLElement | undefined => {
      const at = lanes.indexOf(element);
      return at < 0 ? undefined : lanes[at + step];
    };
    const onKey = (event: KeyboardEvent): void => {
      if (!event.altKey || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
      const item = itemOf(event.target);
      if (item === undefined) return;
      // The browser goes back and forward with the same keys, so they are held even at an end.
      event.preventDefault();
      send(item, beside((event.key === 'ArrowRight') === context.rightToLeft() ? -1 : 1));
    };
    const onSend = (event: Event): void => {
      const item = itemOf(event.target);
      const by = (event as CustomEvent<{ by?: unknown }>).detail?.by;
      if (item !== undefined && (by === -1 || by === 1)) send(item, beside(by));
    };
    /** The list the pointer is over. */
    const under = (event: PointerEvent): HTMLElement | undefined => {
      const across = lanes.filter(one => {
        const box = one.getBoundingClientRect();
        return event.clientX >= box.left && event.clientX <= box.right;
      });
      // Side by side, a list with little in it is short, so a card is let go on anywhere down its column. One above another, as on
      // a phone, only on the list itself.
      return across.length < 2 ? across[0] : across.find(one => {
        const box = one.getBoundingClientRect();
        return event.clientY >= box.top && event.clientY <= box.bottom;
      });
    };
    /** The other list an item is held over, which is told as it comes and as it goes, so it can show where to let go. */
    let held: HTMLElement | undefined;
    const carry = (to: HTMLElement | undefined): void => {
      const next = to === element ? undefined : to;
      if (next === held) return;
      if (held !== undefined) boards.get(held)?.over(false);
      held = next;
      if (held !== undefined) boards.get(held)?.over(true);
    };
    const onMove = (event: PointerEvent): void => {
      if (dragged !== undefined) carry(under(event));
    };
    const onDown = (event: PointerEvent): void => {
      const target = event.target;
      if (event.button !== 0 || (target instanceof Element && target.closest('button, a[href], input, select, textarea') !== null)) return;
      dragged = itemOf(target)?.key;
    };
    const onUp = (event: PointerEvent): void => {
      const key = dragged;
      dragged = undefined;
      if (key === undefined) return;
      const item = context.items().find(one => one.key === key);
      // Where the page said it would land. A place to drop that shows itself may have moved the lists under a still pointer.
      const over = held ?? under(event);
      carry(undefined);
      if (item !== undefined) send(item, over);
    };
    const cancel = (): void => {
      dragged = undefined;
      carry(undefined);
    };
    const doc = element.ownerDocument;
    element.addEventListener('keydown', onKey);
    // Heard on its way down: an event a composition raises goes to that copy's own element and no further.
    element.addEventListener('send', onSend, true);
    element.addEventListener('pointerdown', onDown);
    doc.addEventListener('pointerup', onUp);
    doc.addEventListener('pointermove', onMove);
    doc.addEventListener('pointercancel', cancel);
    return {
      itemsChanged(change) {
        const gone = sent;
        if (gone === undefined || !change.removed.some(one => one.key === gone.key)) return;
        sent = undefined;
        if (!gone.focused) return;
        // Once every list is in place. The page has put focus on what is beside the item's old place, as it does for one that is gone.
        queueMicrotask(() => {
          for (const one of lanes) {
            const item = boards.get(one)?.items().find(each => each.key === gone.key);
            if (item === undefined) continue;
            const stop = tabbable(item.element).at(gone.way < 0 ? 0 : -1);
            if (stop !== undefined) moveFocus(stop);
            return;
          }
        });
      },
      update(reads) {
        lane = text(reads['lane']);
        lanes = partsOf(reads['lanes']);
      },
      detach() {
        boards.delete(element);
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('send', onSend, true);
        element.removeEventListener('pointerdown', onDown);
        doc.removeEventListener('pointerup', onUp);
        doc.removeEventListener('pointercancel', cancel);
        doc.removeEventListener('pointermove', onMove);
      },
    };
  },
};
