import { holdsFocus, rootOf } from '../blocks/root.ts';
import { deepFocus, moveFocus } from '../quiet-focus.ts';
import { partAt, tabbable, truth, type Behaviour } from './behaviour.ts';

/**
 * `focus-restore`: notes the control that had focus when `active` turns true, and puts focus back there when it turns
 * false, if that control is still on the page and focus has not moved on to something else outside the atom. It follows the last focus outside the atom too, so a behaviour before it
 * that moved focus inside first changes nothing. With `into`, it also moves focus into the atom when `active` turns true:
 * to the part `to` points at (the one stop of a grid or list in it, such as the picked day of a calendar, or the first thing
 * to press), else to the atom's control
 * when it can take focus (a panel that is a dialog), else to the first thing inside to press.
 */
export const behaviour: Behaviour = {
  name: 'focus-restore',
  attach(context) {
    const { element } = context;
    let active = false;
    let back: HTMLElement | null = null;
    let lastOutside: HTMLElement | null = null;
    const doc = element.ownerDocument;
    const onFocusIn = (event: FocusEvent): void => {
      // The path starts at what took focus, where the target the document sees is the host of the part it is in (0051).
      const [to] = event.composedPath();
      if (to instanceof HTMLElement && !event.composedPath().includes(element)) lastOutside = to;
    };
    doc.addEventListener('focusin', onFocusIn, true);
    /** The atom's own part, once it is in one: the document is not told of focus that moves inside a part. */
    let part: ShadowRoot | undefined;
    return {
      update(reads) {
        const now = truth(reads['active']);
        const root = rootOf(element);
        if (part === undefined && 'host' in root) {
          part = root;
          part.addEventListener('focusin', onFocusIn as EventListener, true);
        }
        if (now && !active) {
          const focused = deepFocus(doc);
          back = focused instanceof HTMLElement && focused !== doc.body && !holdsFocus(element) ? focused : lastOutside;
          if (truth(reads['into'])) {
            // Once every behaviour on the atom has run, so the atom is shown and placed before focus goes in.
            queueMicrotask(() => {
              if (element.hidden || holdsFocus(element)) return;
              const aim = partAt(element, reads['to']);
              const stops = aim === null ? [] : tabbable(aim);
              // A grid or a list that holds one stop for the Tab key keeps it on what a person came for, such as the picked day.
              const first = stops.find(one => one.getAttribute('tabindex') === '0') ?? stops[0];
              if (first !== undefined) return moveFocus(first);
              const control = context.control();
              const into = control.hasAttribute('tabindex') ? control : tabbable(control)[0];
              if (into !== undefined) moveFocus(into);
            });
          }
        }
        if (!now && active) {
          const to = back;
          back = null;
          // After every behaviour on the atom has run, and after a modal window has closed, so focus can leave it.
          queueMicrotask(() => {
            // A person who has already moved on, past the atom, keeps their place.
            const at = deepFocus(doc);
            if (at !== null && at !== doc.body && at !== to && !holdsFocus(element)) return;
            if (to?.isConnected === true && to.closest('[inert]') === null) moveFocus(to);
          });
        }
        active = now;
      },
      detach() {
        doc.removeEventListener('focusin', onFocusIn, true);
        part?.removeEventListener('focusin', onFocusIn as EventListener, true);
      },
    };
  },
};
