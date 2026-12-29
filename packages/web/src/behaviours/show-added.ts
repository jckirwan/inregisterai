import { focusedIn, holdsFocus } from '../blocks/root.ts';
import { moveFocus } from '../quiet-focus.ts';
import { partAt, tabbable, type Behaviour } from './behaviour.ts';

/**
 * `show-added`: a press on the button `more` points at asks for more of a list, and once they are there focus goes to the first of
 * the new ones, so a person goes on reading where the list went on and not at its end. To its first link or button, or to the item
 * itself when it holds none. A person who has moved on to something else meanwhile stays there.
 */
export const behaviour: Behaviour = {
  name: 'show-added',
  attach(context) {
    const { element } = context;
    let button: HTMLElement | null = null;
    let asked = false;
    const onPress = (): void => void (asked = true);
    const listenTo = (next: HTMLElement | null): void => {
      if (next === button) return;
      button?.removeEventListener('press', onPress);
      button = next;
      button?.addEventListener('press', onPress);
    };
    return {
      itemsChanged(change) {
        if (!asked || change.added.length === 0) return;
        asked = false;
        const from = button;
        queueMicrotask(() => {
          const at = focusedIn(element);
          const moved = at !== null && at !== element.ownerDocument.body && !(from !== null && holdsFocus(from));
          const item = context.items().find(one => one.key === change.added[0]);
          if (moved || item === undefined) return;
          const stop = tabbable(item.element)[0];
          if (stop !== undefined) return moveFocus(stop);
          item.element.tabIndex = -1;
          // It takes focus once, to be read from there, and is no stop of its own after that.
          item.element.addEventListener('blur', () => item.element.removeAttribute('tabindex'), { once: true });
          moveFocus(item.element);
        });
      },
      update(reads) {
        listenTo(partAt(element, reads['more']));
      },
      detach() {
        listenTo(null);
      },
    };
  },
};
