/**
 * Focus moved by script after a tap or a click (issue 409). Safari counts such focus as visible, so a window opened with a
 * finger showed the keyboard's ring. Older Safari does not know `focus({ focusVisible: false })`, and a window's own first
 * focus is the browser's, which takes no such option. So what took focus is marked, and `styles.css` draws no ring on it.
 *
 * Only the look changes: focus, the Tab order and what a screen reader is told are the same. The mark goes at any key press
 * and as focus leaves, so the ring is back the moment a keyboard is used (WCAG 2.4.7).
 */
export const QUIET_FOCUS = 'data-ir-focus-quiet';

/** What a person types in shows where the typing goes, however it was reached, as browsers do. */
const TYPED = 'textarea, select, input:not([type=checkbox], [type=radio], [type=button], [type=submit], [type=reset], [type=range], [type=color], [type=file]), [contenteditable]';

interface Used {
  /** Whether the last thing used was a finger, a pen or a mouse. False until one is used. */
  pointer: boolean;
  marked: Element | undefined;
}

const documents = new WeakMap<Document, Used>();

const clear = (used: Used): void => {
  used.marked?.removeAttribute(QUIET_FOCUS);
  used.marked = undefined;
};

/** Starts to follow what a person uses the page with. Asked again, it changes nothing. */
export function watchInput(doc: Document): Used {
  const known = documents.get(doc);
  if (known !== undefined) return known;
  const used: Used = { pointer: false, marked: undefined };
  documents.set(doc, used);
  const byKey = (): void => {
    used.pointer = false;
    clear(used);
  };
  doc.addEventListener('pointerdown', () => void (used.pointer = true), true);
  doc.addEventListener('keydown', byKey, true);
  // A press with no finger or mouse behind it, as from a keyboard or a switch, counts no clicks.
  doc.addEventListener('click', event => void (event.isTrusted && event.detail === 0 && byKey()), true);
  // Going to another tab or app says the same, but the element still has focus and the person comes back to it.
  doc.addEventListener('focusout', () => void (deepFocus(doc) !== used.marked && clear(used)), true);
  return used;
}

/** The element that has focus, looked for inside parts too (0051). */
export function deepFocus(doc: Document): Element | null {
  let at = doc.activeElement;
  while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
  return at;
}

/** Marks what has focus now, when script or the browser moved it there after a tap or a click. */
export function quietFocus(doc: Document): void {
  const used = watchInput(doc);
  if (!used.pointer) return;
  const at = deepFocus(doc);
  if (at === null || at === doc.body || at.matches(TYPED)) return;
  if (used.marked !== at) clear(used);
  used.marked = at;
  at.setAttribute(QUIET_FOCUS, '');
}

/** Carries on from the script in the head of a page a server drew, which marked what it gave focus to (`server/early-press.ts`). */
export function carryQuietFocus(doc: Document, pointer: boolean): void {
  const used = watchInput(doc);
  if (!pointer) return;
  used.pointer = true;
  const at = deepFocus(doc);
  if (at?.hasAttribute(QUIET_FOCUS) === true) used.marked = at;
}

/** Moves focus to an element from code. Any move that may follow a tap or a click goes through here. */
export function moveFocus(to: HTMLElement, options?: FocusOptions): void {
  to.focus(options);
  if (deepFocus(to.ownerDocument) === to) quietFocus(to.ownerDocument);
}
