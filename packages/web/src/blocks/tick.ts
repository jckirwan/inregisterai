import { IrBlock } from './base.ts';
import { markRequired, wireControl } from './field.ts';
import { drawIcon } from './icons.ts';

/** The room between a box and its words, from the brand's own setting for each kind. Written out whole for the stylesheet builder. */
const KIND_GAP: Readonly<Record<string, string>> = {
  'ir-checkbox': 'ir:gap-[var(--control-gap)]',
  'ir-radio': 'ir:gap-[var(--radio-gap)]',
  'ir-switch': 'ir:gap-[var(--switch-gap)]',
};

/**
 * The shared base for a checkbox, a radio and a switch: one real `<input>` inside its own `<label>`,
 * so pressing the words works too and the whole line is the tap area.
 *
 * With no label nothing is drawn at all, so there is never a tick box nobody can name.
 */
export abstract class IrTick extends IrBlock {
  protected abstract readonly type: 'checkbox' | 'radio';
  protected readonly drawnAs: string = 'ir:ir-focus ir:size-ir-tick ir:shrink-0 ir:cursor-pointer ir:accent-ir-action';

  #input: HTMLInputElement | undefined;
  #words: HTMLSpanElement | undefined;
  /** The symbol before the words, and the name it was drawn from. */
  #icon: HTMLElement | undefined;
  #drawnIcon = '';
  #applied: string | null = null;
  #label: HTMLElement | undefined;
  /** When it last went on, as a count, so a set of radios knows which was on before the one just chosen. */
  protected since = 0;
  static #count = 0;
  /** What the page put inside the block, taken once: more blocks shown after the words. */
  #extras: ChildNode[] | undefined;

