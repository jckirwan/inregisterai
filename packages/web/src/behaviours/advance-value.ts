import { truth, type Behaviour } from './behaviour.ts';

/** How often the value moves on, how near the end it stops by itself, and how long a full bar is shown, in milliseconds. */
const EVERY = 400;
const MOST = 90;
const FULL = 400;

/**
 * `advance-value`: a value that moves on by itself while something whose length nobody knows is going on, such as a page loading.
 * While `active`, it raises `advance` with a value that gets nearer to 90 in ever smaller steps, and stops there. When `active`
 * turns false it raises `advance` with 100, and a moment later `done`, so the page can take the bar away. The page holds the value.
 */
export const behaviour: Behaviour = {
  name: 'advance-value',
  attach(context) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let active = false;
    let value = 0;
    const step = (): void => {
      const next = value === 0 ? 8 : Math.min(MOST, value + Math.ceil((MOST - value) / 10));
      if (next === value) return;
      value = next;
      context.raise('advance', { value });
      if (active) timer = setTimeout(step, EVERY);
    };
    return {
      update(reads) {
        const now = truth(reads['active']);
        if (now === active) return;
        active = now;
        clearTimeout(timer);
        if (now) {
          value = 0;
          // Once the page has finished drawing, so the answer walks a page that is all there.
          timer = setTimeout(step, 0);
          return;
        }
        value = 100;
        context.raise('advance', { value });
        timer = setTimeout(() => context.raise('done', {}), FULL);
      },
      detach() {
        clearTimeout(timer);
      },
    };
  },
};
