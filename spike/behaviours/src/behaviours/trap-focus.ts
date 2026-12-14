import card from '../../cards/trap-focus.json' with { type: 'json' };
import { tabbable, type Behaviour, type BehaviourCard } from '../behaviour.ts';

const dialogIn = (element: HTMLElement): HTMLDialogElement | null => (element instanceof HTMLDialogElement ? element : element.querySelector('dialog'));

/** Marks every sibling of the element and of each of its parents inert, up to the body. Hands back what it marked. */
function inertOutside(element: HTMLElement): HTMLElement[] {
  const marked: HTMLElement[] = [];
  for (let at: HTMLElement | null = element; at !== null && at !== document.body; at = at.parentElement) {
    for (const sibling of at.parentElement?.children ?? []) {
      if (sibling === at || !(sibling instanceof HTMLElement) || sibling.inert) continue;
      sibling.inert = true;
      marked.push(sibling);
    }
  }
  return marked;
}

export const trapFocus: Behaviour = {
  card: card as BehaviourCard,
  attach({ element }) {
    let on = false;
    let marked: HTMLElement[] = [];

    // The browser's modal dialog keeps focus in the page, but Tab from the last control leaves for the browser's own controls. This
    // wraps it, so Tab and Shift+Tab go round inside. The coded dialog leaves that to the browser.
    const onKey = (event: KeyboardEvent): void => {
      if (!on || event.key !== 'Tab') return;
      const inside = tabbable(dialogIn(element) ?? element);
      const first = inside[0];
      const last = inside[inside.length - 1];
      if (first === undefined || last === undefined) return;
      const at = document.activeElement;
      if (event.shiftKey && (at === first || !element.contains(at))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (at === last || !element.contains(at))) {
        event.preventDefault();
        first.focus();
      }
    };
    element.addEventListener('keydown', onKey);

    return {
      update(reads) {
        const now = reads['active'] === true;
        if (now === on || !element.isConnected) return;
        on = now;
        const dialog = dialogIn(element);
        if (on) {
          if (dialog !== null) {
            // The browser does the work: the rest of the page out of reach, focus moved in, the top layer.
            if (!dialog.open) dialog.showModal();
          } else {
            marked = inertOutside(element);
            element.setAttribute('aria-modal', 'true');
            tabbable(element)[0]?.focus();
          }
        } else if (dialog !== null) {
          if (dialog.open) dialog.close();
        } else {
          for (const one of marked) one.inert = false;
          marked = [];
          element.removeAttribute('aria-modal');
        }
      },
      detach() {
        element.removeEventListener('keydown', onKey);
        for (const one of marked) one.inert = false;
      },
    };
  },
};