  /** What the page put inside the block. A block drawn on a server already holds its own label: what is after its words there is the page's. */
  #given(): ChildNode[] {
    const drawn = [...this.children].find(child => child.localName === 'label' && child.querySelector('input') !== null);
    if (drawn === undefined) return [...this.childNodes];
    // After the input, the symbol if it has one, and the words.
    return this.pagesOwn([...drawn.childNodes].filter(node => !(node instanceof Element && node.hasAttribute('data-ir-lead'))).slice(2));
  }

  /** What the `change` event carries as `value`. */
  protected abstract read(input: HTMLInputElement): unknown;

  /** Shows on or off without telling the page, as when a save did not work (0093). */
  protected show(on: boolean): void {
    if (this.#input === undefined) return;
    this.#input.checked = on;
    this.marked(on);
  }

  /** Remembers that it went on now, or is off. */
  protected marked(on: boolean): void {
    this.since = on ? (IrTick.#count += 1) : 0;
  }

  /** Called when a person changes it, before the page is told. */
  protected chosen(input: HTMLInputElement): void {
    this.marked(input.checked);
  }

  /** Lets a block add to the real input, such as a role. */
  protected dress(_input: HTMLInputElement): void {}

  protected override update(): void {
    this.paint('ir:block ir:min-w-0');
    this.#extras ??= this.#given();
    const text = this.getAttribute('label') ?? '';
    if (text === '') {
      this.replaceChildren();
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;

    // The input is made once and kept: when the words come back, the same one goes back (0053).
    if (this.#label !== undefined && this.#label.parentElement !== this) this.replaceChildren(this.#label);
    if (this.#input === undefined || this.#words === undefined) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = this.type;
      input.addEventListener('change', event => {
        // The browser's own change event carries no value. Stop it here and raise the declared one.
        event.stopPropagation();
        this.chosen(input);
        this.raise('change', { value: this.read(input) });
      });
      const words = document.createElement('span');
      label.append(input, words, ...this.#extras);
      this.replaceChildren(label);
      this.#label = label;
      this.guardChildren(() => [this.#label]);
      this.#input = input;
      this.#words = words;
      this.#applied = null;
    }

    // The words take a size, a weight and a leading when the page (or a variant) gives one: steps of the brand's scales (0063).
    const label = this.#label;
    // A radio drawn as a card (issue 375), or a control at the end of its line: only the blocks that watch these settings have them.
    const card = this.getAttribute('look') === 'card';
    const end = this.getAttribute('controlplace') === 'end';
    const shape = card ? 'ir:relative ir:flex ir:flex-col ir:ir-pick-card' : end ? 'ir:flex ir:w-full ir:justify-between' : this.hasAttribute('leading') ? 'ir:flex ir:w-fit' : 'ir:inline-flex';
    if (label !== undefined) label.className = `${shape} ir:min-h-ir-tap ir:cursor-pointer ir:items-center ${this.scaleStep('gap', '') === '' ? KIND_GAP[this.localName] ?? 'ir:gap-ir-2' : ''} ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink ${this.looks(['size', 'weight', 'leading', 'tracking', 'gap'])}`.trim();
    if (card && label !== undefined) this.#room(label);
    const input = this.#input;
    // A checkbox or a radio the page asks to have drawn is drawn from the brand's settings, not the browser's (0063). A switch is always drawn.
    input.className = this.flag('drawn') && this.type !== undefined && !this.drawnAs.includes('ir-switch') ? `${this.drawnAs} ir:ir-tick-drawn`.replace('ir:accent-ir-action', '') : this.drawnAs;
    const track = this.looks(['track']);
    if (track !== '') input.className = `${input.className} ${track}`;
    this.#fill(input);
    if (end) input.classList.add('ir:order-last');
    // The card shows which one is chosen, so the input is read and pressed through its label, and not drawn.
    if (card) input.className = 'ir:sr-only';
    input.name = this.getAttribute('name') ?? '';
    const value = this.getAttribute('value');
    if (value !== null) input.value = value;
    input.required = this.flag('required');
    this.dress(input);
    wireControl(input, this.getAttribute('field') ?? '');
    // The setting says how it starts. After that, what the person chose is kept.
    const checked = this.getAttribute('checked');
    if (checked !== this.#applied) {
      this.#applied = checked;
      input.checked = checked === 'true';
      this.marked(input.checked);
    }
    this.#words.textContent = text;
    markRequired(this.#words, input.required);
    this.#lead(card);
    // A box in a grid's row is named by its words for a screen reader, and shows only the box (issue 229).
    // With the control at the end, the words keep the symbol beside them and push the control away.
    this.#words.className = this.flag('labelunseen') ? 'ir:sr-only' : card ? 'ir:order-last' : end && this.#icon !== undefined ? 'ir:me-auto' : '';
  }

  /**
   * The room inside a card, when `padding` names a step: the card's edge reads it, so the class for the step is not used. It is
   * never less than what the chosen card's thicker edge takes, so choosing a card does not change its size.
   */
  #room(label: HTMLElement): void {
    const step = this.scaleStep('padding', '');
    if (step !== '') label.style.setProperty('--ir-pick-room', `max(var(--space-${step}), var(--tier-border-width) + 1px)`);
    else if (label.style.getPropertyValue('--ir-pick-room') !== '') label.style.removeProperty('--ir-pick-room');
  }

  /**
   * Draws the filled part in a `tone`, by pointing what the control reads at it, so it takes no rules of its own. The mark in
   * it, and a switch's knob, are the page's colour, so each is read on the fill as the tone is read on the page (3 to 1).
   */
  #fill(input: HTMLInputElement): void {
    const tone = this.scaleStep('tone', '');
    // A data colour and the disabled grey are not swapped in every dark area or in a picked card, so there they give way to the words.
    const own = tone.startsWith('data-') ? `var(--${tone})` : `var(--color-${tone})`;
    const colour = tone.startsWith('data-') || tone === 'disabled' ? `var(--ir-area-words, var(--ir-chosen-words, ${own}))` : own;
    const settings = { '--color-action': colour, '--color-action-hover': colour, '--button-text': 'var(--color-surface)', '--switch-thumb-on': 'var(--color-surface)', '--switch-track-on-mix': '100%' };
    if (tone === '' && input.style.getPropertyValue('--color-action') === '') return;
    for (const [name, value] of Object.entries(settings)) {
      if (tone === '') input.style.removeProperty(name);
      else input.style.setProperty(name, value);
    }
  }

  /** The symbol of `icon`, before the words. It is a picture, hidden from a screen reader, so the words alone name the control. */
  #lead(card: boolean): void {
    const name = this.getAttribute('icon') ?? '';
    // A block a server drew already holds its symbol.
    this.#icon ??= this.#label?.querySelector<HTMLElement>(':scope > [data-ir-lead]') ?? undefined;
    if (name !== this.#drawnIcon || (name !== '' && this.#icon === undefined)) {
      this.#icon?.remove();
      this.#icon = name === '' ? undefined : drawIcon(name);
      this.#icon?.setAttribute('data-ir-lead', '');
      this.#drawnIcon = name;
    }
    if (this.#icon === undefined) return;
    this.#icon.classList.toggle('ir:order-last', card);
    if (this.#icon.nextSibling !== this.#words && this.#words !== undefined) this.#words.before(this.#icon);
  }
}
