import { partAt, text, type Behaviour } from './behaviour.ts';

const SIDES = ['below', 'above', 'start', 'end'] as const;
type Side = (typeof SIDES)[number];

/** Where it lines up along the part: with its reading start, its middle, or its reading end. */
const ALIGNS = ['start', 'center', 'end'] as const;
type Align = (typeof ALIGNS)[number];

/** The distance between it and the part, by the brand setting that names it. Anything else is the second space step. */
const DISTANCES: Readonly<Record<string, string>> = { tip: '--tip-offset', panel: '--panel-offset' };

/** The other side, for when the side asked for has no room. */
const OTHER: Readonly<Record<Side, Side>> = { below: 'above', above: 'below', start: 'end', end: 'start' };

/** A length the brand sets, such as `0.5rem`, in pixels. */
function pixels(element: Element, setting: string): number {
  const value = getComputedStyle(element).getPropertyValue(setting).trim();
  const amount = Number.parseFloat(value);
  if (!Number.isFinite(amount)) return 0;
  if (value.endsWith('rem')) return amount * (Number.parseFloat(getComputedStyle(element.ownerDocument.documentElement).fontSize) || 16);
  return amount;
}

/**
 * `anchor-position`: places the atom beside the part `anchor` points at, on `side` (below unless said), and keeps it on the
 * screen: with no room on that side it takes the other, and along the edge it slides back in. It lines up with the part's start
 * unless `align` says its middle or its end. The gap between them is the brand's `space-2`, or its `--tip-offset` with `gap` tip and
 * its `--panel-offset` with `gap` panel. As it opens beside a button that opens it, that button is scrolled into view if any of
 * it is out of sight. With `samewidth` it is as wide as the part. `space` is a gap by a step of the space scale, `arrow` draws a small arrow that points at the part, and `atpointer` places it beside where the mouse or finger asked for it. It follows the part while the page scrolls or the screen changes size, and lets go when `active` is false.
 */
