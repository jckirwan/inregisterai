import { IrBlock } from './base.ts';
import { markRequired, wireControl } from './field.ts';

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
    return drawn === undefined ? [...this.childNodes] : [...drawn.childNodes].slice(2);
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
    const input = this.#input;
    // A checkbox or a radio the page asks to have drawn is drawn from the brand's settings, not the browser's (0063). A switch is always drawn.
    input.className = this.flag('drawn') && this.type !== undefined && !this.drawnAs.includes('ir-switch') ? `${this.drawnAs} ir:ir-tick-drawn`.replace('ir:accent-ir-action', '') : this.drawnAs;
    const track = this.looks(['track']);
    if (track !== '') input.className = `${input.className} ${track}`;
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
    // A box in a grid's row is named by its words for a screen reader, and shows only the box (issue 229).
    this.#words.className = this.flag('labelunseen') ? 'ir:sr-only' : card ? 'ir:order-last' : '';
  }
}
