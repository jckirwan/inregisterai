/**
 * The browser's half of an early press (issue 410). A page a server drew may carry a small script in its head (`earlyPress`, in
 * `server/early-press.ts`). Until the runtime arrives, it opens and closes the drawn windows whose buttons do nothing else, and
 * remembers the last press of any other atom. This file hands both over as the runtime takes the page, so the overlay stack is
 * once more the one owner of what is open (0053).
 */
import { carryQuietFocus, moveFocus, quietFocus } from './quiet-focus.ts';

/** What the script in the head keeps on `window`, by names as short as it can make them. */
interface EarlyScript {
  /** Whether the last thing used was a finger or a mouse, which `quiet-focus.ts` carries on from. */
  readonly q?: boolean;
  /** The pages the runtime has taken. The script leaves them alone. */
  readonly l: Element[];
  /** The window opened early, the control that opened it, and its id on the overlay stack. */
  d?: HTMLDialogElement | undefined;
  c?: HTMLElement;
  k?: string;
  /** The last press that was only remembered. */
  p?: HTMLElement | undefined;
  /** Lets go of the window opened early, and of the hold on the page's scrolling. It does not close the window. */
  u(): void;
  /** Stops listening. */
  s(): void;
}

const script = (): EarlyScript | undefined => (globalThis as { irEarly?: EarlyScript | undefined }).irEarly;

/** The control that opened each window the stack is about to be told of. */
const openers = new WeakMap<HTMLDialogElement, HTMLElement | null>();

/** Whether a reader opened this window before the runtime arrived, and the overlay stack has not said yet whether it stays. */
export const openedEarly = (dialog: HTMLDialogElement): boolean => openers.has(dialog) || script()?.d === dialog;

/** The control that opened a window early, asked once, as its overlay takes it over. */
export function earlyOpener(dialog: HTMLDialogElement): HTMLElement | null {
  const opener = openers.get(dialog) ?? null;
  openers.delete(dialog);
  return opener;
}

/** Whether a node is in an element, or in the shadow root of a part inside it. */
const within = (node: Node | null | undefined, root: Element): boolean => node !== null && node !== undefined && (root.contains(node) || within((node.getRootNode() as Partial<ShadowRoot>).host, root));

/** The element with focus, in whichever shadow root holds it. */
function focused(): HTMLElement | null {
  let at = document.activeElement;
  while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
  return at instanceof HTMLElement && at !== document.body ? at : null;
}

/** Puts focus back on what had it. An atom that drew its control again as it woke gives it to the new one. */
function refocus(had: HTMLElement, atom: Element | null): void {
  if (had.isConnected) {
    if (!had.matches(':focus')) moveFocus(had, { preventScroll: true });
    return;
  }
  const again = atom?.isConnected === true ? atom.querySelector<HTMLElement>('input, select, textarea, button, a[href]') : null;
  if (again !== null) moveFocus(again, { preventScroll: true });
}

/** What a reader did on a server's page before the runtime, read before the page is drawn. */
export interface EarlyPresses {
  /** Hands it all over, once the page is drawn. `taken` says of each page a server drew whether the runtime has it. */
  handOver(open: (id: string, opener: HTMLElement | null) => boolean, taken: (page: Element) => boolean): void;
}

/** Nothing on a page that has no such script. */
export function earlyPresses(target: HTMLElement): EarlyPresses | undefined {
  const early = script();
  if (early === undefined) return undefined;
  const dialog = early.d !== undefined && within(early.d, target) ? early.d : undefined;
  const wasOpen = dialog?.open === true;
  const press = within(early.p, target) ? early.p : undefined;
  const had = wasOpen ? focused() : null;
  const atom = had?.closest('[data-ir-made]') ?? null;
  return {
    handOver(open, taken) {
      early.l.push(target);
      carryQuietFocus(document, early.q === true);
      if (dialog !== undefined) {
        const { c: control, k: id = '' } = early;
        const opener = control?.isConnected === true ? control : null;
        early.u();
        // Closed again before now, it stays closed.
        if (wasOpen) {
          // The page was drawn fresh when the server's could not be adopted. The window is then a new one, and opens as any does.
          const same = dialog.isConnected;
          if (same) {
            openers.set(dialog, opener);
            if (!dialog.matches(':modal')) showAgain(dialog, opener);
          }
          if (open(id, opener)) {
            if (same && had !== null && within(had.isConnected ? had : atom, dialog)) refocus(had, atom);
          } else if (same) {
            openers.delete(dialog);
            dialog.close();
          }
        }
      }
      if (press !== undefined) {
        early.p = undefined;
        // After the page has drawn the window above, and as a press by hand would come: with nothing being drawn.
        setTimeout(() => {
          // Only what a person could still press: not in a window closed since, which may be seen going, nor disabled by now.
          if (press.isConnected && press.closest('[aria-disabled=true], [inert], dialog:not([open])') === null && shown(press)) press.click();
        });
      }
      endEarly(taken);
    },
  };
}

/** Whether it can be seen, as far as this browser can say: older ones have no `checkVisibility`. */
const shown = (element: Element & { checkVisibility?: () => boolean }): boolean => element.checkVisibility?.() ?? true;

/**
 * Ends the script once every page a server drew is taken or gone. A window opened early on a page that was replaced, and so never
 * taken, lets go of the page's scrolling.
 */
