import { IrBlock, reflect } from './base.ts';
import { IrButton } from './button.ts';
import { blockTag } from './register.ts';

/**
 * `ir-form`: gathers fields and sends them. Slot: `body` (its children). Event: `submit`.
 *
 * It draws a real `<form>`, so pressing Enter in a field sends it, as long as the form holds a button with `submits`.
 * The browser checks the fields first and shows its own messages. Nothing is sent by the browser itself:
 * the block raises `submit`, and the page ties that to a named action.
 *
 * While that action runs, the form does not send again, and each of its `submits` buttons shows that it is working, as a button does.
 */
export class IrForm extends IrBlock {
  protected override readonly handsOn = true;

  static readonly observedAttributes = [] as const;

  #form: HTMLFormElement | undefined;
  #running = false;

  protected override update(): void {
    this.paint('ir:block ir:min-w-0');
    const form = this.wrap('form');
    if (form === this.#form) return;
    form.addEventListener('submit', event => {
      // The browser must not load a new page. Its own event stops here and the declared one is raised.
      event.preventDefault();
      event.stopPropagation();
      // A second send while the action runs does nothing.
      if (this.#running) return;
      const run = this.raiseAndWait('submit', {});
      if (run === undefined) return;
      this.#running = true;
      void run.then(() => {
        this.#running = false;
      });
      for (const button of this.querySelectorAll(blockTag('button'))) {
        if (button instanceof IrButton && button.getAttribute('submits') === 'true') button.hold(run);
      }
    });
    this.#form = form;
  }
}

reflect(IrForm);
