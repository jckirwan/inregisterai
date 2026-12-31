import { partAt, type Behaviour } from './behaviour.ts';

/**
 * `send-when-full`: the atom's form is sent as soon as the field `field` holds every character it takes (its `maxlength`),
 * such as a one-time code. `notice` is the words that say so beforehand, which a person must be told before a form sends
 * itself (WCAG 3.2.2): they are read with the field. The form checks itself first, as it does for any send, and a code that is
 * changed and filled again is sent again.
 */
export const behaviour: Behaviour = {
  name: 'send-when-full',
  attach(context) {
    const { element } = context;
    let reads: Readonly<Record<string, unknown>> = {};
    let sent = '';
    const inputOf = (): HTMLInputElement | undefined => {
      const part = partAt(element, reads['field']);
      const control = part === null ? undefined : context.controlOf(part);
      return control instanceof HTMLInputElement ? control : undefined;
    };
    const onInput = (event: Event): void => {
      const input = inputOf();
      if (input === undefined || event.target !== input || input.maxLength < 1) return;
      if (input.value.length < input.maxLength) {
        sent = '';
        return;
      }
      if (input.value === sent || (event as InputEvent).isComposing === true) return;
      sent = input.value;
      // After the field's own blocks and behaviours have heard what was typed.
      queueMicrotask(() => input.form?.requestSubmit());
    };
    element.addEventListener('input', onInput);
    return {
      update(next) {
        reads = next;
        const input = inputOf();
        const notice = partAt(element, reads['notice']);
        if (input === undefined || notice === null) return;
        const words = notice.querySelector('[id]') ?? notice;
        const ids = (input.getAttribute('aria-describedby') ?? '').split(' ').filter(id => id !== '');
        if (words.id !== '' && !ids.includes(words.id)) input.setAttribute('aria-describedby', [...ids, words.id].join(' '));
      },
      detach() {
        element.removeEventListener('input', onInput);
      },
    };
  },
};
