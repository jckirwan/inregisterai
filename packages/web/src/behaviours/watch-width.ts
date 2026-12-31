import { SCREENS } from './screens.ts';
import { text, type Behaviour } from './behaviour.ts';

/**
 * `watch-width`: tells the page whether the screen is narrower than the `below` size, md unless said, when it is first drawn
 * and each time that changes, as `change` with `narrow` (0208). The page holds the answer and binds what it likes to it. The
 * sizes are the product's screen steps, so nobody types a width.
 */
export const behaviour: Behaviour = {
  name: 'watch-width',
  attach(context) {
    const view = context.element.ownerDocument.defaultView;
    let query: MediaQueryList | undefined;
    let size = '';
    const say = (): void => {
      context.raise('change', { narrow: query?.matches === true });
    };
    return {
      update(reads) {
        const wanted = text(reads['below']);
        const next = Object.hasOwn(SCREENS, wanted) ? wanted : 'md';
        if (next === size) return;
        size = next;
        query?.removeEventListener('change', say);
        query = typeof view?.matchMedia === 'function' ? view.matchMedia(`(max-width: calc(${SCREENS[size]} - 0.02px))`) : undefined;
        if (query === undefined) return;
        query.addEventListener('change', say);
        say();
      },
      detach() {
        query?.removeEventListener('change', say);
      },
    };
  },
};
