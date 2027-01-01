import { isScreenStep, screenWidth, watchScreen } from './screens.ts';
import { text, type Behaviour } from './behaviour.ts';

/**
 * `watch-width`: tells the page whether the screen is narrower than the `below` size, md unless said, when it is first drawn
 * and each time that changes, as `change` with `narrow` (0208). The page holds the answer and binds what it likes to it. The
 * sizes are the screen steps, at the site's widths if it gives any (0220), so nobody types a width.
 */
export const behaviour: Behaviour = {
  name: 'watch-width',
  attach(context) {
    const view = context.element.ownerDocument.defaultView;
    let watch: ReturnType<typeof watchScreen> | undefined;
    let size = '';
    const say = (): void => {
      context.raise('change', { narrow: watch?.matches() === true });
    };
    return {
      update(reads) {
        const wanted = text(reads['below']);
        const next = isScreenStep(wanted) ? wanted : 'md';
        if (next === size) return;
        size = next;
        watch?.stop();
        if (typeof view?.matchMedia !== 'function') return;
        watch = watchScreen(view, () => `(max-width: calc(${screenWidth(size)} - 0.02px))`, say);
        say();
      },
      detach() {
        watch?.stop();
        // Attached again, it follows again.
        watch = undefined;
        size = '';
      },
    };
  },
};
