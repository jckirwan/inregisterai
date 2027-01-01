import { holdsFocus, rootOf } from '../blocks/root.ts';
import { deepFocus, moveFocus } from '../quiet-focus.ts';
import { atSpot, heldBefore, spotOf, type Spot } from '../render/keep-focus.ts';
import { markedFirst, partAt, tabbable, truth, type Behaviour } from './behaviour.ts';

/**
 * `focus-restore`: notes the control that had focus when `active` turns true, and puts focus back there when it turns
 * false, if that control is still on the page and focus has not moved on to something else outside the atom. It follows the last focus outside the atom too, so a behaviour before it
 * that moved focus inside first changes nothing. With `into`, it also moves focus into the atom when `active` turns true:
 * to the part `to` points at (the one stop of a grid or list in it, such as the picked day of a calendar, else the part's own
 * control, else the first thing to press), else to the atom's control
 * when it can take focus (a panel that is a dialog), else to the first thing inside to press.
 *
 * With `giveback` false it only moves focus in: nothing is put back.
 *
 * With `back`, focus goes to that part instead of to the control that had it. A node in the atom marked `focusfirst` is where
 * `into` goes when no `to` is given. A press that closes the atom moves focus itself once it ends, so focus is put back after.
 *
 * The atom may leave the page while it is active, as a card shown by `when` does: focus that was in it goes back then. A
 * control that was hidden while the atom was active, and drawn again, is known by its place.
 */
