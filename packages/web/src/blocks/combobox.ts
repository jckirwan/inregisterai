import { IrBlock, reflect } from './base.ts';
import { nextId } from './ids.ts';
import { OPTION_CHANGED } from './options.ts';
import { drawIcon } from './icons.ts';
import { LIST_PANEL, Overlay, ROW_LOOK } from './floating.ts';
import { blockTag } from './register.ts';

/** One choice, as the `option` block gave it. */
interface Choice {
  readonly value: string;
  readonly label: string;
}

/** The choices are rows. The active one is filled, and so is the one a pointer is over. */
const CHOICES = 'ir:text-start';

/** One choice is a row of the shared look, with room at its end for the tick that marks the chosen one. */
const CHOICE = `${ROW_LOOK} ir:aria-selected:bg-ir-highlight`;

/** The little arrow at the end of the field. A press goes through it to the field. */
const CHEVRON = 'ir:pointer-events-none ir:absolute ir:end-ir-3 ir:-translate-y-1/2 ir:text-ir-ink';

/** Room at the end of the field, so that typed words never run under the arrow. */
const ROOM = 'ir:pe-[calc(var(--space-3)+var(--icon-size)+var(--space-2))]';

/**
 * `ir-combobox`: a field you type in, with a list of choices that narrows as you type.
 * Props: `name`, `field`, `value`, `required`. Text slot: `label` (required). Slot: `options` (`option` blocks).
 * Event: `change` with `{ value }`.
 *
 * It follows the combobox pattern with a list popup, where the field can be typed in and the list only helps. The field is
 * the `text-field` block, so it has a real label, takes `field` and `name` the same way, is read out with a `field-hint` and a
 * `field-error`, and sends what is in it with the form. The list is a box with the role `listbox` and each choice has the role
 * `option`. Typing keeps the choices whose words contain what was typed, whatever the letter case. The Down and Up keys open the
 * list and move through it, and the field keeps focus the whole time: the active choice is named by `aria-activedescendant`.
 * Enter takes the active choice, and only then, so Enter with nothing active still sends the form. Escape closes the list, and
 * a second Escape clears the field. Tab and clicking away close the list and keep what was typed. Taking a choice puts its
 * words in the field.
 *
 * For a short list with nothing to style, `suggestions` is simpler: the browser draws it. Use this block when the list is long
 * enough to need filtering that every person's browser does the same way, or when the choices need a look of their own.
 */
export class IrCombobox extends IrBlock {
  // It follows the page while it is on it, and lets go when it leaves, so it draws again each time it goes on (issue 184).
  protected override readonly drawsOnConnect = true;
  static readonly observedAttributes = ['label', 'name', 'field', 'value', 'required', 'tap'] as const;

  declare label: string;
  declare name: string;
  declare field: string;
  declare value: string;
  declare required: string;

  #text: HTMLElement | undefined;
  #list: HTMLElement | undefined;
  #overlay: Overlay | undefined;
  #shown: HTMLElement[] = [];
  #active = -1;
  #applied: string | null = null;
  #bound: HTMLInputElement | undefined;
  #chevron: HTMLElement | undefined;

