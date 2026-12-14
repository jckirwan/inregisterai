import { IrBlock, reflect } from './base.ts';
import { nextId } from './ids.ts';
import { LIST_PANEL, Overlay } from './floating.ts';
import { blockTag } from './register.ts';
import { focusedIn } from './root.ts';

/** The list holds rows, one under another. It sets no layout of its own, so the browser can still hide it when it is closed. */
const ITEMS = 'ir:text-start';

/** How long the letters a person has typed are kept, so that typing "ed" finds "Edit" and not the first "e" and then the first "d". */
const TYPING = 700;

/**
 * `ir-menu`: a button that opens a list of actions. Text slot: `label` (required). Slot: `items` (its children, `button` blocks).
 *
 * It follows the menu button pattern. Each item is a `button` block, so each one has its own "on press" action, the same as
 * any button. The block gives the list the role `menu` and each button the role `menuitem`. Enter, Space or the Down key on
 * the button opens the menu and moves focus to the first item. The Up key opens it at the last. Inside, the Down and Up keys
 * move between items and wrap round, Home and End go to the first and last, and typing a letter goes to the next item that
 * starts with it. Escape closes the menu and puts focus back on the button. Tab closes it and carries on. Pressing an item
 * does its action and closes the menu. With no label nothing is drawn.
 */
export class IrMenu extends IrBlock {
  // It follows the page while it is on it, and lets go when it leaves, so it draws again each time it goes on (issue 184).
  protected override readonly drawsOnConnect = true;
  static readonly observedAttributes = ['label', 'tap'] as const;

  declare label: string;

  #trigger: HTMLElement | undefined;
  #panel: HTMLElement | undefined;
  #overlay: Overlay | undefined;
  #at: 'first' | 'last' = 'first';
  #typed = '';
  #typedAt = 0;

  /** The real buttons inside the menu, in order. */
  #items(): HTMLButtonElement[] {
    return [...(this.#panel?.querySelectorAll('button') ?? [])];
  }

  /** Gives each button its role. The buttons draw a moment after they arrive, so this is done each time the menu opens. */
  #prepare(): void {
    for (const item of this.#items()) {
      item.setAttribute('role', 'menuitem');
      item.tabIndex = -1;
    }
  }

  /** Moves focus to one item, and makes it the one the Tab key would land on. */
  #focus(index: number): void {
    const items = this.#items();
    if (items.length === 0) return;
    const at = (index + items.length) % items.length;
    for (const [place, item] of items.entries()) item.tabIndex = place === at ? 0 : -1;
    items[at]?.focus();
  }

  #current(): number {
    return this.#items().findIndex(item => item === focusedIn(this));
  }

  /** Goes to the next item that starts with what has been typed. */
  #typeAhead(letter: string): void {
    const now = Date.now();
    this.#typed = now - this.#typedAt > TYPING ? letter : this.#typed + letter;
    this.#typedAt = now;
    const items = this.#items();
    const start = this.#current() + (this.#typed.length === 1 ? 1 : 0);
    for (let step = 0; step < items.length; step += 1) {
      const place = (start + step + items.length) % items.length;
      if ((items[place]?.textContent ?? '').toLowerCase().startsWith(this.#typed.toLowerCase())) {
        this.#focus(place);
        return;
      }
    }
  }

  #onPanelKey(event: KeyboardEvent): void {
    const keys: Readonly<Record<string, () => void>> = {
      ArrowDown: () => this.#focus(this.#current() + 1),
      ArrowUp: () => this.#focus(this.#current() - 1),
      Home: () => this.#focus(0),
      End: () => this.#focus(-1),
      Escape: () => this.#overlay?.close(true),
    };
    const act = keys[event.key];
    if (act !== undefined) {
      event.preventDefault();
      act();
    } else if (event.key === 'Tab') {
      // Tab closes the menu and goes on from the button, to whatever comes after it.
      this.#overlay?.close(true);
    } else if (event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      this.#typeAhead(event.key);
    }
  }

  /** Builds the button and the list once, and moves what the page put inside the block into the list. */
  #build(): void {
    const trigger = document.createElement(blockTag('button'));
    trigger.dataset.irOpens = '';
    const panel = document.createElement('div');
    panel.id = nextId('ir-menu');
    panel.setAttribute('role', 'menu');
    panel.className = ITEMS;
    // The menu tells each button it holds that it is a row of the list, before it is moved in and draws again. A button
    // never looks round to guess (0053).
    for (const node of this.childNodes) {
      if (!(node instanceof Element)) continue;
      for (const item of [node, ...node.querySelectorAll('*')]) if (item instanceof HTMLElement && item.localName === blockTag('button')) item.dataset.irRow = '';
    }
    panel.append(...this.childNodes);
    panel.addEventListener('keydown', event => this.#onPanelKey(event));
    // Pressing an item does its action, and then the menu closes.
    panel.addEventListener('press', () => this.#overlay?.close(true));
    trigger.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        this.#at = event.key === 'ArrowDown' ? 'first' : 'last';
        this.#overlay?.open();
      }
    });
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
      size: 'ir:w-max ir:min-w-(--menu-width-min)',
      look: LIST_PANEL,
      changed: open => {
        if (!open) {
          this.#at = 'first';
          return;
        }
        this.#prepare();
        this.#focus(this.#at === 'first' ? 0 : -1);
        this.#at = 'first';
      },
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
    this.#overlay?.tie();
    const tie = (): void => {
      this.#overlay?.tie();
      const control = trigger.querySelector('button');
      control?.setAttribute('aria-haspopup', 'menu');
      if (control !== null && control.id === '') control.id = nextId('ir-menu-button');
      if (control !== null) panel.setAttribute('aria-labelledby', control.id);
    };
    tie();
    // The button draws its real control a moment after it arrives, so it is tied again then.
    queueMicrotask(tie);
  }
}

reflect(IrMenu);
