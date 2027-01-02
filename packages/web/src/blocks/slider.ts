import { reflect } from './base.ts';
import { IrInputField } from './field.ts';

interface Mark {
  readonly value: number;
  readonly label?: string;
}

/**
 * Places a mark or the value beside the track. A thumb's middle goes from half a thumb in to half a thumb from the end, and
 * `share`, from 0 to 1, is how far along that way. Each is centred by its own size, so it needs no rule for right to left.
 */
function placeAlong(part: HTMLElement, share: number, upright: boolean): void {
  const along = `calc(var(--slider-thumb) / 2 + ${share} * (100% - var(--slider-thumb))`;
  if (upright) Object.assign(part.style, { insetBlockEnd: `${along} - 0.75em)`, blockSize: '1.5em' });
  else part.style.insetInlineStart = `${along} - ${part.dataset['irBubble'] === undefined ? '3em' : '2em'})`;
}

/**
 * `ir-slider`: a value picked along a line. Props: `field`, `name`, `value`, `min`, `max`, `step`, `bigstep`, `upright`, `marks`, `showvalue`, `readonly`.
 * Event: `change` with `{ value }` as a number. It is a real range input, so the arrow keys move it.
 */
export class IrSlider extends IrInputField {
  static readonly observedAttributes = ['field', 'name', 'value', 'min', 'max', 'step', 'bigstep', 'upright', 'marks', 'showvalue', 'readonly', 'disabled', 'reason', 'tap', 'maxwidth', 'controlsize', 'valuewhen', 'reversed', 'nofill', 'fillfrom', 'valuewords', 'tone'] as const;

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
    this.#paintFill(input, share);
    this.#tell(input);
  }

  #painted = false;

  /** No filled part (`nofill`), or one that runs from another value to the thumb (`fillfrom`). A slider with neither is left as it is. */
  #paintFill(input: HTMLInputElement, share: number): void {
    const bare = this.flag('nofill');
    const from = this.count('fillfrom');
    if (!bare && from === undefined) {
      if (this.#painted) {
        input.style.removeProperty('--ir-paint');
        input.style.removeProperty('--ir-progress');
        this.#painted = false;
      }
      return;
    }
    this.#painted = true;
    // Not `--ir-range`: the accent a browser draws its own slider in reads that (1.4.11).
    input.style.setProperty('--ir-progress', 'transparent');
    if (bare) return void input.style.setProperty('--ir-paint', 'var(--slider-rail)');
    const start = this.#share(input, from as number) * 100;
    const [low, high] = [Math.min(start, share), Math.max(start, share)];
    const fill = this.flag('disabled') ? 'var(--color-disabled)' : `var(--color-${this.scaleStep('tone', '') || 'action'})`;
    input.style.setProperty('--ir-paint', `linear-gradient(var(--ir-way, to right), var(--slider-rail) ${low}%, ${fill} ${low}%, ${fill} ${high}%, var(--slider-rail) ${high}%)`);
  }

  /** Where a part beside the track stands for a value: from the other end when the line is reversed. */
  #along(input: HTMLInputElement, value: number): number {
    const share = this.#share(input, value);
    return this.flag('reversed') ? 1 - share : share;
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
      placeAlong(bubble, this.#along(input, value), this.flag('upright'));
    }
    // What a screen reader hears at any value: the number written into the page's own words for it (`valuewords`).
    const phrase = this.getAttribute('valuewords') ?? '';
    if (phrase === '' && !this.hasAttribute('marks') && this.marks === '') return;
    const said = phrase.includes('{value}') ? phrase.replaceAll('{value}', this.#written(value)) : this.#written(value);
    const on = this.#marked().find(mark => mark.value === value)?.label;
    if (on !== undefined && on !== '') input.setAttribute('aria-valuetext', `${said}, ${on}`);
    else if (phrase !== '') input.setAttribute('aria-valuetext', said);
    else input.removeAttribute('aria-valuetext');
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
    // Laid out here, on its own parts, so the atoms' stylesheet carries nothing for a slider that draws neither.
    const upright = this.flag('upright');
    box.className = upright ? 'ir:relative ir:inline-block' : 'ir:relative ir:block';
    // Said as strongly as the atoms' own reset says no padding.
    box.style.setProperty('padding-block-start', shown && !upright ? '1.75em' : '0', 'important');
    box.style.setProperty('padding-inline', upright ? `${shown ? '4em' : '0'} ${marks.length > 0 ? '4em' : '0'}` : '0', 'important');
    const parts: HTMLElement[] = [];
    if (shown) {
      const bubble = document.createElement('span');
      bubble.dataset['irBubble'] = '';
      bubble.setAttribute('aria-hidden', 'true');
      box.toggleAttribute('data-ir-used', this.getAttribute('valuewhen') === 'used');
      bubble.className = `${upright ? '' : 'ir:top-0 '}ir:absolute ir:font-ir-body ir:text-ir-size-small ir:text-ir-ink ir:tabular-nums ir:text-center`;
      Object.assign(bubble.style, { inlineSize: '4em', insetInlineStart: upright ? '0' : '' });
      parts.push(bubble);
    }
    if (marks.length > 0) {
      const scale = document.createElement('span');
      scale.dataset['irMarks'] = '';
      scale.setAttribute('aria-hidden', 'true');
      scale.className = `${upright ? 'ir:absolute ir:top-0 ir:h-full' : 'ir:relative ir:block'} ir:font-ir-body ir:text-ir-size-small ir:text-ir-muted`;
      Object.assign(scale.style, upright ? { insetInlineEnd: '0', inlineSize: '4em' } : { blockSize: '2em' });
      for (const mark of marks) {
        const one = document.createElement('span');
        one.className = `ir:absolute ir:whitespace-nowrap ir:flex ir:items-center ${upright ? 'ir:flex-row ir:gap-ir-1' : 'ir:flex-col'}`;
        if (!upright) one.style.inlineSize = '6em';
        const tick = document.createElement('span');
        tick.className = 'ir:block ir:bg-[var(--pick-line)]';
        Object.assign(tick.style, { inlineSize: upright ? '0.375em' : '1px', blockSize: upright ? '1px' : '0.375em' });
        one.append(tick, mark.label ?? this.#written(mark.value));
        placeAlong(one, this.#along(input, mark.value), upright);
        scale.append(one);
      }
      parts.push(scale);
    }
    this.fillWith(box, [input, ...parts]);
  }

  protected override update(): void {
    super.update();
    // One slider's thumb and row at a step of the controlsize scale (0206).
    const sized = this.space(['controlsize']);
    this.holdClasses('controlsize', sized);
    // `tone` colours the filled part. It is handed down, so a disabled slider's own colour and a filled part set on the input win.
    const tone = this.scaleStep('tone', '');
    if (tone !== '') this.style.setProperty('--ir-range', `var(--color-${tone})`);
    else if (this.style.getPropertyValue('--ir-range') !== '') this.style.removeProperty('--ir-range');
    const input = this.querySelector('input');
    if (input === null) return;
    if (this.#bound !== input) {
      this.#bound = input;
      // Read only: the keys that would move it are taken, and a drag is put back before anything else hears of it.
      input.addEventListener('keydown', event => {
        if (this.flag('readonly') && /^(Arrow|Page|Home|End)/.test(event.key)) return void event.preventDefault();
        // The larger step of Page Up and Page Down, in place of the browser's tenth of the track. With Shift an arrow takes the
        // larger step too, which is ten steps where `bigstep` says none. Which arrow is more follows the way the line runs.
        const paged = event.key === 'PageUp' || event.key === 'PageDown';
        if (!paged && !(event.shiftKey && event.key.startsWith('Arrow'))) return;
        const given = this.count('bigstep');
        const big = given !== undefined && given > 0 ? given : paged ? 0 : 10 * (Number(input.step) || 1);
        if (big === 0) return;
        const backwards = input.matches(':dir(rtl)') || input.style.direction === 'rtl';
        const more = event.key === 'PageUp' || event.key === 'ArrowUp' || event.key === (backwards && !this.flag('upright') ? 'ArrowLeft' : 'ArrowRight');
        event.preventDefault();
        const before = input.value;
        input.value = String(input.valueAsNumber + (more ? big : -big));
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
      // While it is dragged, where `change` waits for the end.
      input.addEventListener('input', () => this.raise('slide', { value: Number(input.value) }));
    }
    if (this.flag('readonly')) input.setAttribute('aria-readonly', 'true');
    else input.removeAttribute('aria-readonly');
    // Upright: the same control, written top to bottom and read from the bottom, so up is more, at the brand's length.
    const upright = this.flag('upright');
    if (upright) {
      input.setAttribute('aria-orientation', 'vertical');
      input.classList.remove('ir:w-full', 'ir:min-h-ir-tap');
    } else input.removeAttribute('aria-orientation');
    Object.assign(input.style, { writingMode: upright ? 'vertical-lr' : '', direction: upright ? 'rtl' : '', inlineSize: upright ? 'var(--slider-length)' : '', blockSize: upright ? 'var(--tap-min)' : '' });
    if (upright) input.style.setProperty('--ir-way', 'to top');
    else input.style.removeProperty('--ir-way');
    // Reversed: the same control, run the other way from the page's own, so the keys and the fill go with it.
    if (this.flag('reversed')) {
      if (upright) {
        input.style.direction = 'ltr';
        input.style.setProperty('--ir-way', 'to bottom');
      } else {
        // Read from `dir`, which asks for no styles: the page may still be half drawn (issue 375).
        input.dir = this.matches(':dir(rtl)') ? 'ltr' : 'rtl';
      }
    } else input.removeAttribute('dir');
    input.classList.toggle('ir:cursor-default', this.flag('readonly'));
    this.#dress(input);
    this.#fill(input);
  }

  protected override read(input: HTMLInputElement): unknown {
    return input.valueAsNumber;
  }
}

reflect(IrSlider);
