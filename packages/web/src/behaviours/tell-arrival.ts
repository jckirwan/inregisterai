import type { Behaviour } from './behaviour.ts';

/**
 * `tell-arrival`: tells the page as what the atom shows comes and goes. It raises `arriving` and then `arrived` around the node's
 * `enter`, and `leaving` and then `left` around its `leave`. With no step, or for a person who asked for less motion, both of a
 * pair are raised at once. A node kept with `keepmounted` tells it each time.
 */
export const behaviour: Behaviour = {
  name: 'tell-arrival',
  attach(context) {
    const { element } = context;
    let here = false;
    let going = false;
    const say = (name: string): void => void context.raise(name, {});
    const arrive = (): void => {
      if (here) return;
      here = true;
      going = false;
      say('arrived');
    };
    const leave = (): void => {
      if (!here) return;
      here = false;
      if (!going) say('leaving');
      going = false;
      say('left');
    };
    const onStart = (event: AnimationEvent): void => {
      if (event.target !== element) return;
      if (event.animationName.startsWith('ir-in-') && !here) say('arriving');
      else if (event.animationName.startsWith('ir-out-') && !going) {
        going = true;
        say('leaving');
      }
    };
    const onEnd = (event: AnimationEvent): void => {
      if (event.target !== element) return;
      if (event.animationName.startsWith('ir-in-')) arrive();
      else if (event.animationName.startsWith('ir-out-')) leave();
    };
    element.addEventListener('animationstart', onStart);
    element.addEventListener('animationend', onEnd);
    /** Whether the atom's `enter` will play, so its end says it arrived. */
    const moves = (): boolean => !context.lessMotion() && (element.getAttribute('data-ir-enter') ?? 'none') !== 'none';
    const now = (): void => {
      say('arriving');
      arrive();
    };
    const Watch = element.ownerDocument.defaultView?.MutationObserver;
    const watch =
      Watch === undefined
        ? undefined
        : new Watch(() => {
            const away = element.hasAttribute('data-ir-away');
            if (away) leave();
            else if (!here && !moves()) now();
          });
    watch?.observe(element, { attributes: true, attributeFilter: ['data-ir-away'] });
    let first = true;
    return {
      update() {
        if (!first) return;
        first = false;
        if (!element.hasAttribute('data-ir-away') && !moves()) queueMicrotask(now);
      },
      leaving: leave,
      detach() {
        watch?.disconnect();
        element.removeEventListener('animationstart', onStart);
        element.removeEventListener('animationend', onEnd);
      },
    };
  },
};
