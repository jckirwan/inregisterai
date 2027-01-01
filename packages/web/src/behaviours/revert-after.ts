import { text, truth, type Behaviour } from './behaviour.ts';

/** The product's named moments, in milliseconds. */
const MOMENTS: Readonly<Record<string, number>> = { brief: 1000, short: 2000, medium: 4000 };

/**
 * `revert-after`: a button's passing state, such as "Copied". While `active`, it raises `done` after a named moment, and the page
 * sets `active` back to false. It goes on only a button, and takes back only what the button itself says, so nothing to read or
 * press is lost with it. What happened is said by a live region, and stays true. For a message that goes away, use timed-dismiss.
 */
export const behaviour: Behaviour = {
  name: 'revert-after',
  attach(context) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let active = false;
    return {
      update(reads) {
        const now = truth(reads['active']);
        if (now === active) return;
        active = now;
        clearTimeout(timer);
        if (now) timer = setTimeout(() => context.raise('done', {}), MOMENTS[text(reads['after'])] ?? MOMENTS['short']!);
      },
      detach() {
        clearTimeout(timer);
      },
    };
  },
};