  /** The real input inside the text field. */
  #input(): HTMLInputElement | null {
    return this.#text?.querySelector('input') ?? null;
  }

  /** Every choice the page gave. */
  #choices(): Choice[] {
    return [...this.children]
      .filter(child => child.localName === blockTag('option'))
      .map(child => ({ value: child.getAttribute('value') ?? '', label: child.getAttribute('label') ?? '' }));
  }

  /** Draws the choices that contain what has been typed. */
  #draw(): void {
    const list = this.#list;
    const typed = (this.#input()?.value ?? '').trim().toLowerCase();
    if (list === undefined) return;
    this.#shown = this.#choices()
      .filter(choice => choice.label !== '' && choice.label.toLowerCase().includes(typed))
      .map(choice => {
        const item = document.createElement('div');
        item.id = nextId('ir-combobox-option');
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', 'false');
        // The words that were typed are drawn heavier. The text stays the same, so the name a screen reader says does not change.
        const words = document.createElement('span');
        words.className = 'ir:min-w-0 ir:flex-1';
        words.append(...this.#marked(choice.label, typed));
        item.append(words);
        if (choice.label === (this.#input()?.value ?? '')) {
          const tick = drawIcon('check');
          tick.classList.add('ir:shrink-0');
          item.append(tick);
        }
        item.className = CHOICE;
        item.dataset.irValue = choice.value;
        // Pressing a choice must not take focus from the field.
        item.addEventListener('pointerdown', event => event.preventDefault());
        item.addEventListener('click', () => this.#take(item));
        return item;
      });
    list.replaceChildren(...this.#shown);
    this.#activate(-1);
  }

  /** The words of a choice, with the part that matches what was typed in a heavier weight. */
  #marked(label: string, typed: string): Node[] {
    const at = typed === '' ? -1 : label.toLowerCase().indexOf(typed);
    if (at < 0) return [document.createTextNode(label)];
    const hit = document.createElement('span');
    hit.className = 'ir:font-semibold';
    hit.textContent = label.slice(at, at + typed.length);
    return [document.createTextNode(label.slice(0, at)), hit, document.createTextNode(label.slice(at + typed.length))].filter(node => node.textContent !== '');
  }

  /** Marks one choice as the active one, and says so on the field. */
  #activate(place: number): void {
    this.#active = place;
    for (const [at, item] of this.#shown.entries()) item.setAttribute('aria-selected', String(at === place));
    const input = this.#input();
    const item = this.#shown[place];
    if (item === undefined) input?.removeAttribute('aria-activedescendant');
    else {
      input?.setAttribute('aria-activedescendant', item.id);
      item.scrollIntoView?.({ block: 'nearest' });
    }
  }

  /** Opens the list with the choices that fit. With none, it stays shut. */
  #show(): void {
    this.#draw();
    if (this.#shown.length === 0) this.#overlay?.close(false);
    else this.#overlay?.open();
  }

  /** Puts a choice's words in the field and shuts the list. */
  #take(item: HTMLElement): void {
    const input = this.#input();
    if (input === null) return;
    input.value = item.textContent ?? '';
    this.#overlay?.close(true);
    // The text field hears this the way it hears a person finishing typing, and raises its own `change`.
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  #onKey(event: KeyboardEvent): void {
    const input = this.#input();
    if (input === null) return;
    const open = this.#overlay?.isOpen === true;
    const count = this.#shown.length;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        this.#show();
        if (this.#shown.length > 0) this.#activate(event.key === 'ArrowDown' ? 0 : count - 1);
        return;
      }
      const step = event.key === 'ArrowDown' ? 1 : -1;
      // From the field itself, the first press goes to the first or last choice. After that the list wraps round.
      this.#activate(this.#active === -1 ? (step === 1 ? 0 : this.#shown.length - 1) : (this.#active + step + this.#shown.length) % this.#shown.length);
    } else if (event.key === 'Enter') {
      const item = this.#shown[this.#active];
      if (open && item !== undefined) {
        event.preventDefault();
        this.#take(item);
      }
    } else if (event.key === 'Escape') {
      // The first Escape closes the list. A second one clears the field.
      if (open) {
        event.preventDefault();
        this.#overlay?.close(true);
      } else if (input.value !== '') {
        event.preventDefault();
        input.value = '';
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
    } else if (event.key === 'Tab') {
      this.#overlay?.close(false);
    }
  }

  /** Puts the arrow at the middle of the input's height. The label sits above the input, so it cannot be put at the middle of the block. */
  #centre(): void {
    const input = this.#input();
    if (input === null || this.#chevron === undefined) return;
    this.#chevron.style.setProperty('top', `${input.offsetTop + input.offsetHeight / 2}px`);
  }

  /** Ties the real input to the list. It draws a moment after the text field arrives, so this runs again then. */
  #tie(): void {
    const input = this.#input();
    const list = this.#list;
    if (input === null || list === undefined) return;
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-controls', list.id);
    input.setAttribute('aria-expanded', String(this.#overlay?.isOpen === true));
    // The browser's own history of what was typed would sit on top of the list.
    input.setAttribute('autocomplete', 'off');
    input.required = this.flag('required');
    const value = this.getAttribute('value');
    if (value !== this.#applied) {
      this.#applied = value;
      if (value !== null) input.value = value;
    }
    this.#centre();
    if (this.#bound !== input) {
      this.#bound = input;
      input.addEventListener('input', () => this.#show());
      // A press on an empty field opens the whole list, so a person can see what there is to choose.
      input.addEventListener('click', () => {
        if (input.value === '' && this.#overlay?.isOpen !== true) this.#show();
      });
      input.classList.add(ROOM);
      if (typeof ResizeObserver === 'function') new ResizeObserver(() => this.#centre()).observe(input);
      input.addEventListener('keydown', event => this.#onKey(event));
      input.addEventListener('focusout', event => {
        const to = event.relatedTarget;
        if (!(to instanceof Node) || !this.contains(to)) this.#overlay?.close(false);
      });
    }
  }

  /** Builds the field and the list once. */
  #build(): void {
    const text = document.createElement(blockTag('text-field'));
    const list = document.createElement('div');
    list.id = nextId('ir-combobox');
    list.setAttribute('role', 'listbox');
    list.className = CHOICES;
    this.addEventListener(OPTION_CHANGED, event => {
      event.stopPropagation();
      if (this.#overlay?.isOpen === true) this.#show();
    });
    const chevron = drawIcon('down');
    chevron.setAttribute('class', `${chevron.getAttribute('class') ?? ''} ${CHEVRON}`);
    this.prepend(text);
    this.append(list, chevron);
    this.#chevron = chevron;
    this.#text = text;
    this.#list = list;
    this.#overlay = new Overlay({
      panel: list,
      anchor: text,
      control: () => this.#input(),
      toggles: false,
      mode: 'manual',
      sameWidth: true,
      look: LIST_PANEL,
      changed: () => {},
    });
  }

  disconnectedCallback(): void {
    this.#overlay?.close(false);
    this.#overlay?.dispose();
  }

  protected override update(): void {
    this.paint('ir:relative ir:block ir:min-w-0');
    const label = this.getAttribute('label') ?? '';
    if (label === '') {
      this.#overlay?.close(false);
      this.#text?.remove();
      this.#list?.remove();
      this.#chevron?.remove();
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;
    if (this.#text === undefined || this.#list === undefined) this.#build();
    const text = this.#text;
    const list = this.#list;
    if (text === undefined || list === undefined) return;
    if (text.parentElement !== this) this.prepend(text);
    if (list.parentElement !== this) this.append(list);
    if (this.#chevron !== undefined && this.#chevron.parentElement !== this) this.append(this.#chevron);
    text.setAttribute('label', label);
    this.pass(text, 'name', this.getAttribute('name'));
    this.pass(text, 'field', this.getAttribute('field'));
    this.#tie();
    this.#overlay?.tie();
    queueMicrotask(() => {
      this.#tie();
      this.#overlay?.tie();
    });
  }
}

reflect(IrCombobox);