export const behaviour: Behaviour = {
  name: 'anchor-position',
  attach(context) {
    const { element } = context;
    const view = element.ownerDocument.defaultView;
    let anchorId: unknown;
    /** The part, by its id, or the element itself from an atom that places its own box (0103). */
    const beside = (): HTMLElement | null => (anchorId instanceof HTMLElement ? anchorId : partAt(element, anchorId));
    let side: Side = 'below';
    let active = true;
    let sameWidth = false;
    let align: Align = 'start';
    let distance = '';
    /** A step of the space scale, which wins over `gap`. */
    let spaced = '';
    let arrow = false;
    /** Where the mouse or finger was when it asked, for a panel that opens at the pointer. Nothing after a key. */
    let point: { x: number; y: number } | undefined;
    let atPointer = false;
    const onPoint = (event: PointerEvent | MouseEvent): void => {
      // Once it is shown it stays put, so the pointer can reach it (1.4.13). A press on its own button places it there.
      if (atPointer && !(active && was === true) && !(event.target instanceof Node && beside()?.contains(event.target) === true && event.type === 'pointerdown')) point = { x: event.clientX, y: event.clientY };
      else if (event.type === 'pointerdown' && !(event.target instanceof Node && element.contains(event.target))) point = undefined;
    };
    const onKeyed = (): void => void (point = undefined);
    let listening = false;
    const listen = (on: boolean): void => {
      if (on === listening) return;
      listening = on;
      const doc = element.ownerDocument;
      const change = on ? doc.addEventListener.bind(doc) : doc.removeEventListener.bind(doc);
      for (const name of ['pointerdown', 'pointermove', 'contextmenu']) change(name, onPoint as EventListener, true);
      change('keydown', onKeyed, true);
    };
    /**
     * While placed, the atom is in the browser's top layer where the browser has one (`popover="manual"`), so nothing on the
     * page clips it or draws over it, whatever it sits inside. Putting it away stays with the behaviours beside it.
     */
    let lifted = false;
    const layer = (on: boolean): void => {
      if (typeof element.showPopover !== 'function' || on === lifted || (on && !element.isConnected)) return;
      if (on && !element.hasAttribute('popover')) element.setAttribute('popover', 'manual');
      try {
        if (on) element.showPopover();
        else element.hidePopover();
        lifted = on;
      } catch {
        // Already shown or hidden by the browser: nothing to change.
        lifted = on;
      }
    };
    /**
     * Sets how it is placed, as important. A card holds its own `position` in the atoms' stylesheet, and that stylesheet is
     * important on a site, so a plain inline value would lose to it and the atom would scroll away with the page (issue 361).
     */
    const hold = (name: string, value: string): void => element.style.setProperty(name, value, 'important');
    /** Whether it was placed the last time, so a change to open is told from a page drawn already open. Undefined before the first. */
    let was: boolean | undefined;
    /**
     * As it opens beside a button that opens it (one that says it is expanded), brings that button wholly into view where it
     * can be. A button in view moves nothing, and the scroll is never animated, so it suits a person who asked for less motion.
     */
    const reveal = (): void => {
      const anchor = beside();
      if (anchor === null) return;
      const button = context.controlOf(anchor);
      if (button.getAttribute('aria-expanded') !== 'true' || typeof button.scrollIntoView !== 'function') return;
      button.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    };
    const place = (): void => {
      const anchor = beside();
      if (!active || anchor === null || view === null) {
        layer(false);
        // Never placed, as a menu that starts closed: there is nothing to let go of. Asking for its animations has the browser
        // style and lay out the page, once for each menu, in the turn that first draws it (issue 445).
        if (element.style.getPropertyValue('position') === '') return;
        const letGo = (): void => {
          if (active && anchor !== null) return;
          for (const name of ['position', 'top', 'left', 'right', 'bottom', 'margin', 'width', 'max-height', 'overflow-y', 'overscroll-behavior', '--ir-arrow-at']) element.style.removeProperty(name);
          delete element.dataset.irSide;
          delete element.dataset.irArrow;
        };
        // A box fading out keeps its place until the fade ends, so it does not jump to the corner of the screen while it goes.
        const fading = typeof element.getAnimations === 'function' ? element.getAnimations({ subtree: false }) : [];
        if (fading.length === 0) letGo();
        else void Promise.allSettled(fading.map(one => one.finished)).then(letGo);
        return;
      }
      layer(!element.hidden);
      hold('position', 'fixed');
      hold('margin', '0');
      hold('right', 'auto');
      hold('bottom', 'auto');
      // As wide as the part it sits beside, such as a list of choices under its field.
      if (sameWidth) hold('width', `${Math.round(anchor.getBoundingClientRect().width)}px`);
      else element.style.removeProperty('width');
      const room = { width: view.innerWidth, height: view.innerHeight };
      // At the pointer it sits beside a point, and there is no part to draw an arrow to.
      const at = atPointer && point !== undefined ? new DOMRect(point.x, point.y, 0, 0) : anchor.getBoundingClientRect();
      // Never taller than the window: one that would be scrolls inside itself, so none of it is out of reach, at any zoom (WCAG 1.4.10).
      element.style.removeProperty('max-height');
      element.style.removeProperty('overflow-y');
      element.style.removeProperty('overscroll-behavior');
      const natural = element.getBoundingClientRect();
      if (natural.height > room.height) {
        hold('max-height', `${room.height}px`);
        hold('overflow-y', 'auto');
        hold('overscroll-behavior', 'contain');
      }
      const own = { width: natural.width, height: Math.min(natural.height, room.height) };
      const gap = pixels(element, spaced !== '' ? `--space-${spaced}` : (DISTANCES[distance] ?? '--space-2'));
      const backwards = context.rightToLeft();
      // Start and end are the reading sides: in a language read right to left, start is on the right.
      const physical = (wanted: Side): Side => (wanted === 'start' || wanted === 'end') && backwards ? OTHER[wanted] : wanted;
      // Along the part: its start, its middle or its end, the start being the right in a language read right to left.
      const along = (from: number, size: number, length: number): number => {
        if (align === 'center') return from + size / 2 - length / 2;
        return (align === 'end') === backwards ? from : from + size - length;
      };
      const spot = (wanted: Side): { top: number; left: number } => {
        const on = physical(wanted);
        const flatLeft = along(at.left, at.width, own.width);
        const sideTop = align === 'center' ? at.top + at.height / 2 - own.height / 2 : align === 'end' ? at.top + at.height - own.height : at.top;
        if (on === 'below') return { top: at.bottom + gap, left: flatLeft };
        if (on === 'above') return { top: at.top - gap - own.height, left: flatLeft };
        if (on === 'start') return { top: sideTop, left: at.left - gap - own.width };
        return { top: sideTop, left: at.right + gap };
      };
      const fits = (where: { top: number; left: number }): boolean => where.top >= 0 && where.left >= 0 && where.top + own.height <= room.height && where.left + own.width <= room.width;
      let where = spot(side);
      let used: Side = side;
      if (!fits(where) && fits(spot(OTHER[side]))) {
        where = spot(OTHER[side]);
        used = OTHER[side];
      }
      // Never off an edge: slid back inside, the top and the start edge winning on a screen too small for it.
      const left = Math.max(0, Math.min(where.left, room.width - own.width));
      const top = Math.max(0, Math.min(where.top, room.height - own.height));
      hold('left', `${Math.round(left)}px`);
      hold('top', `${Math.round(top)}px`);
      // Where the atom sits, and where the part's middle falls along it, so a tip can draw an arrow that points at the part (the brand's --tip-arrow-size).
      const physicalUsed = physical(used);
      element.dataset.irSide = used;
      const points = arrow && !(atPointer && point !== undefined);
      element.toggleAttribute('data-ir-arrow', points);
      // The arrow of a tip is what a pointed panel draws too.
      if (points) element.classList.add('ir:ir-tip-arrow');
      const flat = physicalUsed === 'above' || physicalUsed === 'below';
      // Measured from the reading start, so the arrow lands right in a language read right to left too.
      const from = flat ? (backwards ? left + own.width - (at.left + at.width / 2) : at.left + at.width / 2 - left) : at.top + at.height / 2 - top;
      element.style.setProperty('--ir-arrow-at', `${Math.round(Math.max(0, Math.min(from, flat ? own.width : own.height)))}px`);
    };
    const follow = (): void => place();
    view?.addEventListener('scroll', follow, { capture: true, passive: true });
    view?.addEventListener('resize', follow, { passive: true });
    return {
      update(reads) {
        anchorId = reads['anchor'];
        const wanted = text(reads['side']);
        side = (SIDES as readonly string[]).includes(wanted) ? (wanted as Side) : 'below';
        active = reads['active'] !== false;
        sameWidth = reads['samewidth'] === true;
        const lined = text(reads['align']);
        align = (ALIGNS as readonly string[]).includes(lined) ? (lined as Align) : 'start';
        distance = text(reads['gap']);
        spaced = text(reads['space']);
        arrow = reads['arrow'] === true;
        atPointer = reads['atpointer'] === true;
        listen(atPointer);
        // Before it is placed, so it is placed beside where the button ends up.
        if (active && was === false) reveal();
        was = active;
        place();
      },
      detach() {
        layer(false);
        listen(false);
        view?.removeEventListener('scroll', follow, { capture: true });
        view?.removeEventListener('resize', follow);
      },
    };
  },
};
