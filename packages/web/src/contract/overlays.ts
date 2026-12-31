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
 * - **A link inside an overlay goes where it says.** It closes every overlay, and takes no step back, which would undo the
 *   link's move. Nor does closing an overlay after the site has moved on some other way. The entry left behind, between the
 *   two pages, is stepped over, so Back and Forward each move one page. An open popover holding the link closes too.
 * - **Anything can ask whether an overlay is open:** `isOpen`, `opened`, `top`, and `subscribe` for each change.
 * - **A second overlay is refused while one is open**, unless it is marked stacking, such as a confirm on top of an edit
 *   dialog. One that leaves the page usable (`modal` false) refuses none, and holds no scroll (0200). A refused or unknown open is reported, never silent.
 *
 * - **Code names an overlay as a page does.** `open`, `close`, `dismiss` and `isOpen` take the overlay's handle, such as
 *   `menu`, or its whole id. A handle that two overlays share opens neither.
 * - **A move wins.** The history entry of an overlay that was closed is taken back a moment later, so a site that closes an
 *   overlay and moves to another page at once is not moved back.
 *
 * Popovers and menus are not on this stack: the browser's own light-dismiss stack holds them.
 */
import { moveFocus } from '../quiet-focus.ts';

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
  /**
   * The page asks to open an overlay. A second one is refused while one is open, unless it is stacking. Focus goes back to
   * `opener` when it closes, or, left out, to the control that has focus now.
   */
  open(id: string, opener?: HTMLElement | null): OpenAnswer;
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
  /** The number of the history entry it added, or 0 when it added none. */
  readonly entry: number;
}

