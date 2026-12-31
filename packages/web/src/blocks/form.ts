import { isSecretControl, type Control } from '../contract/controls.ts';
import { valuesOf, type Sent } from '../contract/fields.ts';
import { IrBlock, reflect } from './base.ts';
import { IrButton } from './button.ts';
import { blockTag } from './register.ts';

/**
 * What the fields inside the form hold, by name, for the page to keep or show (0211). No secret is among them, and neither is
 * a control joined from elsewhere on the page or one inside that was joined to another form.
 */
function typedIn(form: HTMLFormElement): Readonly<Record<string, string>> {
  const inside = [...form.querySelectorAll<Control>('input[name], select[name], textarea[name]')];
  return valuesOf(inside.filter(control => control.name !== '' && (!control.hasAttribute('form') || (form.id !== '' && control.getAttribute('form') === form.id)) && !isSecretControl(control)));
}

/** Asks the block round a control to show how it started. Only fields and tick boxes know how. */
function startAgain(control: Element): void {
  for (let at: Element | null = control; at !== null; at = at.parentElement) {
    const start = (at as { startAgain?: () => void }).startAgain;
    if (start !== undefined) return start.call(at);
  }
}

/**
 * `ir-form`: gathers fields and sends them. Slot: `body` (its children). Event: `submit`, with `values`: what
 * each named field holds, but for a password.
 *
 * With the text `label` a screen reader finds the form as a named landmark.
 *
 * With `name` the form has that name, so controls elsewhere on the page can join it. A button that `resets` puts every field
 * back to how it started and raises `reset`.
 *
 * It draws a real `<form>`, so pressing Enter in a field sends it, as long as the form holds a button with `submits`.
 * The browser checks the fields first and shows its own messages. Nothing is sent by the browser itself:
 * the block raises `submit`, and the page ties that to a named action.
 *
 * While that action runs, the form does not send again, and each of its `submits` buttons shows that it is working, as a button does.
 */
export class IrForm extends IrBlock {
  protected override readonly handsOn = true;

  static readonly observedAttributes = ['name', 'label'] as const;

  #form: HTMLFormElement | undefined;
  #running = false;

  protected override update(): void {
    this.paint('ir:block ir:min-w-0');
    const form = this.wrap('form');
    // Its name is its id, so a control elsewhere on the page can belong to it (`join-form`).
    const name = this.getAttribute('name') ?? '';
    if (name !== '') form.id = name;
    // Words of its own make it a named landmark.
    this.pass(form, 'aria-label', this.getAttribute('label'));
    if (form === this.#form) return;
    form.addEventListener('submit', event => {
      // The browser must not load a new page. Its own event stops here and the declared one is raised.
      event.preventDefault();
      event.stopPropagation();
      // A second send while the action runs does nothing.
      if (this.#running) return;
      // Its button is read with the fields, which may be after a wait.
      (form as Sent).irSubmitter = (event as SubmitEvent).submitter;
      const run = this.raiseAndWait('submit', { values: typedIn(form) });
      if (run === undefined) return;
      this.#running = true;
      void run.then(() => {
        this.#running = false;
      });
      // The one pressed may stand elsewhere on the page.
      const buttons = new Set<Element>(this.querySelectorAll(blockTag('button')));
      const by = (event as SubmitEvent).submitter?.closest(blockTag('button'));
      if (by != null) buttons.add(by);
      for (const button of buttons) {
        if (button instanceof IrButton && button.getAttribute('submits') === 'true') button.hold(run);
      }
    });
    form.addEventListener('reset', event => {
      event.stopPropagation();
      (form as Sent).irSubmitter = null;
      // After the browser's own reset, each field is put back to how it started, wherever on the page it stands.
      setTimeout(() => {
        for (const control of form.elements) startAgain(control);
        this.raise('reset', {});
      });
    });
    this.#form = form;
  }
}

reflect(IrForm);
