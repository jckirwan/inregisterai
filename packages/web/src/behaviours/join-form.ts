import { text, type Behaviour } from './behaviour.ts';

/**
 * `join-form`: every control inside the atom belongs to the `form` of this name, wherever that form stands on the page, as the
 * browser's own `form` attribute does. Its value is sent with that form, its required fields are checked by it, Enter in one of
 * them sends it, and a button that submits or resets acts on it.
 */
export const behaviour: Behaviour = {
  name: 'join-form',
  attach(context) {
    const { element } = context;
    let form = '';
    let joined: Element[] = [];
    const join = (): void => {
      const now = [...element.querySelectorAll('input, select, textarea, button')];
      for (const one of joined) if (form === '' || !now.includes(one)) one.removeAttribute('form');
      joined = form === '' ? [] : now;
      for (const one of joined) if (one.getAttribute('form') !== form) one.setAttribute('form', form);
    };
    // A control a block draws later joins too.
    const watch = typeof MutationObserver === 'function' ? new MutationObserver(join) : undefined;
    watch?.observe(element, { childList: true, subtree: true });
    return {
      update(reads) {
        form = text(reads['form']);
        join();
      },
      detach() {
        watch?.disconnect();
        form = '';
        join();
      },
    };
  },
};
