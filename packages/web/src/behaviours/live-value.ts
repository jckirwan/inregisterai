import { plainOf } from '../blocks/mask.ts';
import type { Behaviour } from './behaviour.ts';

/** A control that holds typed words. */
type Typed = HTMLInputElement | HTMLTextAreaElement;

const typedIn = (control: HTMLElement): Typed | null => (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement ? control : null);

/**
 * `live-value`: keeps a field's words and the composition in step (0053). It raises `value` with the words in the atom's
 * control each time they change, as a person types (`input`) or as something settles them (`change`, such as a choice taken
 * from a list), so a composition can hold what is typed as a local value. When the page's `value` changes, the new words go in
 * the control once, and `value` is raised for them; a value that did not change never overwrites what a person typed.
 *
 * The control is found again at each update, so a field drawn before it was on the page is followed once it is (#199).
 */
export const behaviour: Behaviour = {
  name: 'live-value',
  attach(context) {
    let control: Typed | null = null;
    /** The page's words last put in the field, so the same words given again change nothing. */
    let given: string | undefined;
    const say = (): void => {
      if (control !== null) context.raise('value', { value: plainOf(control) });
    };
    const follow = (): void => {
      const now = typedIn(context.control());
      if (now === control) return;
      control?.removeEventListener('input', say);
      control?.removeEventListener('change', say);
      control = now;
      control?.addEventListener('input', say);
      control?.addEventListener('change', say);
    };
    return {
      update(reads) {
        follow();
        const value = reads['value'];
        if (typeof value !== 'string') {
          given = undefined;
          return;
        }
        if (value === given || control === null) return;
        given = value;
        if (plainOf(control) !== value) {
          control.value = value;
          // A shaped field shapes what it is given when it hears it, as it does what is typed.
          control.dispatchEvent(new Event('irshape'));
        }
        say();
      },
      detach() {
        control?.removeEventListener('input', say);
        control?.removeEventListener('change', say);
        control = null;
      },
    };
  },
};