export function endEarly(taken: (page: Element) => boolean): void {
  const early = script();
  if (early === undefined) return;
  if (early.d?.isConnected === false) early.u();
  if (![...document.querySelectorAll('[data-ir-page]')].every(taken)) return;
  early.s();
  Reflect.deleteProperty(globalThis, 'irEarly');
}

/**
 * Shows a window as modal again after it was moved, which took it out of the browser's top layer, at once and with no motion.
 * The control is focused first, so the browser itself gives focus back there when the window closes.
 */
function showAgain(dialog: HTMLDialogElement, control: HTMLElement | null): void {
  dialog.removeAttribute('open');
  control?.focus({ preventScroll: true });
  dialog.showModal();
  quietFocus(document);
  for (const motion of dialog.getAnimations({ subtree: true })) motion.finish();
}

/** The shadow roots of the parts inside an element. */
const partsIn = (root: Element): ShadowRoot[] => [...root.querySelectorAll('[data-ir-part]')].flatMap(one => one.shadowRoot ?? []);

/** The entrances under way in a page or in the shadow root of a part. */
const entrancesIn = (root: Element | ShadowRoot): Animation[] =>
  (root instanceof ShadowRoot ? root.getAnimations() : root.getAnimations({ subtree: true }))
    .filter(({ effect }) => effect instanceof KeyframeEffect && effect.pseudoElement === null && effect.target?.hasAttribute('data-ir-enter') === true);

/** Whether a part still waits for a stylesheet of its own. */
const waits = (part: ShadowRoot): boolean => [...part.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].some(link => link.sheet === null);

/** How long a part's stylesheet is waited for, in milliseconds. One that fails to load never comes. */
const LONGEST_WAIT = 5_000;

/**
 * Lets the entrances of a page that was moved go on from where they were. A browser starts them all again on what `append` moved,
 * and Chromium does so after `moveBefore` too when the new holder has no styles yet, so a page already read would arrive a second
 * time (issue 412).
 *
 * They began with the first paint, so the clock says how far they have come. Nothing is read from the page before the move: to
 * read an animation settles every style, and the whole sheets have often just come in, so that would be a second full pass on a
 * slow phone. The next frame settles them in any case, and this runs in it, before anything is painted.
 *
 * A browser with no `moveBefore` loads a part's own stylesheets again, and the part's entrances start only once they are in. So
 * such a part is looked at in each frame until then, again before the frame is painted.
 */
function carryOnEntrances(page: Element): void {
  const began = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0;
  const moved = performance.now();
  let waiting = partsIn(page).filter(waits);
  const carry = (roots: readonly (Element | ShadowRoot)[]): void =>
    void requestAnimationFrame(now => {
      for (const entrance of roots.flatMap(entrancesIn)) {
        const end = Number(entrance.effect?.getComputedTiming().endTime ?? 0);
        entrance.currentTime = Math.min(end, now - began);
      }
      const late = waiting.filter(part => part.isConnected);
      // Asked after the entrances are carried on: one whose stylesheet came since is looked at once more.
      waiting = late.filter(waits);
      if (late.length > 0 && now - moved < LONGEST_WAIT) carry(late);
    });
  carry([page, ...partsIn(page)]);
}

/** The marks the page's own element carries, which the runtime reads or a reader would see go. */
const PAGE_MARKS = ['data-ir-canvas', 'lang', 'data-ir-locale', 'dir'] as const;

/**
 * Moves a page a server drew into another element, such as an `ir-page` a framework made, for the runtime to adopt there. Call it
 * before the page is drawn there: put `to` on the page, call this, then set its `contract`, all in one turn. A window opened
 * early stays open, with its focus and its scroll. An entrance that has played stays played. Nothing moves twice, and nothing is
 * drawn.
 */
export function moveDrawnPage(from: Element, to: Element): void {
  const early = script();
  const dialog = early?.d?.open === true && within(early.d, from) ? early.d : undefined;
  const active = focused();
  const had = active !== null && within(active, from) ? active : null;
  // Read before the move: a node taken out of the page loses its scroll.
  const scrolled = dialog === undefined ? [] : [dialog, ...dialog.querySelectorAll('*')].filter(one => one.scrollTop !== 0 || one.scrollLeft !== 0).map(one => ({ one, top: one.scrollTop, left: one.scrollLeft }));

  const page = from.getAttribute('data-ir-page');
  if (page !== null) {
    to.setAttribute('data-ir-page', page);
    from.removeAttribute('data-ir-page');
  }
  for (const name of PAGE_MARKS) {
    const value = from.getAttribute(name);
    if (value !== null && !to.hasAttribute(name)) to.setAttribute(name, value);
  }
  to.classList.add(...from.classList);
  // The page's classes give it at least a screen of height. Left on the emptied holder, they would hold that room until it goes,
  // and the browser would then move the scroll by as much.
  from.removeAttribute('class');

  const holder = to as Element & { moveBefore?: (node: Node, before: Node | null) => void };
  const whole = from.isConnected && to.isConnected && typeof holder.moveBefore === 'function';
  for (const node of [...from.childNodes]) {
    if (whole) holder.moveBefore?.(node, null);
    else to.append(node);
  }
  if (!to.isConnected) return;
  if (dialog !== undefined && !dialog.matches(':modal')) {
    showAgain(dialog, early?.c ?? null);
    for (const { one, top, left } of scrolled) one.scrollTo({ top, left, behavior: 'instant' });
  }
  carryOnEntrances(to);
  if (had !== null && !had.matches(':focus')) moveFocus(had, { preventScroll: true });
}
