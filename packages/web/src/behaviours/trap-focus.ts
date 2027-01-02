import { focusedIn, holdsFocus } from '../blocks/root.ts';
import { moveFocus } from '../quiet-focus.ts';
import { markedFirst, setAttr, tabbable, truth, type Behaviour } from './behaviour.ts';

/** Marks every sibling of the element and of each of its parents inert, up to the body. Hands back what it marked. */
function inertOutside(element: HTMLElement): HTMLElement[] {
  const marked: HTMLElement[] = [];
  const body = element.ownerDocument.body;
  for (let at: HTMLElement | null = element; at !== null && at !== body; at = at.parentElement) {
    for (const sibling of at.parentElement?.children ?? []) {
      if (sibling === at || !(sibling instanceof HTMLElement) || sibling.inert) continue;
      sibling.inert = true;
      marked.push(sibling);
    }
  }
  return marked;
}

/**
 * `trap-focus`: while `active`, the keyboard stays inside the atom. On the browser's own modal window (an atom whose control
 * is a `dialog`, opened with `showModal`) the browser puts the page behind out of reach; this makes Tab and Shift+Tab go
 * round inside instead of leaving for the browser's own controls. Elsewhere it marks the rest of the page inert and the
 * control `aria-modal`, and moves focus to the first control inside. The check refuses a use with no way out (IR153).
 */
export const behaviour: Behaviour = {
  name: 'trap-focus',
  attach(context) {
    const { element } = context;
    let on = false;
    let marked: HTMLElement[] = [];
    const onKey = (event: KeyboardEvent): void => {
      // A window that leaves the page usable holds nobody (0200), so Tab goes on out of it.
      if (!on || event.key !== 'Tab' || context.control().hasAttribute('data-ir-modeless')) return;
      const inside = tabbable(context.control());
      const first = inside[0];
      const last = inside[inside.length - 1];
      if (first === undefined || last === undefined) {
        event.preventDefault();
        return;
      }
      const at = focusedIn(element);
      if (event.shiftKey && (at === first || !element.contains(at))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (at === last || !element.contains(at))) {
        event.preventDefault();
        first.focus();
      }
    };
    element.addEventListener('keydown', onKey);
    const release = (): void => {
      for (const one of marked) one.inert = false;
      marked = [];
    };
    return {
      update(reads) {
        const now = truth(reads['active']);
        if (now === on) return;
        on = now;
        const control = context.control();
        const native = control instanceof HTMLDialogElement;
        // A window that leaves the page usable holds nobody (0200).
        if (on && control.hasAttribute('data-ir-modeless')) return;
        if (on) {
          setAttr(control, 'aria-modal', 'true');
          if (!native) marked = inertOutside(element);
          if (!holdsFocus(element) || focusedIn(element) === element) {
            const first = markedFirst(control) ?? tabbable(control)[0];
            if (first !== undefined) moveFocus(first);
          }
        } else {
          setAttr(control, 'aria-modal', undefined);
          release();
        }
      },
      release,
      detach() {
        element.removeEventListener('keydown', onKey);
        release();
      },
    };
  },
};
