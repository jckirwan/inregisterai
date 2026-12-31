import { partAt, type Behaviour } from './behaviour.ts';
import { holdFiles } from './list-files.ts';

/**
 * `unpick-file`: a press takes one file out of the file field `field` points at, the one at the place `at`, counted from 0.
 * The field tells the page as if the rest had been chosen, and takes focus, since the button that was pressed goes with its file.
 */
export const behaviour: Behaviour = {
  name: 'unpick-file',
  attach(context) {
    const { element } = context;
    let field: unknown;
    let at = -1;
    const onPress = (event: Event): void => {
      if (event.target !== element) return;
      const part = partAt(element, field);
      const input = part === null ? undefined : context.controlOf(part);
      if (!(input instanceof HTMLInputElement) || input.type !== 'file' || input.getAttribute('aria-disabled') === 'true') return;
      const files = [...(input.files ?? [])];
      if (at < 0 || at >= files.length) return;
      holdFiles(input, files.filter((_, index) => index !== at));
      input.focus();
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    element.addEventListener('press', onPress);
    return {
      update(reads) {
        field = reads['field'];
        at = typeof reads['at'] === 'number' ? reads['at'] : -1;
      },
      detach() {
        element.removeEventListener('press', onPress);
      },
    };
  },
};
