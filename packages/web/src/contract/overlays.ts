/**
 * The overlay stack (0053, answer 4): the one owner of which dialogs, drawers and sheets are open. It is UI-only state, and it
 * lives in the core beside the store and the API cache, as the cache does (0023): it knows no framework, and every page drawn
 * on one document shares one stack.
 *
 * Each overlay registers by the id its handle makes (0053, answer 3), so no two copies of a part answer to the same name. The
 * page asks the stack to open one; the overlay asks it to close itself. Neither holds a copy of "open". The stack is the one
 * place for:
 *
 * - **Escape closes only the top overlay.** A dismiss is honoured only for the overlay on top, and only once in one press, so
 *   an Escape that bubbles through two overlays closes one.
 * - **Focus returns in order.** Opening notes the control that had focus. When overlays close, focus goes back to the control
 *   that opened the lowest one closed, once the page has drawn them closed, so it is never sent into an overlay still open.
 * - **The page behind does not scroll**, counted once: the lock goes on as the first overlay opens and comes off as the last
 *   closes, however many are stacked.
 * - **Back closes the top overlay.** Each open overlay adds one history entry; Back pops it and closes the top. An overlay
 *   closed any other way takes its own entry back off, so Back then leaves the page as a person expects.
 * - **Anything can ask whether an overlay is open:** `isOpen`, `opened`, `top`, and `subscribe` for each change.
 * - **A second overlay is refused while one is open**, unless it is marked stacking, such as a confirm on top of an edit
 *   dialog. A refused or unknown open is reported, never silent.
 *
 * Popovers and menus are not on this stack: the browser's own light-dismiss stack holds them.
 */

/** What an overlay tells the stack when it registers. */
export interface OverlayEntry {
  /** May it open on top of another overlay, such as a confirm? Left out, it may not. */
  readonly stacking?: boolean;
  /** The element that shows it. When it leaves the page while open, the stack takes the overlay off. */
  readonly element?: Element;
}

/** What `open` did: opened it, found it open already, refused it because another is open, or found no overlay by that id. */
export type OpenAnswer = 'opened' | 'already' | 'refused' | 'unknown';

/** Something the stack refused or could not find, with the reason in plain words. */
export interface OverlayReport {
  readonly kind: 'refused' | 'unknown';
  readonly id: string;
  readonly message: string;
}

export interface OverlayStack {
  /** An overlay joins the stack, closed, or says again that it is there. Registering twice keeps whether it is open. Returns the way to leave. */
  register(id: string, entry?: OverlayEntry): () => void;
  /** The page asks to open an overlay. A second one is refused while one is open, unless it is stacking. */
  open(id: string): OpenAnswer;
  /** Closes the overlay, and every overlay stacked on top of it. False when it was not open. */
  close(id: string): boolean;
  /** Escape or a press outside, from the overlay itself: closes it only when it is on top, and only once for one press. */
  dismiss(id: string): boolean;
  isOpen(id: string): boolean;
  /** The open overlays, the first opened first. The last one is on top. */
  opened(): readonly string[];
  top(): string | undefined;
  /** Was this `popstate` the stack's own: an overlay closed by Back, or an entry it took back? Then nothing else moved (0073). */
  tookPop(event: Event): boolean;
  /** Hears each change, once its changes are all made. Returns a function that stops the listening. */
  subscribe(listener: () => void): () => void;
  /** Hears each refused or unknown open. With no one listening, it is said on the console. */
  onReport(listener: (report: OverlayReport) => void): () => void;
  /** Takes off every overlay whose element `gone` says has left the page, closing it if it was open. The page drawer calls it after each drawing. */
  prune(gone: (element: Element) => boolean): void;
}

/** Where the stack does its work. Each is left out on a server, and the stack then only keeps its list. */
export interface OverlayHost {
  readonly document?: Document;
  /** The window, for `popstate` and its history. */
  readonly window?: Pick<Window, 'addEventListener' | 'removeEventListener' | 'history'>;
}

/** The mark a page's root carries while any overlay is open, so CSS and anything else can see it. */
export const OVERLAY_OPEN_ATTRIBUTE = 'data-ir-overlay-open';

interface Open {
  readonly id: string;
  /** The control that had focus when it opened. */
  readonly opener: HTMLElement | null;
  /** Whether it added a history entry still there. */
  pushed: boolean;
}

