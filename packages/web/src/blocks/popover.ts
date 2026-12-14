import { IrBlock, reflect } from './base.ts';
import { nextId } from './ids.ts';
import { Overlay } from './floating.ts';
import { blockTag } from './register.ts';

/**
 * `ir-popover`: a panel tied to a button, that opens beside it. Prop: `buttontap` (a step of the tap scale, handed to its button
 * as its `tap`, for that button alone and not for what the panel holds). Text slot: `label` (required). Slot: `body` (its children).
 *
 * The button is the `button` block, and the panel is a box with the browser's own `popover` setting, opened by the button's
 * own `popovertarget`. So the browser closes it when a person clicks away or presses Escape, and puts focus back on the button.
 * It is not a window: the page behind it stays reachable. Unlike a tooltip it may hold things to press.
 * Where the browser has no popover, a few lines of script do the same. With no label nothing is drawn.
 * Use a tooltip for a short note about something, and a dialog for something that must be dealt with first.
 */
export class IrPopover extends IrBlock {
  static readonly observedAttributes = ['label', 'buttontap'] as const;

  declare label: string;
  declare buttontap: string;

  #trigger: HTMLElement | undefined;
  #panel: HTMLElement | undefined;
  #overlay: Overlay | undefined;

  /** Builds the button and the panel once, and moves what the page put inside the block into the panel. */
  #build(): void {
    const trigger = document.createElement(blockTag('button'));
    trigger.dataset.irOpens = '';
    const panel = document.createElement('div');
    panel.id = nextId('ir-popover');
    panel.setAttribute('role', 'group');
    panel.append(...this.childNodes);
    this.#trigger = trigger;
    this.#panel = panel;
    this.append(trigger, panel);
    this.guardChildren(() => [trigger, panel]);
    this.#overlay = new Overlay({
      panel,
      anchor: trigger,
      control: () => trigger.querySelector('button'),
      toggles: true,
      mode: 'auto',
      size: 'ir:w-72',
      // Room between the things inside. A margin, not flex: a display of its own would show a closed popover.
      look: 'ir:p-ir-4 ir:[&>*+*]:mt-ir-3',
      changed: () => {},
    });
  }

  disconnectedCallback(): void {
    this.#overlay?.close(false);
    this.#overlay?.dispose();
  }

  protected override update(): void {
    this.paint('ir:relative ir:inline-block');
    const label = this.getAttribute('label') ?? '';
    if (label === '') {
      this.#overlay?.close(false);
      this.#trigger?.remove();
      this.#panel?.remove();
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;
    if (this.#trigger === undefined || this.#panel === undefined) this.#build();
    const trigger = this.#trigger;
    const panel = this.#panel;
    if (trigger === undefined || panel === undefined) return;
    if (trigger.parentElement !== this) this.append(trigger, panel);
    trigger.setAttribute('label', label);
    this.passSetting(trigger, 'buttontap', 'tap');
    panel.setAttribute('aria-label', label);
    this.#overlay?.tie();
    // The button draws its real control a moment after it arrives, so it is tied again then.
    queueMicrotask(() => this.#overlay?.tie());
  }
}

reflect(IrPopover);
