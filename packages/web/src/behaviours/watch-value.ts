import { text, truth, type Behaviour } from './behaviour.ts';

/**
 * `watch-value`: raises `seen`, with the value, each time `of` is another than before, so a composition can set a value of its
 * own from one the page hands it, such as a preset a button on the page chooses. With `start` it is raised once too when the
 * atom wakes in the browser, never in a server's drawing, so a part can be left out of the server's HTML and shown after.
 */
export const behaviour: Behaviour = {
  name: 'watch-value',
  attach(context) {
    let last: string | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    return {
      update(reads) {
        const now = text(reads['of']);
        const tell = last === undefined ? truth(reads['start']) : now !== last;
        last = now;
        if (!tell) return;
        clearTimeout(timer);
        // After the drawing: a server has taken its drawing away by then, so nothing is told there.
        timer = setTimeout(() => {
          if (context.element.isConnected) context.raise('seen', { value: now });
        });
      },
      detach() {
        clearTimeout(timer);
      },
    };
  },
};
