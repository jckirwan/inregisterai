import { reflect } from './base.ts';
import { rootOf } from './root.ts';
import { IrTick } from './tick.ts';

/**
 * `ir-radio`: one choice out of a few. Props: `name`, `value`, `checked`, `field`. Text slot: `label` (required).
 * With `look: card` the label is a card: the page's content sits above the words, and the input is read and not drawn.
 * `padding` is the room inside the card, a step of the space scale.
 * Event: `change` with `{ value }`, the value of the radio now chosen.
 *
 * With `clears`, a rating can go back to none: a press or Space on the chosen radio lets it go, and `change` says an empty value.
 *
 * Radios with the same `name` work as a set: the browser lets one be chosen, and the arrow keys move between them.
 */
export class IrRadio extends IrTick {
  static readonly observedAttributes = ['label', 'spokenlabel', 'description', 'name', 'value', 'checked', 'field', 'disabled', 'reason', 'tap', 'controlsize', 'size', 'weight', 'leading', 'tracking', 'gap', 'drawn', 'look', 'icon', 'tone', 'padding', 'required', 'controlplace', 'labelunseen', 'chosenfill', 'markicon', 'markpart', 'upto', 'clears', 'emptytone', 'iconsize', 'wordstone', 'chosentone', 'chosenlook', 'chosenwash'] as const;

  declare label: string;
  declare name: string;
  declare value: string;
  declare checked: string;
  declare field: string;

  /** A set of radios is one stop in the Tab order, so not every one can be reached: its reason stays in its line (0120). */
  protected override get reasonOnRequest(): boolean {
    return false;
  }

  protected override readonly type = 'radio';
  protected override readonly drawnAs = 'ir:ir-focus ir:size-ir-radio ir:shrink-0 ir:cursor-pointer ir:accent-ir-action';

  /** The setting that says whether it is on, and the way the page drawer shows its set again after a save that did not work (0093). */
  readonly turns = 'checked';
  /** The radio of the set that was on before this one was chosen. */
  earlier: IrRadio | undefined;

  putBack(on: unknown): void {
    this.show(String(on) === 'true');
  }

  /** The radios the browser lets one be chosen of: those with this name, in the same form and the same tree. */
  mates(): readonly IrRadio[] {
    const input = this.querySelector('input');
    if (input === null || input.name === '') return [this];
    return [...rootOf(this).querySelectorAll('ir-radio')].filter((one): one is IrRadio => {
      const other = one instanceof IrRadio ? one.querySelector('input') : null;
      return other !== null && other.name === input.name && other.form === input.form;
    });
  }

  /** From a disabled radio the arrows go on to the next of the set and choose it, as from any radio, so it is no trap. In a menu the menu moves focus, and an arrow picks nothing. */
  protected override arrowFrom(key: string): void {
    if (this.querySelector('input')?.getAttribute('role') === 'menuitemradio') return;
    const set = this.mates();
    const rtl = getComputedStyle(this).direction === 'rtl';
    const back = key === 'ArrowUp' || key === (rtl ? 'ArrowRight' : 'ArrowLeft');
    const next = set[(set.indexOf(this) + (back ? -1 : 1) + set.length) % set.length];
    if (next === this) return;
    const input = next?.querySelector('input');
    input?.focus();
    // A disabled one ignores the press, so it is reached and not chosen.
    input?.click();
  }

  protected override dress(input: HTMLInputElement): void {
    if (this.closest('ir-field-group[required="true"]') !== null) input.required = true;
  }

  protected override chosen(input: HTMLInputElement): void {
    this.earlier = this.mates().reduce<IrRadio | undefined>((last, one) => (one !== this && one.since > (last?.since ?? 0) ? one : last), undefined);
    super.chosen(input);
  }

  protected override read(input: HTMLInputElement): unknown {
    return input.value;
  }
}

reflect(IrRadio);
