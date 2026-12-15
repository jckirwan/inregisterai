import { tabbable, truth, type Behaviour } from './behaviour.ts';

/**
 * `focus-restore`: notes the control that had focus when `active` turns true, and puts focus back there when it turns
 * false, if that control is still on the page. It follows the last focus outside the atom too, so a behaviour before it
 * that moved focus inside first changes nothing. With `into`, it also moves focus into the atom when `active` turns true:
 * to the atom's control when it can take focus (a panel that is a dialog), else to the first thing inside to press.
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
              const control = context.control();
              (control.hasAttribute('tabindex') ? control : tabbable(control)[0])?.focus();
            });
          }
        }
        if (!now && active) {
          const to = back;
          back = null;
          // After every behaviour on the atom has run, and after a modal window has closed, so focus can leave it.
          queueMicrotask(() => {
            if (to?.isConnected === true && to.closest('[inert]') === null) to.focus();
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
