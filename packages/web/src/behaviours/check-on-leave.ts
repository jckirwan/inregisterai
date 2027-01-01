import { partAt, type Behaviour } from './behaviour.ts';

type Typed = HTMLInputElement | HTMLTextAreaElement;

/** A field-error, which shows words in place of its own for a time (0125). */
type Refusing = HTMLElement & { refuse?: (words?: string, quiet?: boolean) => void };

const typed = (target: unknown): Typed | undefined => (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement ? target : undefined);

/**
 * `check-on-leave`: as a person leaves a field that has words in it, what the browser finds wrong with them is said by the
 * field's `error`. It goes as soon as the words are right. A press that takes focus away is let finish first, so the line
 * that appears never moves the button out from under the pointer.
 */
export const behaviour: Behaviour = {
  name: 'check-on-leave',
  attach(context) {
    const { element } = context;
    let reads: Readonly<Record<string, unknown>> = {};
    let said = false;
    let pressed = false;
    let waiting: ReturnType<typeof setTimeout> | undefined;
    const note = (): Refusing | undefined => {
      const part = partAt(element, reads['error']);
      const found = part?.localName === 'ir-field-error' ? part : part?.querySelector('ir-field-error');
      return (found ?? undefined) as Refusing | undefined;
    };
    const say = (words: string | undefined): void => {
      if (words === undefined && !said) return;
      said = words !== undefined;
      note()?.refuse?.(words);
    };
    const judge = (control: Typed): void => say(control.value === '' || control.validity.valid ? undefined : control.validationMessage);
    const onLeave = (event: Event): void => {
      const control = typed(event.target);
      const to = (event as FocusEvent).relatedTarget;
      // Focus moving to something at the field's own end has not left the field.
      if (control === undefined || control !== context.control() || (to instanceof Node && element.contains(to))) return;
      if (!pressed) {
        judge(control);
        return;
      }
      control.ownerDocument.addEventListener('pointerup', () => (waiting = setTimeout(() => judge(control), 0)), { once: true });
    };
    const onInput = (event: Event): void => {
      const control = typed(event.target);
      if (said && control !== undefined && control.validity.valid) say(undefined);
    };
    const down = (): void => {
      pressed = true;
    };
    const up = (): void => {
      pressed = false;
    };
    const page = element.ownerDocument;
    element.addEventListener('focusout', onLeave);
    element.addEventListener('input', onInput);
    page.addEventListener('pointerdown', down, true);
    page.addEventListener('pointerup', up);
    page.addEventListener('pointercancel', up);
    return {
      update(next) {
        reads = next;
      },
      detach() {
        clearTimeout(waiting);
        element.removeEventListener('focusout', onLeave);
        element.removeEventListener('input', onInput);
        page.removeEventListener('pointerdown', down, true);
        page.removeEventListener('pointerup', up);
        page.removeEventListener('pointercancel', up);
      },
    };
  },
};
