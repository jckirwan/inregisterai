import { reflect } from './base.ts';
import { IrInputField } from './field.ts';

interface Mark {
  readonly value: number;
  readonly label?: string;
}

/**
 * `ir-slider`: a value picked along a line. Props: `field`, `name`, `value`, `min`, `max`, `step`, `bigstep`, `upright`, `marks`, `showvalue`, `readonly`.
 * Event: `change` with `{ value }` as a number. It is a real range input, so the arrow keys move it.
 */
export class IrSlider extends IrInputField {
  static readonly observedAttributes = ['field', 'name', 'value', 'min', 'max', 'step', 'bigstep', 'upright', 'marks', 'showvalue', 'readonly', 'disabled', 'reason', 'tap', 'maxwidth'] as const;

  declare field: string;
  declare name: string;
  declare value: string;
  declare min: string;
  declare max: string;
  declare step: string;
  declare bigstep: string;
  declare upright: string;
  declare marks: unknown;
  declare showvalue: string;

  protected override readonly type = 'range';
  protected override readonly drawnAs = 'ir:ir-slider ir:min-h-ir-tap ir:w-full ir:min-w-0';
  protected override readonly passed = ['min', 'max', 'step'] as const;

  #bound: HTMLInputElement | undefined;

  /** The setting that says where it stands, and the way the page drawer shows it again after a save that did not work (0093). */
  readonly turns = 'value';

  putBack(value: unknown): void {
    this.show(value);
    if (this.#bound !== undefined) this.#fill(this.#bound);
  }

  override startAgain(): void {
    super.startAgain();
    if (this.#bound !== undefined) this.#fill(this.#bound);
  }

  /** Tells the style how far along the track the thumb is, so the part up to it can be drawn in the action colour. */
  #fill(input: HTMLInputElement): void {
    const min = input.min === '' ? 0 : Number(input.min);
    const max = input.max === '' ? 100 : Number(input.max);
    const share = max > min ? ((input.valueAsNumber - min) / (max - min)) * 100 : 0;
    input.style.setProperty('--ir-fill', `${Number.isFinite(share) ? share : 0}%`);
    this.#tell(input);
  }

  /** Where a number stands along the track, from 0 to 1. */
  #share(input: HTMLInputElement, value: number): number {
    const min = input.min === '' ? 0 : Number(input.min);
    const max = input.max === '' ? 100 : Number(input.max);
    return max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0;
  }

  #written(value: number): string {
    return new Intl.NumberFormat(this.locale()).format(value);
  }

  /** The marks, as a list or as JSON in the attribute. */
  #marked(): readonly Mark[] {
    let given = this.marks;
    if (typeof given === 'string') {
      if (given.trim() === '') return [];
      try {
        given = JSON.parse(given) as unknown;
      } catch {
        console.warn('InRegisterAi: the marks attribute of slider is not JSON, so no mark is drawn.');
        return [];
      }
    }
    return Array.isArray(given) ? given.filter((one): one is Mark => typeof (one as Mark | null)?.value === 'number') : [];
  }

  /** The value over the thumb, and the words of a mark for a screen reader when the thumb stands on one. */
  #tell(input: HTMLInputElement): void {
    const value = input.valueAsNumber;
    const bubble = this.querySelector<HTMLElement>('[data-ir-bubble]');
    if (bubble !== null) {
      bubble.textContent = this.#written(value);
      bubble.style.setProperty('--ir-at', String(this.#share(input, value)));
    }
    if (!this.hasAttribute('marks') && this.marks === '') return;
    const on = this.#marked().find(mark => mark.value === value)?.label;
    if (on === undefined || on === '') input.removeAttribute('aria-valuetext');
    else input.setAttribute('aria-valuetext', `${this.#written(value)}, ${on}`);
  }

  /**
   * Puts the track, its marks and the value over the thumb in one box, only for a slider that draws either. The marks and the
   * value are pictures: the slider itself says its value, and the words of a mark it stands on.
   */
  #dress(input: HTMLInputElement): void {
    const marks = this.#marked();
    const shown = this.flag('showvalue');
    let box = this.querySelector<HTMLElement>(':scope > [data-ir-scale]');
    if (marks.length === 0 && !shown) {
      if (box !== null) box.replaceWith(input);
      return;
    }
    if (box === null) {
      box = document.createElement('span');
      box.dataset['irScale'] = '';
    }
    if (input.parentElement !== box) {
      input.before(box);
      box.append(input);
    }
    box.toggleAttribute('data-ir-upright', this.flag('upright'));
    box.toggleAttribute('data-ir-shown', shown);
    const parts: HTMLElement[] = [];
    if (shown) {
      const bubble = document.createElement('span');
      bubble.dataset['irBubble'] = '';
      bubble.setAttribute('aria-hidden', 'true');
      bubble.className = 'ir:rounded-ir-control ir:border ir:border-ir-line ir:bg-ir-overlay ir:px-ir-2 ir:font-ir-body ir:text-ir-size-small ir:text-ir-ink ir:tabular-nums';
      parts.push(bubble);
    }
    if (marks.length > 0) {
      const scale = document.createElement('span');
      scale.dataset['irMarks'] = '';
      scale.setAttribute('aria-hidden', 'true');
      scale.className = 'ir:font-ir-body ir:text-ir-size-small ir:text-ir-muted';
      for (const mark of marks) {
        const one = document.createElement('span');
        one.style.setProperty('--ir-at', String(this.#share(input, mark.value)));
        one.textContent = mark.label ?? this.#written(mark.value);
        scale.append(one);
      }
      parts.push(scale);
    }
    this.fillWith(box, [input, ...parts]);
  }

  protected override update(): void {
    super.update();
    const input = this.querySelector('input');
    if (input === null) return;
    if (this.#bound !== input) {
      this.#bound = input;
      // Read only: the keys that would move it are taken, and a drag is put back before anything else hears of it.
      input.addEventListener('keydown', event => {
        if (this.flag('readonly') && /^(Arrow|Page|Home|End)/.test(event.key)) return void event.preventDefault();
        // The larger step of Page Up and Page Down, in place of the browser's tenth of the track.
        const big = this.count('bigstep');
        if (big === undefined || big <= 0 || (event.key !== 'PageUp' && event.key !== 'PageDown')) return;
        event.preventDefault();
        const before = input.value;
        input.value = String(input.valueAsNumber + (event.key === 'PageUp' ? big : -big));
        if (input.value === before) return;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
      let held = input.value;
      input.addEventListener('focus', () => (held = input.value));
      input.addEventListener('pointerdown', () => (held = input.value));
      for (const type of ['input', 'change']) {
        input.addEventListener(type, event => {
          if (!this.flag('readonly')) return;
          input.value = held;
          event.stopImmediatePropagation();
        }, true);
      }
      input.addEventListener('input', () => this.#fill(input));
    }
    if (this.flag('readonly')) input.setAttribute('aria-readonly', 'true');
    else input.removeAttribute('aria-readonly');
    if (this.flag('upright')) {
      input.setAttribute('aria-orientation', 'vertical');
      input.classList.remove('ir:w-full', 'ir:min-h-ir-tap');
      input.classList.add('ir:ir-slider-upright');
    } else input.removeAttribute('aria-orientation');
    this.#dress(input);
    this.#fill(input);
  }

  protected override read(input: HTMLInputElement): unknown {
    return input.valueAsNumber;
  }
}

reflect(IrSlider);