/** The handle in an id a handle made (`ir-<handle>-<hash>`). */
const handleOf = (id: string): string | undefined => /^ir-(.+)-[0-9a-z]{11}$/.exec(id)?.[1];
const names = (id: string, name: string): boolean => id === name || handleOf(id) === name;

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
  /** The entries left in the history behind a page the site moved to. Each is stepped over when the browser arrives at it. */
  const left = new Set<number>();
  /** The last entry number given. */
  let numbered = 0;
  /** The state of the entry the browser was last seen on, which says which way it then moved. */
  let last: unknown;
  /** Entries of closed overlays not yet taken back, the top one first. */
  let taking: readonly Open[] | undefined;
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
      if (to?.isConnected === true && to.closest('[inert]') === null) moveFocus(to);
    });
  };

  /** An overlay with `modal` false leaves the page usable: it locks no scroll, stops no other from opening and keeps focus where it is. */
  const modeless = (id: string): boolean => known.get(id)?.element?.getAttribute?.('modal') === 'false';

  const lock = (): void => {
    const root = doc?.documentElement;
    if (root === undefined) return;
    const held = stack.some(one => !modeless(one.id));
    if (held && !root.hasAttribute(OVERLAY_OPEN_ATTRIBUTE)) {
      before = root.style.overflow;
      root.style.overflow = 'hidden';
      root.setAttribute(OVERLAY_OPEN_ATTRIBUTE, '');
    } else if (!held && root.hasAttribute(OVERLAY_OPEN_ATTRIBUTE)) {
      root.style.overflow = before ?? '';
      before = undefined;
      root.removeAttribute(OVERLAY_OPEN_ATTRIBUTE);
    }
  };

  const stateNow = (): Readonly<Record<string, unknown>> => {
    const state = win?.history?.state as unknown;
    return typeof state === 'object' && state !== null ? (state as Record<string, unknown>) : {};
  };
  const entryOf = (state: unknown, name: 'irEntry' | 'irUnder'): unknown => (typeof state === 'object' && state !== null ? (state as Record<string, unknown>)[name] : undefined);

  /**
   * Takes the overlays from `index` up off the stack, top first. With `fromBack`, Back already took the top one's entry. With
   * `moving`, a link is taking the browser elsewhere. An entry is taken back only while the browser is still on it: once the
   * site has moved on, a step back would undo that move (0053), so the entry is left and stepped over later.
   */
  const closeFrom = (index: number, fromBack: boolean, moving = false): void => {
    // One that leaves the page usable goes alone: what was opened after it is not on top of it in the same way.
    const gone = stack[index] !== undefined && modeless(stack[index].id) ? stack.splice(index, 1) : stack.splice(index).reverse();
    for (const one of gone) {
      const element = known.get(one.id)?.element;
      const at = doc?.activeElement;
      // A window that left the page usable gives focus back only when it still holds it, or nothing does.
      if (!modeless(one.id) || at === null || at === undefined || at === doc?.body || element?.contains(at) === true) focusBack = one.opener;
    }
    const entries = gone.slice(fromBack ? 1 : 0).filter(one => one.entry > 0);
    const first = entries[0];
    if (first !== undefined && win?.history !== undefined) {
      if (!moving && taking === undefined && stateNow()['irEntry'] === first.entry) {
        taking = entries;
        // A step back asked for now would undo a move the site makes in this same turn, so it waits for the next one.
        setTimeout(takeBack);
      } else if (!moving && taking !== undefined) taking = [...taking, ...entries];
      else for (const one of entries) left.add(one.entry);
    }
    lock();
    changed();
  };

  const takeBack = (): void => {
    const entries = taking;
    taking = undefined;
    const first = entries?.[0];
    if (entries === undefined || first === undefined || win?.history === undefined) return;
    if (stateNow()['irEntry'] === first.entry) {
      ownPops += 1;
      win.history.go(-entries.length);
    } else for (const one of entries) left.add(one.entry);
  };

  const taken = new WeakSet<Event>();
  // A host that hands no event, as a stand-in may, has nothing to mark.
  const mark = (event: unknown): void => void (typeof event === 'object' && event !== null && taken.add(event as Event));
  const onPop = (event: Event): void => {
    const from = last;
    last = win?.history?.state as unknown;
    if (ownPops > 0) {
      ownPops -= 1;
      mark(event);
      return;
    }
    const top = stack[stack.length - 1];
    if (top !== undefined && top.entry > 0) {
      mark(event);
      closeFrom(stack.length - 1, true);
      return;
    }
    // Arrived at an entry left behind: go on the way the browser was going, forward when it came from the page under it.
    const here = entryOf(last, 'irEntry');
    if (typeof here === 'number' && left.has(here)) {
      mark(event);
      if (entryOf(from, 'irUnder') === here) win?.history.forward();
      else win?.history.back();
    }
  };
  win?.addEventListener('popstate', onPop);

  /** A plain press on a link inside the top overlay, or inside an open popover: the person is going somewhere, so it closes. */
  const onClick = (event: MouseEvent): void => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const path = event.composedPath() as Element[];
    const link = path.find(node => node.nodeName === 'A' && node.hasAttribute?.('href')) as HTMLAnchorElement | undefined;
    if (link === undefined || link.hasAttribute('download') || (link.target !== '' && link.target !== '_self')) return;
    if (link.protocol !== 'http:' && link.protocol !== 'https:') return;
    const popovers = path.filter(node => node.nodeType === 1 && node.hasAttribute('popover'));
    const element = known.get(stack[stack.length - 1]?.id ?? '')?.element;
    const inside = element !== undefined && path.includes(element);
    if (!inside && popovers.length === 0) return;
    const href = link.href;
    const moves = href !== doc?.location?.href;
    // After the site's own router has had the click.
    setTimeout(() => {
      for (const one of popovers as HTMLElement[]) if (one.isConnected && one.matches(':popover-open')) one.hidePopover();
      if (inside && stack.length > 0) closeFrom(0, false, moves);
    }, 0);
  };
  // Before anything else hears the click, so the address read above is the one the link was pressed on.
  doc?.addEventListener?.('click', onClick, true);

  /** The open overlay a name means, the top one when several share a handle. */
  const indexOf = (name: string): number => stack.findLastIndex(one => names(one.id, name));

  return {
    register(id, entry = {}) {
      known.set(id, entry);
      return () => {
        if (known.get(id) !== entry) return;
        const at = stack.findIndex(one => one.id === id);
        if (at >= 0) closeFrom(at, false);
        known.delete(id);
      };
    },
    open(name, from) {
      const found = known.has(name) ? [name] : [...known.keys()].filter(one => names(one, name));
      const [id] = found;
      const entry = id === undefined ? undefined : known.get(id);
      if (id === undefined || entry === undefined || found.length > 1) {
        report('unknown', name, found.length > 1 ? `${found.length} overlays have the handle "${name}", so none opens. Give each overlay a handle of its own, or open one by its id.` : `no overlay is registered as "${name}", so it cannot open. Give the overlay a handle, and open it by that handle.`);
        return 'unknown';
      }
      if (stack.some(one => one.id === id)) return 'already';
      const top = stack[stack.length - 1];
      if (top !== undefined && entry.stacking !== true && stack.some(one => !modeless(one.id))) {
        report('refused', id, `"${id}" was asked to open while "${top.id}" is open, and it is not marked stacking. Close "${top.id}" first, or mark "${id}" stacking if it belongs on top, such as a confirm.`);
        return 'refused';
      }
      const focused = doc?.activeElement;
      const opener = from !== undefined ? from : focused !== undefined && focused !== null && focused !== doc?.body && typeof (focused as HTMLElement).focus === 'function' ? (focused as HTMLElement) : null;
      const history = win?.history;
      let number = 0;
      if (history !== undefined) {
        number = numbered = Math.max(numbered + 1, Date.now());
        const { irUnder: _under, ...state } = stateNow();
        const spare = taking?.[0];
        if (spare !== undefined && stateNow()['irEntry'] === spare.entry) {
          // An overlay opened in the same turn as one closed takes over its entry.
          for (const one of taking?.slice(1) ?? []) left.add(one.entry);
          taking = undefined;
          history.replaceState?.({ ...state, irOverlay: id, irEntry: number }, '');
        } else {
          // The entry underneath is marked too, so a later Forward from it is told from a Back to the one above.
          history.replaceState?.({ ...stateNow(), irUnder: number }, '');
          history.pushState({ ...state, irOverlay: id, irEntry: number }, '');
        }
        last = history.state;
      }
      stack.push({ id, opener, entry: number });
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
      const top = stack[stack.length - 1];
      // The top one, or one that leaves the page usable, wherever it is.
      const at = top !== undefined && names(top.id, id) ? stack.length - 1 : stack.findLastIndex(one => names(one.id, id) && modeless(one.id));
      if (dismissed || at < 0) return false;
      dismissed = true;
      closeFrom(at, false);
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
        const at = stack.findIndex(one => one.id === id);
        if (at >= 0) closeFrom(at, false);
        known.delete(id);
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
