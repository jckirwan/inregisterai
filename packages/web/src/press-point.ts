/**
 * A press on a button spreads from the point that was pressed, in the brand's `--press-wash`: a share of the button's own words'
 * colour, none by default. This file only says where the press was. The drawing is one rule in `styles.css`, under the words
 * and inside the button's own edge.
 *
 * One listener serves the whole page, parts with a shadow root of their own among it (0051), so a button costs nothing more.
 * A mouse or a pen is answered as it goes down. A finger is answered as it lifts, since a finger that goes down may be
 * scrolling. A press from a keyboard has no point, so it spreads from the middle.
 *
 * Nothing is drawn for a person who asked for less motion or has forced colours, or in a brand with no wash.
 */
export const PRESS_POINT = 'data-ir-press-point';

/** Where the press was, inside the button's edge, as the stylesheet reads it. */
const POINT = '--ir-press-at';

/** Looks an atom gives the buttons placed in it, such as tabs and segments. Their fill is that look's, so no press is drawn on it. */
const RESTYLED = ':is(ir-row, ir-list)[look]:not([look="none"], [look="brand"])';

/** The button that was pressed, when it is drawn as a button and can be pressed. */
function pressedButton(event: Event): HTMLButtonElement | undefined {
  const button = event.composedPath().find((one): one is HTMLButtonElement => (one as Partial<Element>).localName === 'button');
  const block = button?.parentElement;
  if (button === undefined || block?.localName !== 'ir-button' || block.hasAttribute('data-ir-row')) return undefined;
  if (button.disabled || button.getAttribute('aria-disabled') === 'true' || button.getAttribute('role') === 'tab') return undefined;
  if (block.parentElement?.matches(RESTYLED) === true || block.closest('ir-region[look="side"]') !== null) return undefined;
  return button;
}

/** Marks the button with where it was pressed, until the wash has gone. `at` is a point of the window, or nothing for the middle. */
function spread(button: HTMLButtonElement, at?: { readonly x: number; readonly y: number }): void {
  const view = button.ownerDocument.defaultView;
  if (view === null || !view.matchMedia('(prefers-reduced-motion: no-preference) and (forced-colors: none)').matches) return;
  const style = view.getComputedStyle(button);
  // A button that covers its card is no box of its own for the wash to lie in.
  if (style.position === 'static' || !(Number.parseFloat(style.getPropertyValue('--press-wash')) > 0)) return;
  const box = button.getBoundingClientRect();
  // From the inside of the edge, where the wash starts.
  button.style.setProperty(POINT, at === undefined ? '50% 50%' : `${at.x - box.left - button.clientLeft}px ${at.y - box.top - button.clientTop}px`);
  // Pressed again before the last wash has gone, it starts again.
  if (button.hasAttribute(PRESS_POINT)) {
    for (const one of button.getAnimations({ subtree: true })) if ((one as CSSAnimation).animationName === 'ir-press') one.currentTime = 0;
    return;
  }
  button.setAttribute(PRESS_POINT, '');
  const done = (event: AnimationEvent): void => {
    if (event.animationName !== 'ir-press' || event.target !== button) return;
    button.removeEventListener('animationend', done);
    button.removeEventListener('animationcancel', done);
    button.removeAttribute(PRESS_POINT);
    button.style.removeProperty(POINT);
    if (button.getAttribute('style') === '') button.removeAttribute('style');
  };
  button.addEventListener('animationend', done);
  button.addEventListener('animationcancel', done);
}

const watched = new WeakSet<Document>();

/** Starts to follow presses on the page. Asked again, it changes nothing. */
export function watchPresses(doc: Document): void {
  if (watched.has(doc)) return;
  watched.add(doc);
  let finger = false;
  doc.addEventListener(
    'pointerdown',
    event => {
      finger = event.pointerType === 'touch';
      if (finger || event.button !== 0) return;
      const button = pressedButton(event);
      if (button !== undefined) spread(button, { x: event.clientX, y: event.clientY });
    },
    { capture: true, passive: true },
  );
  doc.addEventListener(
    'click',
    event => {
      // Code that clicks is not a person who presses. A press from a keyboard counts no clicks.
      const byKey = event.detail === 0;
      if (!event.isTrusted || !(byKey || finger)) return;
      const button = pressedButton(event);
      if (button !== undefined) spread(button, byKey ? undefined : { x: event.clientX, y: event.clientY });
    },
    { capture: true, passive: true },
  );
}
