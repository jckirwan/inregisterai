import { moveFocus } from '../quiet-focus.ts';
import { partAt, setAttr, text, truth, type Behaviour } from './behaviour.ts';

const KEYS: Readonly<Record<string, string>> = { escape: 'Escape', up: 'ArrowUp', down: 'ArrowDown' };

/** How long a press is held before it repeats, and how long between one and the next, in milliseconds. */
const HELD = 400;
const AGAIN = 80;

/**
 * `field-helper`: a button that helps the field `field`. It is out of the Tab order, since `key` pressed in the field presses
 * it, and a press on it leaves focus in the field. With `repeat` a held press repeats until the pointer is lifted or leaves,
 * or the button is disabled.
 */
export const behaviour: Behaviour = {
  name: 'field-helper',
  attach(context) {
    const { element } = context;
    let reads: Readonly<Record<string, unknown>> = {};
    let field: HTMLElement | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let repeated = false;
    let ours = false;
    const off = (): boolean => context.control().getAttribute('aria-disabled') === 'true';
    const press = (): void => {
      ours = true;
      context.control().click();
      ours = false;
    };
    const stop = (): void => {
      clearTimeout(timer);
      timer = undefined;
    };
    const again = (wait: number): void => {
      timer = setTimeout(() => {
        if (off() || !element.isConnected) return stop();
        repeated = true;
        press();
        again(AGAIN);
      }, wait);
    };
    const onDown = (event: PointerEvent): void => {
      // Focus stays where it is.
      event.preventDefault();
      stop();
      repeated = false;
      if (truth(reads['repeat']) && event.button === 0 && !off()) again(HELD);
    };
    const onMouseDown = (event: Event): void => event.preventDefault();
    const onMenu = (event: Event): void => {
      if (truth(reads['repeat'])) event.preventDefault();
    };
    const onClick = (event: MouseEvent): void => {
      // The click that ends a held press has had its presses already.
      if (!ours && repeated) {
        repeated = false;
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (!ours && field !== undefined) moveFocus(field);
    };
    const onKey = (event: Event): void => {
      const { key, repeat, defaultPrevented, isComposing, altKey, ctrlKey, metaKey } = event as KeyboardEvent;
      const wanted = KEYS[text(reads['key'])];
      const input = field as HTMLInputElement;
      if (key !== wanted || defaultPrevented || isComposing || altKey || ctrlKey || metaKey || off()) return;
      // A field that opens a list opens it by the arrows itself.
      if (key !== 'Escape' && (input.hasAttribute('aria-expanded') || input.hasAttribute('list'))) return;
      // With nothing to clear, Escape is for what is round the field, such as a window.
      if (key === 'Escape' && input.value === '') return;
      event.preventDefault();
      event.stopPropagation();
      if (!repeat || truth(reads['repeat'])) press();
    };
    const follow = (): void => {
      const part = partAt(element, reads['field']);
      const next = part === null ? undefined : context.controlOf(part);
      if (next === field) return;
      field?.removeEventListener('keydown', onKey);
      field?.removeAttribute('data-ir-own-clear');
      field = next;
      field?.addEventListener('keydown', onKey);
    };
    element.addEventListener('pointerdown', onDown);
    element.addEventListener('mousedown', onMouseDown);
    element.addEventListener('contextmenu', onMenu);
    element.addEventListener('click', onClick, true);
    for (const name of ['pointerup', 'pointercancel', 'pointerleave']) element.addEventListener(name, stop);
    return {
      update(next) {
        reads = next;
        follow();
        // Out of the Tab order only where there is a field whose key does the same.
        if (field === undefined) return;
        setAttr(context.control(), 'tabindex', '-1');
        setAttr(field, 'data-ir-own-clear', text(reads['key']) === 'escape' ? '' : undefined);
        element.toggleAttribute('data-ir-quiet-helper', truth(reads['quiet']));
      },
      detach() {
        stop();
        field?.removeEventListener('keydown', onKey);
        field?.removeAttribute('data-ir-own-clear');
        context.control().removeAttribute('tabindex');
        element.removeAttribute('data-ir-quiet-helper');
        element.removeEventListener('pointerdown', onDown);
        element.removeEventListener('mousedown', onMouseDown);
        element.removeEventListener('contextmenu', onMenu);
        element.removeEventListener('click', onClick, true);
        for (const name of ['pointerup', 'pointercancel', 'pointerleave']) element.removeEventListener(name, stop);
      },
    };
  },
};
