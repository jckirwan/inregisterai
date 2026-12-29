import { rootOf } from '../blocks/root.ts';
import { partAt, type Behaviour } from './behaviour.ts';

/**
 * `full-screen`: a press on the button shows the part `part` points at over the whole screen, and a press again, or Escape, which is
 * the browser's own, puts it back. `full` is raised with the state each time it changes, however it changed, so the page can change
 * the button's words. A browser that cannot do it, as on some phones, does not show the button at all: a button that does nothing is
 * worse than none.
 */
export const behaviour: Behaviour = {
  name: 'full-screen',
  attach(context) {
    const { element } = context;
    const doc = element.ownerDocument;
    let part: HTMLElement | null = null;
    let full = false;
    const shown = (): boolean => part !== null && rootOf(element).fullscreenElement === part;
    const onPress = (event: Event): void => {
      if (event.target !== element || part === null) return;
      // Refused, as in a frame that does not allow it: the page stays as it is, and nothing was said to have changed.
      if (shown()) void doc.exitFullscreen().catch(() => undefined);
      else void part.requestFullscreen().catch(() => undefined);
    };
    const onChange = (): void => {
      const now = shown();
      if (now === full) return;
      full = now;
      context.raise('full', { full });
    };
    element.addEventListener('press', onPress);
    doc.addEventListener('fullscreenchange', onChange);
    return {
      update(reads) {
        part = partAt(element, reads['part']);
        element.hidden = part === null || typeof part.requestFullscreen !== 'function' || doc.fullscreenEnabled !== true;
      },
      detach() {
        if (shown()) void doc.exitFullscreen().catch(() => undefined);
        element.removeEventListener('press', onPress);
        doc.removeEventListener('fullscreenchange', onChange);
      },
    };
  },
};