/** One stack, on the host it is given. Tests make their own; a page uses `overlayStack()`. */
export function createOverlayStack(host: OverlayHost = {}): OverlayStack {
  const doc = host.document;
  const win = host.window;
  const known = new Map<string, OverlayEntry>();
  const stack: Open[] = [];
  const listeners = new Set<() => void>();
  const reporters = new Set<(report: OverlayReport) => void>();
  /** Openers to give focus back to once the page has drawn the change: the lowest one closed is last. */
  let focusBack: HTMLElement | null | undefined;
  let queued = false;
  /** Set once a dismiss closed something in this press, until the change is drawn. */
  let dismissed = false;
  /** History entries this stack took back itself, so the `popstate` they cause closes nothing. */
  let ownPops = 0;
  /** The page root's own overflow before the lock, put back when it comes off. */
  let before: string | undefined;

  const report = (kind: OverlayReport['kind'], id: string, message: string): void => {
    if (reporters.size === 0) console.warn(`InRegisterAi: ${message}`);
    for (const listener of reporters) listener({ kind, id, message });
  };

  /** Tells everyone once the changes of this turn are made, then gives focus back, so it lands on a page drawn without the overlay. */
  const changed = (): void => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      dismissed = false;
      for (const listener of [...listeners]) listener();
      const to = focusBack;
      focusBack = undefined;
      if (to?.isConnected === true && to.closest('[inert]') === null) to.focus();
    });
  };

  const lock = (): void => {
    const root = doc?.documentElement;
    if (root === undefined) return;
    if (stack.length > 0 && !root.hasAttribute(OVERLAY_OPEN_ATTRIBUTE)) {
      before = root.style.overflow;
      root.style.overflow = 'hidden';
      root.setAttribute(OVERLAY_OPEN_ATTRIBUTE, '');
    } else if (stack.length === 0 && root.hasAttribute(OVERLAY_OPEN_ATTRIBUTE)) {
      root.style.overflow = before ?? '';
      before = undefined;
      root.removeAttribute(OVERLAY_OPEN_ATTRIBUTE);
    }
  };

  /** Takes the overlays from `index` up off the stack, top first. With `fromBack`, Back already took the top one's entry. */
  const closeFrom = (index: number, fromBack: boolean): void => {
    const gone = stack.splice(index).reverse();
    let pops = 0;
    gone.forEach((one, at) => {
      if (one.pushed && !(fromBack && at === 0)) pops += 1;
      focusBack = one.opener;
    });
    if (pops > 0 && win?.history !== undefined) {
      ownPops += 1;
      win.history.go(-pops);
    }
    lock();
    changed();
  };

  const taken = new WeakSet<Event>();
  // A host that hands no event, as a stand-in may, has nothing to mark.
  const mark = (event: unknown): void => void (typeof event === 'object' && event !== null && taken.add(event as Event));
  const onPop = (event: Event): void => {
    if (ownPops > 0) {
      ownPops -= 1;
      mark(event);
      return;
    }
    const top = stack[stack.length - 1];
    if (top?.pushed === true) {
      mark(event);
      closeFrom(stack.length - 1, true);
    }
  };
  win?.addEventListener('popstate', onPop);

  const indexOf = (id: string): number => stack.findIndex(one => one.id === id);

  return {
    register(id, entry = {}) {
      known.set(id, entry);
      return () => {
        if (known.get(id) !== entry) return;
        known.delete(id);
        const at = indexOf(id);
        if (at >= 0) closeFrom(at, false);
      };
    },
    open(id) {
      const entry = known.get(id);
      if (entry === undefined) {
        report('unknown', id, `no overlay is registered as "${id}", so it cannot open. Give the overlay a handle, and open it by that handle from the page or composition it is in.`);
        return 'unknown';
      }
      if (indexOf(id) >= 0) return 'already';
      const top = stack[stack.length - 1];
      if (top !== undefined && entry.stacking !== true) {
        report('refused', id, `"${id}" was asked to open while "${top.id}" is open, and it is not marked stacking. Close "${top.id}" first, or mark "${id}" stacking if it belongs on top, such as a confirm.`);
        return 'refused';
      }
      const focused = doc?.activeElement;
      const opener = focused !== undefined && focused !== null && focused !== doc?.body && typeof (focused as HTMLElement).focus === 'function' ? (focused as HTMLElement) : null;
      const history = win?.history;
      let pushed = false;
      if (history !== undefined) {
        history.pushState({ ...(typeof history.state === 'object' && history.state !== null ? history.state : {}), irOverlay: id }, '');
        pushed = true;
      }
      stack.push({ id, opener, pushed });
      lock();
      changed();
      return 'opened';
    },
    close(id) {
      const at = indexOf(id);
      if (at < 0) return false;
      closeFrom(at, false);
      return true;
    },
    dismiss(id) {
      if (dismissed || stack[stack.length - 1]?.id !== id) return false;
      dismissed = true;
      closeFrom(stack.length - 1, false);
      return true;
    },
    isOpen: id => indexOf(id) >= 0,
    tookPop: event => taken.has(event),
    opened: () => stack.map(one => one.id),
    top: () => stack[stack.length - 1]?.id,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    onReport(listener) {
      reporters.add(listener);
      return () => void reporters.delete(listener);
    },
    prune(gone) {
      for (const [id, entry] of [...known]) {
        if (entry.element === undefined || !gone(entry.element)) continue;
        known.delete(id);
        const at = indexOf(id);
        if (at >= 0) closeFrom(at, false);
      }
    },
  };
}

const stacks = new WeakMap<object, OverlayStack>();
let serverStack: OverlayStack | undefined;

/** The one overlay stack of this document. On a server, with no document, a stack that only keeps its list. */
export function overlayStack(): OverlayStack {
  const doc = globalThis.document as Document | undefined;
  if (doc === undefined) return (serverStack ??= createOverlayStack());
  let found = stacks.get(doc);
  if (found === undefined) {
    const win = doc.defaultView ?? undefined;
    found = createOverlayStack({ document: doc, ...(win === undefined ? {} : { window: win }) });
    stacks.set(doc, found);
  }
  return found;
}
