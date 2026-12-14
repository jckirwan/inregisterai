import { truth, type Behaviour } from './behaviour.ts';

/**
 * `focus-restore`: notes the control that had focus when `active` turns true, and puts focus back there when it turns
 * false, if that control is still on the page. It follows the last focus outside the atom too, so a behaviour before it
 * that moved focus inside first changes nothing.
 */
export const behaviour: Behaviour = {
  name: 'focus-restore',
  attach({ element }) {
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
