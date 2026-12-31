import { plainOf } from '../blocks/mask.ts';
import { moveFocus } from '../quiet-focus.ts';
import type { Behaviour } from './behaviour.ts';

/**
 * `edit-keys`: a field that takes the place of the words it changes. It takes focus as it comes, with its words chosen, so typing
 * replaces them. Enter raises `save` with the words; in a field of several lines, Enter is a new line and Control or Command with it
 * saves. Escape raises `giveup`, and is not heard by a window the field stands in. When the field goes, the page puts focus back on the
 * button that began it, as it does for anything that took the place of what a person pressed.
 */
export const behaviour: Behaviour = {
  name: 'edit-keys',
  attach(context) {
    const { element } = context;
    let started = false;
    const onKey = (event: KeyboardEvent): void => {
      const control = context.control();
      if (event.target !== control || event.isComposing) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        context.raise('giveup', {});
      } else if (event.key === 'Enter' && !event.shiftKey && (control.localName !== 'textarea' || event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        context.raise('save', { value: control instanceof HTMLSelectElement ? control.value : plainOf(control as HTMLInputElement) });
      }
    };
    element.addEventListener('keydown', onKey);
    return {
      update() {
        if (started) return;
        started = true;
        queueMicrotask(() => {
          const control = context.control();
          if (!control.isConnected) return;
          moveFocus(control);
          if (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement) control.select();
        });
      },
      detach() {
        element.removeEventListener('keydown', onKey);
      },
    };
  },
};
