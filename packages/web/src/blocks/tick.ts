import { IrBlock } from './base.ts';
import { describeBy, descriptionOf, spokenName } from './described.ts';
import { markRequired, wireControl } from './field.ts';
import { rootOf } from './root.ts';
import { drawIcon, stepIcon } from './icons.ts';

/** The room between a box and its words, from the brand's own setting for each kind. Written out whole for the stylesheet builder. */
const KIND_GAP: Readonly<Record<string, string>> = {
  'ir-checkbox': 'ir:gap-[var(--control-gap)]',
  'ir-radio': 'ir:gap-[var(--radio-gap)]',
  'ir-switch': 'ir:gap-[var(--switch-gap)]',
};

/** How a choice is drawn, apart from the plain line of a box and its words. */
const PICKS = ['none', 'card', 'chip', 'swatch', 'outline'] as const;

/** The forms' data is read on its way out, once for each page or shadow root that holds a choice that is off. */
const heard = new WeakSet<Node>();

/**
 * A disabled choice stays in the Tab order, so the browser would still send it. A native disabled box is left out, so this takes
 * its value out of the form's data as it is gathered.
 */
function keepOut(root: Node): void {
  if (heard.has(root)) return;
  heard.add(root);
  root.addEventListener(
    'formdata',
    event => {
      const { formData, target } = event as FormDataEvent;
      if (!(target instanceof HTMLFormElement)) return;
      for (const one of target.elements) {
        if (!(one instanceof HTMLInputElement) || !one.checked || !one.hasAttribute('data-ir-disabled') || one.name === '') continue;
        if (one.type !== 'checkbox' && one.type !== 'radio') continue;
        const values = formData.getAll(one.name);
        const at = values.indexOf(one.value);
        if (at < 0) continue;
        values.splice(at, 1);
        formData.delete(one.name);
        for (const value of values) formData.append(one.name, value);
      }
    },
    true,
  );
}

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

  /** Back to how it started, after its form was reset. */
  startAgain(): void {
    this.show(this.getAttribute('checked') === 'true');
    if (this.#input !== undefined) this.#input.indeterminate = this.getAttribute('mixed') === 'true';
    this.#keepMark();
  }

  /**
   * A drawn box or radio that is disabled still shows what was chosen: filled in the disabled colour, with its mark in the
   * surface's colour, a pair the floor on the disabled colour already holds to 3 to 1. Written on the box itself, so the
   * atoms' stylesheet carries nothing for it.
   */
  #keepMark(): void {
    const input = this.#input;
    if (input === undefined) return;
    const held = this.flag('disabled') && input.classList.contains('ir:ir-tick-drawn') && (input.checked || input.indeterminate);
    for (const [name, value] of [['border-color', 'var(--color-disabled)'], ['background-color', 'var(--color-disabled)'], ['--button-text', 'var(--color-surface)']] as const) {
      if (held) input.style.setProperty(name, value, 'important');
      else input.style.removeProperty(name);
    }
  }

  /** The box, in the wrapper a switch with words or a symbol in its track draws round it. */
  #track: HTMLElement | undefined;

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
      // A read only box, and a switch that is waiting, take no press. Cancelling the click puts the tick back.
      input.addEventListener('click', event => {
        if (this.flag('readonly') || this.flag('waiting')) event.preventDefault();
      });
      let changed = false;
      input.addEventListener('click', event => {
        // The browser says nothing of a press on the radio that is on, and by now it is on either way: what comes after the press tells.
        changed = false;
        if (!this.flag('clears') || event.defaultPrevented) return;
        setTimeout(() => {
          if (changed || !input.checked || !this.flag('clears')) return;
          this.show(false);
          this.raise('change', { value: '' });
        });
      });
      input.addEventListener('keydown', event => {
        // A browser may make no press of Space on a radio that is already on.
        if (event.key !== ' ' || event.repeat || event.defaultPrevented || !input.checked || !this.flag('clears')) return;
        event.preventDefault();
        input.click();
      });
      input.addEventListener('change', event => {
        changed = true;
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
    const pick = this.choice('look', PICKS, 'none');
    const card = pick === 'card' || pick === 'chip' || pick === 'swatch';
    const place = this.choice('controlplace', ['start', 'end', 'top', 'bottom'] as const, 'start');
    const end = place === 'end';
    const tall = place === 'top' || place === 'bottom';
    const symbol = this.getAttribute('markicon') ?? '';
    // A card draws no box, unless it says which side the box goes: then the box is drawn there and the whole card still presses it.
    const boxed = pick === 'card' && this.hasAttribute('controlplace') && symbol === '';
    const stacked = card && !boxed && pick !== 'chip';
    const shape = pick === 'chip'
      ? 'ir:relative ir:inline-flex ir:ir-pick-chip'
      : pick === 'swatch'
        ? 'ir:relative ir:inline-flex ir:justify-center ir:ir-pick-swatch'
        : stacked
          ? 'ir:relative ir:flex ir:flex-col ir:ir-pick-card'
          : tall
            ? `ir:relative ir:inline-flex ir:flex-col${boxed ? ' ir:ir-pick-card' : ''}`
            : boxed
              ? `ir:relative ir:flex ir:w-full ir:text-start ir:ir-pick-card${end ? ' ir:justify-between' : ''}`
              : end ? 'ir:flex ir:w-full ir:justify-between' : this.hasAttribute('leading') ? 'ir:flex ir:w-fit' : 'ir:inline-flex';
    // The room inside a card, when `padding` names a step: the card's edge reads it, so the class says it and does not take it.
    const room = card ? this.scaleStep('padding', '') : '';
    const filled = this.flag('chosenfill') && pick === 'card' ? 'ir:ir-pick-filled ' : '';
    if (label !== undefined) label.className = `${shape} ${filled}${room === '' ? '' : `ir-pickroom-${room} `}ir:min-h-ir-tap ir:cursor-pointer ir:items-center ${this.scaleStep('gap', '') === '' ? KIND_GAP[this.localName] ?? 'ir:gap-ir-2' : ''} ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink ${this.looks(['size', 'weight', 'leading', 'tracking', 'gap', 'controlsize'])}`.trim();
    const input = this.#input;
    // A checkbox or a radio the page asks to have drawn is drawn from the brand's settings, not the browser's (0063). A switch is always drawn.
    const drawn = (this.flag('drawn') || pick === 'outline' || this.getAttribute('mixedmark') === 'square') && !this.drawnAs.includes('ir-switch');
    input.className = drawn ? `${this.drawnAs} ir:ir-tick-drawn`.replace('ir:accent-ir-action', '') : this.drawnAs;
    if (pick === 'outline') input.classList.add('ir:ir-tick-outline');
    if (this.getAttribute('mixedmark') === 'square') input.classList.add('ir:ir-tick-mixed-square');
    const track = this.looks(['track']);
    if (track !== '') input.className = `${input.className} ${track}`;
    // The filled part in a `tone`: the step's class points what the control reads at it, so it takes no rules of its own.
    const tone = this.scaleStep('tone', '');
    if (tone !== '') input.className = `${input.className} ir:ir-tick-toned ir-ticktone-${tone}`;
    const knob = this.choice('knob', ['plain', 'ring', 'tone'] as const, 'plain');
    if (knob !== 'plain') input.classList.add(`ir:ir-switch-${knob}`);
    if (end || place === 'bottom') input.classList.add('ir:order-last');
    // The card shows which one is chosen, so the input is read and pressed through its label, and not drawn.
    if (card && !boxed) input.className = 'ir:sr-only';
    // A symbol stands where the box would: the input is read and pressed through its label.
    if (symbol !== '') input.className = 'ir:sr-only';
    if (label !== undefined) label.toggleAttribute('data-ir-symbol', symbol !== '');
    if (pick === 'swatch') {
      // With nothing in it, a swatch is a disc in its tone.
      if (label !== undefined) label.toggleAttribute('data-ir-bare', (this.#extras?.length ?? 0) === 0);
      if (label !== undefined) label.className = `${label.className}${tone === '' ? '' : ` ir-ticktone-${tone}`}`;
    }
    input.name = this.getAttribute('name') ?? '';
    const value = this.getAttribute('value');
    if (value !== null) input.value = value;
    input.required = this.flag('required');
    if (this.flag('readonly')) input.setAttribute('aria-readonly', 'true');
    else input.removeAttribute('aria-readonly');
    if (this.flag('readonly')) input.classList.replace('ir:cursor-pointer', 'ir:cursor-default');
    else input.classList.replace('ir:cursor-default', 'ir:cursor-pointer');
    this.dress(input);
    wireControl(input, this.getAttribute('field') ?? '');
    // The setting says how it starts. After that, what the person chose is kept.
    const checked = this.getAttribute('checked');
    if (checked !== this.#applied) {
      this.#applied = checked;
      input.checked = checked === 'true';
      this.marked(input.checked);
    }
    // With a second line the words are a column of the label and that line. The line describes the control and is no part of its name.
    const second = descriptionOf(this);
    let line: HTMLElement = this.#words;
    if (second !== undefined) {
      line = document.createElement('span');
      line.textContent = text;
      this.#words.replaceChildren(line, second);
    } else this.#words.textContent = text;
    markRequired(line, this.flag('required'));
    describeBy(input, second);
    const spoken = spokenName(this, text);
    if (second === undefined && spoken === text) input.removeAttribute('aria-label');
    else input.setAttribute('aria-label', spoken);
    this.#lead(stacked);
    this.#symbols(input, symbol);
    this.#chip(pick === 'chip' || pick === 'swatch');
    this.#inTrack(input);
    this.#enter(input);
    if (this.flag('disabled')) keepOut(this.isConnected ? rootOf(this) : this.ownerDocument);
    // A box in a grid's row is named by its words for a screen reader, and shows only the box (issue 229).
    // With the control at the end, the words keep the symbol beside them and push the control away.
    const unseen = this.flag('labelunseen') || pick === 'swatch';
    const placed = unseen ? 'ir:sr-only' : stacked ? 'ir:order-last' : end && this.#icon !== undefined ? 'ir:me-auto' : '';
    this.#words.className = second === undefined ? placed : `ir:flex ir:flex-col ${placed}`.trim();
    this.#keepMark();
    // The words in a tone of their own, such as muted, held readable as any words are.
    const worded = this.flag('disabled') ? '' : this.scaleStep('wordstone', '');
    if (worded !== '') this.#words.classList.add(`ir-tone-${worded}`);
    // The chosen fill in a tone, on a chip or a filled card: the surface colour is its words', which every tone holds against.
    const chosen = this.scaleStep('chosentone', '');
    const outlined = pick === 'chip' && this.choice('chosenlook', ['fill', 'outline'] as const, 'fill') === 'outline';
    if (chosen !== '' && label !== undefined) label.className = `${label.className} ir-ticktone-${chosen} ${outlined ? 'ir:ir-chip-outlined' : 'ir:ir-chosen-toned'}`;
    const washed = this.scaleStep('chosenwash', '');
    if (washed !== '' && label !== undefined) label.className = `${label.className} ir-chosenwash-${washed}`;
  }

  /** The symbol that stands for the box (`markicon`), empty while off and filled while on: a change of shape, not of colour alone. */
  #symbols(input: HTMLInputElement, name: string): void {
    const label = this.#label;
    if (label === undefined) return;
    const old = label.querySelector<HTMLElement>(':scope > [data-ir-boxicon]');
    const half = this.getAttribute('markpart') ?? '';
    const size = this.scaleStep('iconsize', '');
    const tone = this.flag('disabled') ? '' : this.scaleStep('tone', '');
    const empty = this.flag('disabled') ? '' : this.scaleStep('emptytone', '');
    const made = `${name} ${half} ${size} ${tone} ${empty}`.trimEnd();
    if (name === '') return void old?.remove();
    if (old?.dataset['irBoxicon'] === made) return;
    old?.remove();
    const box = document.createElement('span');
    box.dataset['irLead'] = '';
    box.dataset['irBoxicon'] = made;
    if (half === 'first' || half === 'second') box.dataset['irHalf'] = half;
    box.setAttribute('aria-hidden', 'true');
    for (const [state, icon] of [['off', name], ['on', `${name}-filled`]] as const) {
      const one = drawIcon(icon);
      one.setAttribute('data-ir-when-mark', state);
      stepIcon(one, size, state === 'on' ? tone : empty);
      box.append(one);
    }
    input.after(box);
  }

  /** The tick a chip or a swatch shows while chosen, so being chosen never rests on colour. */
  #chip(wanted: boolean): void {
    const label = this.#label;
    if (label === undefined) return;
    const old = label.querySelector(':scope > [data-ir-picktick]');
    if (!wanted) return void old?.remove();
    if (old !== null) return;
    const tick = document.createElement('span');
    tick.dataset['irLead'] = '';
    tick.dataset['irPicktick'] = '';
    tick.setAttribute('aria-hidden', 'true');
    tick.append(drawIcon('check'));
    this.#words?.before(tick);
  }

  /**
   * Words inside a switch's track, or a symbol on its knob. Both are pictures: the switch says on or off itself. The box is
   * wrapped, once, only for a switch that asks for one of them.
   */
  #inTrack(input: HTMLInputElement): void {
    const on = this.getAttribute('checkedwords') ?? '';
    const off = this.getAttribute('uncheckedwords') ?? '';
    const icon = this.getAttribute('knobicon') ?? '';
    if (on === '' && off === '' && icon === '') {
      if (this.#track === undefined) return;
      this.#track.replaceWith(input);
      this.#track = undefined;
      return;
    }
    let track = this.#track ?? input.closest<HTMLElement>('[data-ir-switchtrack]') ?? undefined;
    if (track === undefined) {
      track = document.createElement('span');
      // Its own name: a slider's strip and a gradient's track are styled by `data-ir-track`.
      track.dataset['irSwitchtrack'] = '';
      input.before(track);
      track.append(input);
    }
    this.#track = track;
    // The track grows to hold the longer of its two words beside the knob.
    const long = Math.max(on.length, off.length);
    if (long > 0) track.style.setProperty('--ir-words', `${long}ch`);
    else track.style.removeProperty('--ir-words');
    const parts: HTMLElement[] = [input];
    for (const [name, words] of [['on', on], ['off', off]] as const) {
      if (words === '') continue;
      const span = document.createElement('span');
      span.dataset['irTrackwords'] = name;
      span.setAttribute('aria-hidden', 'true');
      span.textContent = words;
      parts.push(span);
    }
    if (icon !== '') {
      const knob = document.createElement('span');
      knob.dataset['irKnobicon'] = '';
      knob.setAttribute('aria-hidden', 'true');
      for (const [state, name] of [['off', icon], ['on', `${icon}-filled`]] as const) {
        const one = drawIcon(name);
        one.setAttribute('data-ir-when-mark', state);
        knob.append(one);
      }
      parts.push(knob);
    }
    track.replaceChildren(...parts);
  }

  readonly #entered = new WeakSet<HTMLInputElement>();

  /** What Enter does (`byenter`): a box may leave its form alone, and a switch may send it as a text field does. */
  #enter(input: HTMLInputElement): void {
    if (this.#entered.has(input) || !this.hasAttribute('byenter')) return;
    this.#entered.add(input);
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter' && this.getAttribute('byenter') === 'nothing') event.preventDefault();
    });
  }

  /** The symbol of `icon`, before the words. It is a picture, hidden from a screen reader, so the words alone name the control. */
  #lead(card: boolean): void {
    const name = this.getAttribute('icon') ?? '';
    // A block a server drew already holds its symbol.
    this.#icon ??= this.#label?.querySelector<HTMLElement>(':scope > [data-ir-lead]:not([data-ir-picktick])') ?? undefined;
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
