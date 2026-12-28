import { moveFocus } from '../quiet-focus.ts';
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
      if (event.target instanceof HTMLElement && !element.contains(event.target)) lastOutside = event.target;
    };
    doc.addEventListener('focusin', onFocusIn, true);
    return {
      update(reads) {
        const now = truth(reads['active']);
        if (now && !active) {
          const focused = doc.activeElement;
          back = focused instanceof HTMLElement && focused !== doc.body && !element.contains(focused) ? focused : lastOutside;
          if (truth(reads['into'])) {
            // Once every behaviour on the atom has run, so the atom is shown and placed before focus goes in.
            queueMicrotask(() => {
              if (element.hidden || element.contains(doc.activeElement)) return;
              const part = partAt(element, reads['to']);
              const stops = part === null ? [] : tabbable(part);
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
            const at = doc.activeElement;
            if (at !== null && at !== doc.body && at !== to && !element.contains(at)) return;
            if (to?.isConnected === true && to.closest('[inert]') === null) moveFocus(to);
          });
        }
        active = now;
      },
      detach() {
        doc.removeEventListener('focusin', onFocusIn, true);
      },
    };
  },
};
