import { plainOf } from '../blocks/mask.ts';
import type { Behaviour } from './behaviour.ts';

/**
 * `count-left`: how many more characters fit in a field. `count` is raised when the page is first drawn and each time the words
 * change, with `used`, `left` (below 0 once there are too many, and then `extra` is how many too many), `near` when `warn` or fewer are left, and `over`. It counts as the
 * browser's own `maxlength` does. It stops nobody from typing on: a person pastes, sees how much is too much, and cuts it down.
 */
export const behaviour: Behaviour = {
  name: 'count-left',
  attach(context) {
    const { element } = context;
    let most = 0;
    let warn = 0;
    let said: number | undefined;
    const count = (): void => {
      const control = context.control();
      if (!(control instanceof HTMLTextAreaElement || control instanceof HTMLInputElement)) return;
      const used = plainOf(control).length;
      const left = most - used;
      if (left === said) return;
      said = left;
      context.raise('count', { used, left, extra: Math.max(0, -left), near: left <= warn, over: left < 0 });
    };
    element.addEventListener('input', count);
    return {
      update(reads) {
        const before = `${most} ${warn}`;
        most = typeof reads['most'] === 'number' ? reads['most'] : 0;
        warn = typeof reads['warn'] === 'number' ? reads['warn'] : Math.min(20, Math.floor(most / 5));
        if (before !== `${most} ${warn}`) said = undefined;
        count();
      },
      detach() {
        element.removeEventListener('input', count);
      },
    };
  },
};
