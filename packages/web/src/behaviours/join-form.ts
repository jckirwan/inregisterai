import { text, type Behaviour } from './behaviour.ts';

/**
 * `join-form`: every control inside the atom belongs to the `form` of this name, wherever that form stands on the page, as the
 * browser's own `form` attribute does. Its value is sent with that form, its required fields are checked by it, Enter in one of
 * them sends it, and a button that submits or resets acts on it.
 *
 * It also tells the atom when the form its controls belong to is sent or reset: `formsent` and `formreset`. With no `form` it
 * only tells, about the form the atom stands in, such as one a site wrote itself.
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
    const told = (event: Event): void => {
      const mine = element.querySelector<HTMLInputElement>('input, select, textarea, button')?.form;
      // After the browser has done it, so what the page changes is not undone by the reset.
      if (mine !== null && event.target === mine) queueMicrotask(() => context.raise(event.type === 'reset' ? 'formreset' : 'formsent', {}));
    };
    const doc = element.ownerDocument;
    for (const name of ['submit', 'reset']) doc.addEventListener(name, told, true);
    return {
      update(reads) {
        form = text(reads['form']);
        join();
      },
      detach() {
        watch?.disconnect();
        for (const name of ['submit', 'reset']) doc.removeEventListener(name, told, true);
        form = '';
        join();
      },
    };
  },
};
