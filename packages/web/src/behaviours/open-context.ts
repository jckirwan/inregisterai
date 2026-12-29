import { partAt, type Behaviour } from './behaviour.ts';

/** How long a finger rests before it counts as a hold, in milliseconds as phones count it, and how far it may slip meanwhile. */
const HOLD = 500;
const SLIP = 10;

/**
 * `open-context`: the ways a person asks for the menu of a thing itself: the second button of a mouse, the menu key, Shift with F10,
 * and a finger held on it. Each raises `openmenu`, which the page answers as it answers a press on the menu's button, so there is
 * one menu and one state. The `button` it reads is that button: it is always there, for a person who cannot hold, or does not know to try.
 *
 * The browser's own menu is held back only where this one opens. A second press inside a field, on a link or on words a person has
 * chosen keeps the browser's, which holds what they came for.
 */
export const behaviour: Behaviour = {
  name: 'open-context',
  attach(context) {
    const { element } = context;
    let button: unknown;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let from: { readonly x: number; readonly y: number } | undefined;
    /** Set once a hold has opened the menu: the click and the browser's own menu that end the same touch do nothing more. */
    let held = false;
    const ask = (): void => void context.raise('openmenu', {});
    const own = (event: Event): boolean => {
      const target = event.composedPath()[0];
      if (!(target instanceof Element)) return true;
      if (target.closest('a[href], input, textarea, select, [contenteditable]') !== null) return true;
      const chosen = element.ownerDocument.getSelection?.();
      return chosen !== null && chosen !== undefined && !chosen.isCollapsed && chosen.anchorNode !== null && element.contains(chosen.anchorNode);
    };
    const stop = (): void => {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      from = undefined;
    };
    const onMenu = (event: MouseEvent): void => {
      if (held) return event.preventDefault();
      if (own(event)) return;
      event.preventDefault();
      stop();
      ask();
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'ContextMenu' && !(event.key === 'F10' && event.shiftKey)) return;
      if (own(event)) return;
      event.preventDefault();
      ask();
    };
    const onDown = (event: PointerEvent): void => {
      held = false;
      stop();
      if (event.pointerType !== 'touch' || own(event) || partAt(element, button)?.contains(event.target as Node) === true) return;
      from = { x: event.clientX, y: event.clientY };
      timer = setTimeout(() => {
        stop();
        held = true;
        ask();
      }, HOLD);
    };
    const onMove = (event: PointerEvent): void => {
      if (from !== undefined && Math.hypot(event.clientX - from.x, event.clientY - from.y) > SLIP) stop();
    };
    const onClick = (event: MouseEvent): void => {
      if (!held) return;
      held = false;
      event.preventDefault();
      event.stopPropagation();
    };
    element.addEventListener('contextmenu', onMenu);
    element.addEventListener('keydown', onKey);
    element.addEventListener('pointerdown', onDown);
    element.addEventListener('pointermove', onMove);
    element.addEventListener('pointerup', stop);
    element.addEventListener('pointercancel', stop);
    element.addEventListener('click', onClick, true);
    return {
      update(reads) {
        button = reads['button'];
      },
      detach() {
        stop();
        element.removeEventListener('contextmenu', onMenu);
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('pointerdown', onDown);
        element.removeEventListener('pointermove', onMove);
        element.removeEventListener('pointerup', stop);
        element.removeEventListener('pointercancel', stop);
        element.removeEventListener('click', onClick, true);
      },
    };
  },
};
