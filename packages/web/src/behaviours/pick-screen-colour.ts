import type { Behaviour } from './behaviour.ts';

/** The browser's own picker of a colour on the screen. Not every browser has one. */
type Dropper = new () => { open(options: { signal: AbortSignal }): Promise<{ sRGBHex: string }> };

/**
 * `pick-screen-colour`: a press lets a person pick any colour on their screen, with the browser's own eye dropper, and raises it
 * as `colour`. A browser with none shows no button, so nothing is offered that cannot be done.
 */
export const behaviour: Behaviour = {
  name: 'pick-screen-colour',
  attach(context) {
    const Picker = (globalThis as { EyeDropper?: Dropper }).EyeDropper;
    const stop = new AbortController();
    const press = (): void => {
      if (Picker === undefined || context.control().hasAttribute('data-ir-disabled')) return;
      // Pressing Escape is no error to tell of: nothing was picked.
      new Picker().open({ signal: stop.signal }).then(
        picked => void context.raise('colour', { value: picked.sRGBHex }),
        () => undefined,
      );
    };
    context.element.addEventListener('click', press);
    context.element.hidden = Picker === undefined;
    return {
      update() {},
      detach() {
        stop.abort();
        context.element.removeEventListener('click', press);
        context.element.hidden = false;
      },
    };
  },
};
