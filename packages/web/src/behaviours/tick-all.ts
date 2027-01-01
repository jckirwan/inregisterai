import { partAt, type Behaviour } from './behaviour.ts';

/**
 * `tick-all`: a checkbox that stands for every box in a part of the page, wherever each is placed there. It is ticked when all are,
 * mixed when some are, and a press gives every one of them its answer. Each is pressed as a person would press it, so each raises
 * its own change and the page keeps one way of knowing what is ticked. A box that is off or read only is left as it is.
 */
export const behaviour: Behaviour = {
  name: 'tick-all',
  attach(context) {
    const all = (): HTMLInputElement => context.control() as HTMLInputElement;
    let over: HTMLElement | null = null;
    let watch: MutationObserver | undefined;
    let pressing = false;
    let gone = false;
    const boxes = (): HTMLInputElement[] => [...(over?.querySelectorAll<HTMLInputElement>('input[type=checkbox]') ?? [])].filter(one => one !== all() && !one.hasAttribute('data-ir-disabled') && !one.readOnly && !one.hasAttribute('aria-readonly') && !one.disabled);
    const show = (): void => {
      if (pressing) return;
      const found = boxes();
      const ticked = found.filter(one => one.checked).length;
      all().checked = found.length > 0 && ticked === found.length;
      all().indeterminate = ticked > 0 && ticked < found.length;
    };
    // After the box has told the page, and the page has drawn what follows from it.
    const later = (): void => queueMicrotask(show);
    const pressed = (event: Event): void => {
      if (event.target !== all()) return;
      const want = all().checked;
      pressing = true;
      queueMicrotask(() => {
        for (const one of boxes()) if (one.checked !== want) one.click();
        pressing = false;
        show();
      });
    };
    const leave = (): void => {
      over?.removeEventListener('change', later, true);
      watch?.disconnect();
      over = null;
    };
    context.element.addEventListener('change', pressed, true);
    return {
      update(reads) {
        const named = reads['over'];
        // Once the whole page is drawn: the part it names may come after this box.
        queueMicrotask(() => {
          const found = gone ? null : partAt(context.element, named);
          if (found !== over) {
            leave();
            over = found;
            over?.addEventListener('change', later, true);
            if (over !== null && typeof MutationObserver !== 'undefined') {
              // Boxes that come and go, and what the page itself ticks. A server draws once and watches nothing.
              watch = new MutationObserver(later);
              watch.observe(over, { subtree: true, childList: true, attributeFilter: ['checked', 'disabled', 'readonly', 'data-ir-disabled'] });
            }
          }
          later();
        });
      },
      detach() {
        gone = true;
        leave();
        context.element.removeEventListener('change', pressed, true);
      },
    };
  },
};
