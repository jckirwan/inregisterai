import { moveFocus } from '../quiet-focus.ts';
import { partAt, partsOf, setAttr, type Behaviour } from './behaviour.ts';

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** What a field is called: its label's words, else the name a screen reader is given. */
const nameOf = (field: Field): string => (field.labels?.[0]?.textContent ?? field.getAttribute('aria-label') ?? '').trim();

/**
 * `gather-errors`: when a form is sent and the browser finds fields that are not right, it says all of them in one place and not one
 * at a time. `refused` is raised with a list, in page order: each field's key, its name and what is wrong, in the words the page or
 * the browser gives. The part `summary` points at, where the page draws them, then takes focus, so a screen reader starts there. A
 * press on one of the parts `links` points at goes to its field.
 *
 * Each field listed is marked `aria-invalid` until it is right. The list stays while a person works through it. A send that goes
 * through raises `refused` with an empty one.
 */
export const behaviour: Behaviour = {
  name: 'gather-errors',
  attach(context) {
    const { element } = context;
    let reads: Readonly<Record<string, unknown>> = {};
    let found: Field[] = [];
    let marked: Field[] = [];
    /** Set from the send that failed until the page has drawn the list, so focus goes there once. */
    let waiting = false;
    let gathering: ReturnType<typeof setTimeout> | undefined;

    const finish = (): void => {
      gathering = undefined;
      const fields = found;
      found = [];
      if (fields.length === 0) return;
      for (const one of marked) if (!fields.includes(one)) setAttr(one, 'aria-invalid', undefined);
      for (const one of fields) setAttr(one, 'aria-invalid', 'true');
      marked = fields;
      waiting = true;
      context.raise('refused', { list: fields.map((one, index) => ({ key: String(index + 1), name: nameOf(one), message: one.validationMessage })), count: fields.length });
      queueMicrotask(show);
    };
    // The browser tells each field that is not right, one after another, before it goes to the first. Held back, it goes nowhere.
    // They are gathered in a task of their own: after a press the browser runs what is waiting between one field and the next.
    const onInvalid = (event: Event): void => {
      const field = event.target;
      if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement)) return;
      event.preventDefault();
      if (!found.includes(field)) found.push(field);
      gathering ??= setTimeout(finish, 0);
    };
    const show = (): void => {
      if (!waiting) return;
      const summary = partAt(element, reads['summary']);
      if (summary === null || summary.closest('[hidden]') !== null) return;
      waiting = false;
      if (!summary.hasAttribute('tabindex')) summary.tabIndex = -1;
      moveFocus(summary);
    };
    const onPress = (event: Event): void => {
      const target = event.target;
      const at = partsOf(reads['links']).findIndex(one => target instanceof Node && one.contains(target));
      const field = at < 0 ? undefined : marked[at];
      if (field === undefined) return;
      moveFocus(field);
      field.scrollIntoView?.({ block: 'center' });
    };
    const onInput = (event: Event): void => {
      const field = marked.find(one => one === event.target);
      // Asked of the field's own state, not by a check that would say it is wrong again.
      if (field !== undefined) setAttr(field, 'aria-invalid', field.validity.valid ? undefined : 'true');
    };
    const onSubmit = (event: Event): void => {
      if (event.target !== element) return;
      waiting = false;
      if (marked.length === 0) return;
      for (const one of marked) setAttr(one, 'aria-invalid', undefined);
      marked = [];
      context.raise('refused', { list: [], count: 0 });
    };
    element.addEventListener('invalid', onInvalid, true);
    element.addEventListener('press', onPress);
    element.addEventListener('input', onInput);
    element.addEventListener('submit', onSubmit);
    return {
      update(next) {
        reads = next;
        queueMicrotask(show);
      },
      detach() {
        clearTimeout(gathering);
        element.removeEventListener('invalid', onInvalid, true);
        element.removeEventListener('press', onPress);
        element.removeEventListener('input', onInput);
        element.removeEventListener('submit', onSubmit);
      },
    };
  },
};