export const behaviour: Behaviour = {
  name: 'focus-restore',
  attach(context) {
    const { element } = context;
    let active = false;
    /** Whether focus is given back at all: a part may only want it to come in. */
    let keeps = true;
    /** The id of the part `back` names, kept for an atom that leaves the page while it is active. */
    let named: unknown;
    let back: HTMLElement | null = null;
    /** Where `back` stood, noted while it was known, since it may be gone by the time focus goes back. */
    let spot: Spot | undefined;
    let lastOutside: HTMLElement | null = null;
    /** Whether the focus last seen was in the atom: the browser says nothing when what holds focus is taken off the page. */
    let inside = false;
    const doc = element.ownerDocument;
    const onFocusIn = (event: FocusEvent): void => {
      // The path starts at what took focus, where the target the document sees is the host of the part it is in (0051).
      const [to] = event.composedPath();
      inside = event.composedPath().includes(element);
      if (to instanceof HTMLElement && !inside) lastOutside = to;
      // A box a resting pointer opened noted nothing: it goes back to where focus came into it from.
      const from = event.relatedTarget;
      if (active && inside && back === null && from instanceof HTMLElement && !element.contains(from)) {
        back = from;
        spot = spotOf(from);
      }
    };
    doc.addEventListener('focusin', onFocusIn, true);
    /** Whether a mouse, pen or finger is down: the browser moves focus as the press goes on, after what closed on it has closed. */
    let pressing = false;
    const view = doc.defaultView;
    const onDown = (): void => void (pressing = true);
    const onUp = (): void => void (pressing = false);
    view?.addEventListener('pointerdown', onDown, true);
    view?.addEventListener('pointerup', onUp, true);
    view?.addEventListener('pointercancel', onUp, true);
    view?.addEventListener('keydown', onUp, true);
    const afterPress = (run: () => void): void => {
      if (!pressing || view === null) return run();
      const done = (): void => {
        view.removeEventListener('pointerup', done, true);
        view.removeEventListener('pointercancel', done, true);
        setTimeout(run, 0);
      };
      view.addEventListener('pointerup', done, true);
      view.addEventListener('pointercancel', done, true);
    };
    /** The atom's own part, once it is in one: the document is not told of focus that moves inside a part. */
    let part: ShadowRoot | undefined;
    const lost = (): boolean => {
      const at = deepFocus(doc);
      return at === null || at === doc.body || holdsFocus(element);
    };
    /** The noted control, or the one drawn in its place since. */
    const found = (to: HTMLElement | null, was: Spot | undefined): HTMLElement | undefined => {
      if (to?.isConnected === true && to.closest('[inert]') === null) return to;
      return was === undefined ? undefined : atSpot(doc, was);
    };
    return {
      update(reads) {
        const now = truth(reads['active']);
        keeps = reads['giveback'] !== false;
        named = reads['back'];
        const root = rootOf(element);
        if (part === undefined && 'host' in root) {
          part = root;
          part.addEventListener('focusin', onFocusIn as EventListener, true);
        }
        if (now && !active) {
          const focused = deepFocus(doc);
          // What had focus before the walk that opened this, when that walk took it off the page.
          const before = heldBefore.get(doc);
          // Focus may be inside already, as `trap-focus` written first moves it as the atom is drawn. What had it before the
          // walk stands. When that has gone, such as a tour's last step, the focus seen since is the one to go back to.
          const was = before instanceof HTMLElement && before !== doc.body && !element.contains(before) ? before : null;
          const earlier = was !== null && (was.isConnected || lastOutside?.isConnected !== true) ? was : lastOutside;
          back = focused instanceof HTMLElement && focused !== doc.body && !holdsFocus(element) ? focused : earlier;
          const rested = element.hasAttribute('data-ir-rested');
          if (rested) back = null;
          spot = back === null ? undefined : spotOf(back);
          if (truth(reads['into']) && !rested) {
            // Once every behaviour on the atom has run, so the atom is shown and placed before focus goes in.
            queueMicrotask(() => {
              if (element.hidden || holdsFocus(element)) return;
              const aim = partAt(element, reads['to']);
              const stops = aim === null ? [] : tabbable(aim);
              // A grid or a list that holds one stop for the Tab key keeps it on what a person came for, such as the picked day.
              // Else a part that is an atom is aimed at its own control, such as a field's input, not a button placed beside it.
              const own = aim === null ? undefined : context.controlOf(aim);
              const marked = aim === null ? markedFirst(element) : undefined;
              if (marked !== undefined) return moveFocus(marked);
              const first = stops.find(one => one.getAttribute('tabindex') === '0') ?? stops.find(one => one === own) ?? stops[0];
              if (first !== undefined) return moveFocus(first);
              const control = context.control();
              const into = control.hasAttribute('tabindex') ? control : tabbable(control)[0];
              if (into !== undefined) moveFocus(into);
            });
          }
        }
        if (!now && active && reads['giveback'] !== false) {
          const chosen = partAt(element, reads['back']);
          const to = chosen === null ? back : (tabbable(chosen)[0] ?? context.controlOf(chosen));
          const was = chosen === null ? spot : undefined;
          back = null;
          // After every behaviour on the atom has run, and after a modal window has closed, so focus can leave it.
          queueMicrotask(() =>
            afterPress(() => {
              // A person who has already moved on, past the atom, keeps their place.
              if (!lost() && deepFocus(doc) !== to && !(chosen !== null && deepFocus(doc) === back)) return;
              const aim = found(to, was);
              if (aim !== undefined) moveFocus(aim);
            }),
          );
        }
        active = now;
      },
      leaving() {
        // At once, before the page looks for the nearest place for a focus that was lost.
        if (!keeps || !active || !inside || !lost()) return;
        const chosen = partAt(doc.documentElement, named);
        const aim = chosen === null ? found(back, spot) : (tabbable(chosen)[0] ?? context.controlOf(chosen));
        if (aim !== undefined) moveFocus(aim);
      },
      detach() {
        doc.removeEventListener('focusin', onFocusIn, true);
        view?.removeEventListener('pointerdown', onDown, true);
        view?.removeEventListener('pointerup', onUp, true);
        view?.removeEventListener('pointercancel', onUp, true);
        view?.removeEventListener('keydown', onUp, true);
        part?.removeEventListener('focusin', onFocusIn as EventListener, true);
      },
    };
  },
};
