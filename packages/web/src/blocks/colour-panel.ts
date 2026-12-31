import { channels, darkMark, FORMATS, fromChannels, fromLightness, readColour, toLightness, writeColour, type Format, type Hsv } from '../colour.ts';
import { IrBlock, reflect } from './base.ts';
import { place } from './dial.ts';
import { wireControl } from './field.ts';
import { nextId } from './ids.ts';

const PARTS = ['area', 'hue', 'wheel', 'saturation', 'brightness', 'lightness', 'red', 'green', 'blue', 'alpha', 'typed', 'screen', 'swatches'] as const;
type Part = (typeof PARTS)[number];
type Channel = 'hue' | 'saturation' | 'brightness' | 'lightness' | 'red' | 'green' | 'blue' | 'alpha';

/** The most a channel's slider goes to. */
const MOST: Readonly<Record<Channel, number>> = { hue: 360, saturation: 100, brightness: 100, lightness: 100, red: 255, green: 255, blue: 255, alpha: 100 };

/** The part of a colour one channel's slider shows. */
function held(colour: Hsv, channel: Channel): number {
  if (channel === 'hue') return colour.h;
  if (channel === 'saturation') return colour.s * 100;
  if (channel === 'brightness') return colour.v * 100;
  if (channel === 'lightness') return toLightness(colour).lightness * 100;
  if (channel === 'alpha') return colour.a * 100;
  return channels(colour)[channel === 'red' ? 0 : channel === 'green' ? 1 : 2];
}

/** The colour with one channel moved. */
function moved(colour: Hsv, channel: Channel, value: number): Hsv {
  if (channel === 'hue') return { ...colour, h: value };
  if (channel === 'saturation') return { ...colour, s: value / 100 };
  if (channel === 'brightness') return { ...colour, v: value / 100 };
  if (channel === 'alpha') return { ...colour, a: value / 100 };
  if (channel === 'lightness') return fromLightness(colour.h, toLightness(colour).saturation, value / 100, colour.a);
  const [r, g, b] = channels(colour);
  return fromChannels(channel === 'red' ? value : r, channel === 'green' ? value : g, channel === 'blue' ? value : b, colour.a, colour.h);
}

interface Swatch {
  readonly value: string;
  readonly label: string;
}

const span = (mark: string): HTMLSpanElement => {
  const made = document.createElement('span');
  made.setAttribute(mark, '');
  return made;
};

/**
 * `ir-colour-panel`: a colour picked from an area, sliders, typed words, the screen or ready swatches (0195). Props: `field`,
 * `name`, `value`, `format`, `parts`, `swatches`, `opens`. Event: `change` with `{ value }`.
 *
 * Each part is drawn only when it has its words. Every one is reached and moved with the keyboard: the area's handle moves with
 * the arrows and also takes one press, so nothing needs a drag, and each slider is the browser's own. The value goes with a
 * form under `name`. The colours drawn are the value's own and the swatches', read as numbers.
 */
export class IrColourPanel extends IrBlock {
  static readonly observedAttributes = ['field', 'name', 'value', 'format', 'parts', 'swatches', 'opens', 'controlsize', 'disabled', 'reason', 'readonly', 'label', 'arealabel', 'huelabel', 'saturationlabel', 'brightnesslabel', 'lightnesslabel', 'redlabel', 'greenlabel', 'bluelabel', 'alphalabel', 'typedlabel', 'screenlabel', 'badwords'] as const;

  declare field: string;
  declare value: string;
  declare parts: unknown;
  declare swatches: unknown;

  /** The setting that says where it stands, and the way the page drawer shows it again after a save that did not work (0093). */
  readonly turns = 'value';

  #colour: Hsv = { h: 0, s: 0, v: 0, a: 1 };
  #applied: string | null = null;
  #started: string | undefined;
  #made = '';
  #root: HTMLElement | undefined;
  #sent: HTMLInputElement | undefined;
  #sliders = new Map<Channel, HTMLInputElement>();
  #area: HTMLElement | undefined;
  #knob: HTMLElement | undefined;
  #wheelFace: HTMLElement | undefined;
  #typed: HTMLInputElement | undefined;
  #shown: HTMLElement | undefined;
  #words: HTMLElement | undefined;

  putBack(value: unknown): void {
    this.#take(String(value ?? ''));
    this.#paint();
  }

  startAgain(): void {
    this.#take(this.#started ?? this.getAttribute('value') ?? '');
    this.#paint();
  }

  #take(text: string): void {
    this.#colour = readColour(text) ?? { h: 0, s: 0, v: 0, a: 1 };
  }

  #format(): Format {
    return this.choice('format', FORMATS, 'hex');
  }

  #list(name: 'parts' | 'swatches'): unknown[] {
    let given: unknown = this[name];
    if (typeof given === 'string') {
      try {
        given = given.trim() === '' ? [] : (JSON.parse(given) as unknown);
      } catch {
        console.warn(`InRegisterAi: the ${name} attribute of colour-panel is not JSON, so it is not used.`);
        given = [];
      }
    }
    return Array.isArray(given) ? given : [];
  }

  #parts(): readonly Part[] {
    const asked = this.#list('parts').filter((one): one is Part => PARTS.includes(one as Part));
    if (asked.length > 0) return asked;
    return this.#format().endsWith('a') ? ['area', 'hue', 'alpha', 'typed'] : ['area', 'hue', 'typed'];
  }

  #word(name: string): string {
    return this.getAttribute(name) ?? '';
  }

  #locked(): boolean {
    return this.flag('readonly') || this.flag('disabled');
  }

  /** A person picked this colour: show it, send it and tell the page. A read only or disabled one is put back. */
  #pick(colour: Hsv, tell: boolean): void {
    if (!this.#locked()) this.#colour = colour;
    this.#paint();
    if (tell && !this.#locked()) this.raise('change', { value: writeColour(this.#colour, this.#format()) });
  }

  #slider(channel: Channel): HTMLElement | undefined {
    const words = this.#word(`${channel}label`);
    if (words === '') return undefined;
    const label = document.createElement('label');
    label.className = 'ir:flex ir:flex-col ir:font-ir-body ir:text-ir-size-small ir:text-ir-ink';
    const input = document.createElement('input');
    input.type = 'range';
    input.min = '0';
    input.max = String(MOST[channel]);
    input.step = '1';
    input.className = 'ir:ir-focus ir:ir-slider ir:ir-colour-track ir:min-h-ir-tap ir:w-full ir:min-w-0';
    input.dataset['irChannel'] = channel;
    for (const type of ['input', 'change']) {
      input.addEventListener(type, event => {
        event.stopPropagation();
        this.#pick(moved(this.#colour, channel, input.valueAsNumber), type === 'change');
      });
    }
    label.append(words, input);
    this.#sliders.set(channel, input);
    return label;
  }

  /** The square of saturation across and brightness up, for the hue in force. Its handle is one stop, moved with the arrows. */
  #square(): HTMLElement | undefined {
    const words = this.#word('arealabel');
    if (words === '' || this.#word('saturationlabel') === '' || this.#word('brightnesslabel') === '') return undefined;
    const area = span('data-ir-area');
    // A colour square's two axes are not words, so they do not turn round on a right to left page.
    area.dir = 'ltr';
    const knob = span('data-ir-knob');
    knob.tabIndex = 0;
    knob.setAttribute('role', 'slider');
    knob.setAttribute('aria-label', words);
    knob.setAttribute('aria-valuemin', '0');
    knob.setAttribute('aria-valuemax', '100');
    knob.className = 'ir:ir-focus';
    const to = (s: number, v: number, tell: boolean): void => this.#pick({ ...this.#colour, s: Math.min(1, Math.max(0, s)), v: Math.min(1, Math.max(0, v)) }, tell);
    knob.addEventListener('keydown', event => {
      const step = event.shiftKey ? 0.1 : 0.01;
      const { s, v } = this.#colour;
      const next: Partial<Record<string, readonly [number, number]>> = {
        ArrowRight: [s + step, v],
        ArrowLeft: [s - step, v],
        ArrowUp: [s, v + step],
        ArrowDown: [s, v - step],
        PageUp: [s, v + 0.1],
        PageDown: [s, v - 0.1],
        Home: [0, v],
        End: [1, v],
      };
      const found = next[event.key];
      if (found === undefined) return;
      event.preventDefault();
      to(found[0], found[1], true);
    });
    const at = (event: PointerEvent, tell: boolean): void => {
      const box = area.getBoundingClientRect();
      to((event.clientX - box.left) / box.width, 1 - (event.clientY - box.top) / box.height, tell);
    };
    let pressed = false;
    area.addEventListener('pointerdown', event => {
      if (event.button !== 0 || this.#locked()) return;
      event.preventDefault();
      pressed = true;
      area.setPointerCapture(event.pointerId);
      knob.focus({ preventScroll: true });
      at(event, false);
    });
    area.addEventListener('pointermove', event => {
      if (pressed) at(event, false);
    });
    area.addEventListener('pointerup', event => {
      if (!pressed) return;
      pressed = false;
      at(event, true);
    });
    area.addEventListener('pointercancel', () => (pressed = false));
    area.append(knob);
    this.#area = area;
    this.#knob = knob;
    return area;
  }

  /** The hue as a ring, in place of its slider: one stop, turned with the arrows, and set by one press on the ring. */
  #wheel(): HTMLElement | undefined {
    const words = this.#word('huelabel');
    if (words === '') return undefined;
    const face = document.createElement('div');
    face.setAttribute('role', 'slider');
    face.setAttribute('aria-label', words);
    face.setAttribute('aria-valuemin', '0');
    face.setAttribute('aria-valuemax', '359');
    face.tabIndex = 0;
    face.dataset['irDial'] = 'hues';
    face.className = 'ir:ir-dial ir:ir-focus-inset';
    const thumb = span('data-ir-thumb');
    thumb.setAttribute('aria-hidden', 'true');
    face.append(thumb);
    const to = (h: number, tell: boolean): void => this.#pick({ ...this.#colour, h: ((Math.round(h) % 360) + 360) % 360 }, tell);
    face.addEventListener('keydown', event => {
      const step = event.shiftKey ? 10 : 1;
      const h = Math.round(this.#colour.h);
      const next: Partial<Record<string, number>> = { ArrowRight: h + step, ArrowUp: h + step, ArrowLeft: h - step, ArrowDown: h - step, PageUp: h + 30, PageDown: h - 30, Home: 0, End: 359 };
      const found = next[event.key];
      if (found === undefined) return;
      event.preventDefault();
      to(found, true);
    });
    const at = (event: PointerEvent, tell: boolean): void => {
      const box = face.getBoundingClientRect();
      const turn = Math.atan2(event.clientX - box.left - box.width / 2, box.top + box.height / 2 - event.clientY) / (2 * Math.PI);
      to(turn * 360, tell);
    };
    let pressed = false;
    face.addEventListener('pointerdown', event => {
      if (event.button !== 0 || this.#locked()) return;
      event.preventDefault();
      pressed = true;
      face.focus({ preventScroll: true });
      face.setPointerCapture?.(event.pointerId);
      at(event, false);
    });
    face.addEventListener('pointermove', event => {
      if (pressed) at(event, false);
    });
    face.addEventListener('pointerup', event => {
      if (!pressed) return;
      pressed = false;
      at(event, true);
    });
    face.addEventListener('pointercancel', () => (pressed = false));
    this.#wheelFace = face;
    return face;
  }

  #box(): HTMLElement | undefined {
    const words = this.#word('typedlabel');
    const bad = this.#word('badwords');
    if (words === '' || bad === '') return undefined;
    const label = document.createElement('label');
    label.className = 'ir:flex ir:flex-col ir:font-ir-body ir:text-ir-size-small ir:text-ir-ink';
    const input = document.createElement('input');
    input.type = 'text';
    input.spellcheck = false;
    input.autocomplete = 'off';
    input.className = 'ir:ir-focus ir:ir-frame-field ir:min-h-ir-field ir:w-full ir:min-w-0 ir:rounded-ir-control ir:bg-ir-field-surface ir:px-ir-field-x ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink';
    const note = document.createElement('span');
    note.id = nextId('ir-colour-bad');
    note.setAttribute('role', 'alert');
    note.className = 'ir:text-ir-size-small ir:text-ir-ink';
    input.addEventListener('input', event => event.stopPropagation());
    input.addEventListener('change', event => {
      event.stopPropagation();
      const colour = readColour(input.value);
      // Words that are no colour stay where they are, marked wrong, with why, until they are put right.
      note.textContent = colour === undefined ? bad : '';
      if (colour === undefined) {
        input.setAttribute('aria-invalid', 'true');
        input.setAttribute('aria-describedby', note.id);
        return;
      }
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
      this.#pick(colour, true);
    });
    label.append(words, input, note);
    this.#typed = input;
    return label;
  }

  /** The browser's own eye dropper, where it has one. With none, no button is drawn. */
  #dropper(): HTMLElement | undefined {
    const words = this.#word('screenlabel');
    const Dropper = (globalThis as { EyeDropper?: new () => { open(): Promise<{ sRGBHex: string }> } }).EyeDropper;
    if (words === '' || Dropper === undefined) return undefined;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = words;
    button.className = 'ir:ir-focus ir:ir-frame-tier ir:min-h-ir-tap ir:cursor-pointer ir:rounded-ir-control ir:bg-ir-surface ir:px-ir-3 ir:font-ir-body ir:text-ir-size-small ir:text-ir-ink';
    button.addEventListener('click', () => {
      new Dropper().open().then(
        ({ sRGBHex }) => {
          const colour = readColour(sRGBHex);
          if (colour !== undefined) this.#pick({ ...colour, a: this.#colour.a }, true);
        },
        // Closed with no colour taken: nothing changes.
        () => {},
      );
    });
    return button;
  }

  #ready(): HTMLElement | undefined {
    const words = this.#word('label');
    const list = this.#list('swatches').filter((one): one is Swatch => typeof (one as Swatch | null)?.value === 'string' && typeof (one as Swatch).label === 'string' && (one as Swatch).label !== '');
    if (words === '' || list.length === 0) return undefined;
    const set = span('data-ir-swatches');
    set.setAttribute('role', 'radiogroup');
    set.setAttribute('aria-label', words);
    const name = nextId('ir-swatches');
    for (const one of list) {
      const colour = readColour(one.value);
      if (colour === undefined) continue;
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = name;
      // It belongs to no form: the panel sends the value itself.
      input.setAttribute('form', `${name}-none`);
      input.value = writeColour(colour, 'hexa');
      input.className = 'ir:sr-only';
      input.setAttribute('aria-label', one.label);
      input.addEventListener('input', event => event.stopPropagation());
      input.addEventListener('change', event => {
        event.stopPropagation();
        this.#pick(colour, true);
      });
      const chip = span('data-ir-chip');
      chip.style.setProperty('--ir-colour', writeColour(colour, 'hexa'));
      chip.style.setProperty('--ir-mark', darkMark(colour) ? 'black' : 'white');
      label.title = one.label;
      label.append(input, chip);
      set.append(label);
    }
    return set;
  }

  #build(): void {
    const parts = this.#parts();
    const root = span('data-ir-panel');
    this.#sliders = new Map();
    this.#area = this.#knob = this.#wheelFace = this.#typed = this.#shown = this.#words = undefined;
    for (const part of parts) {
      const made = part === 'area' ? this.#square() : part === 'wheel' ? this.#wheel() : part === 'typed' ? this.#box() : part === 'screen' ? this.#dropper() : part === 'swatches' ? this.#ready() : this.#slider(part);
      if (made !== undefined) root.append(made);
    }
    this.#sent = document.createElement('input');
    this.#sent.type = 'hidden';
    const label = this.#word('label');
    let top: HTMLElement = root;
    if (this.flag('opens') && label !== '') {
      const box = document.createElement('div');
      box.id = nextId('ir-colour-panel');
      box.popover = 'auto';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-label', label);
      box.className = 'ir:ir-frame-overlay ir:fixed ir:m-0 ir:rounded-ir-card ir:bg-ir-surface ir:p-ir-3 ir:text-ir-ink';
      box.append(root);
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('popovertarget', box.id);
      button.setAttribute('aria-haspopup', 'dialog');
      button.className = 'ir:ir-focus ir:ir-frame-field ir:inline-flex ir:min-h-ir-field ir:cursor-pointer ir:items-center ir:gap-ir-2 ir:rounded-ir-control ir:bg-ir-field-surface ir:px-ir-field-x ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink';
      this.#shown = span('data-ir-chip');
      this.#shown.setAttribute('aria-hidden', 'true');
      this.#words = document.createElement('span');
      button.classList.add(...this.looks(['controlsize']).split(' ').filter(name => name !== ''));
      button.append(this.#shown, label, this.#words);
      // Opened under its button, and inside the window.
      box.addEventListener('toggle', () => {
        if (!box.matches(':popover-open')) return;
        const at = button.getBoundingClientRect();
        const { offsetWidth: wide, offsetHeight: high } = box;
        box.style.insetInlineStart = 'auto';
        box.style.left = `${Math.max(0, Math.min(at.left, innerWidth - wide))}px`;
        box.style.top = `${at.bottom + high > innerHeight ? Math.max(0, at.top - high) : at.bottom}px`;
      });
      top = span('data-ir-opens');
      top.append(button, box);
    }
    this.#root?.remove();
    this.#root = top;
    this.prepend(top, this.#sent);
  }

  #paint(): void {
    const colour = this.#colour;
    const written = writeColour(colour, this.#format());
    const solid = writeColour(colour, 'hex');
    if (this.#sent !== undefined) {
      this.#sent.value = written;
      this.#sent.name = this.#word('name');
      // As a native control that is off, it sends nothing.
      this.#sent.disabled = this.flag('disabled');
    }
    for (const [channel, input] of this.#sliders) {
      const value = Math.round(held(colour, channel));
      if (Math.round(input.valueAsNumber) !== value) input.value = String(value);
      const unit = channel === 'hue' ? '°' : channel === 'red' || channel === 'green' || channel === 'blue' ? '' : '%';
      input.setAttribute('aria-valuetext', `${value}${unit}`);
      // The track shows what each place along it would pick, and the thumb is the colour held.
      const stops = Array.from({ length: channel === 'hue' ? 7 : 3 }, (_, at) => at / (channel === 'hue' ? 6 : 2)).map(share => {
        const there = moved(channel === 'hue' ? { h: 0, s: 1, v: 1, a: 1 } : { ...colour, a: 1 }, channel, share * MOST[channel]);
        return writeColour(channel === 'alpha' ? { ...there, a: share } : there, 'hexa');
      });
      input.style.setProperty('--ir-paint', `linear-gradient(to right, ${stops.join(', ')})${channel === 'alpha' ? ', var(--ir-checks)' : ''}`);
      input.style.setProperty('--ir-range', 'transparent');
      input.style.setProperty('--slider-thumb-surface', solid);
      input.style.setProperty('--slider-thumb-hover', solid);
    }
    if (this.#area !== undefined && this.#knob !== undefined) {
      this.#area.style.setProperty('--ir-hue', writeColour({ h: colour.h, s: 1, v: 1, a: 1 }, 'hex'));
      this.#knob.style.insetInlineStart = `${colour.s * 100}%`;
      this.#knob.style.insetBlockStart = `${(1 - colour.v) * 100}%`;
      this.#knob.style.setProperty('--ir-colour', solid);
      this.#knob.setAttribute('aria-valuenow', String(Math.round(colour.s * 100)));
      this.#knob.setAttribute('aria-valuetext', `${this.#word('saturationlabel')} ${Math.round(colour.s * 100)}%, ${this.#word('brightnesslabel')} ${Math.round(colour.v * 100)}%`);
    }
    if (this.#wheelFace !== undefined) {
      const hue = Math.round(colour.h) % 360;
      this.#wheelFace.setAttribute('aria-valuenow', String(hue));
      this.#wheelFace.setAttribute('aria-valuetext', `${hue}°`);
      this.#wheelFace.style.setProperty('--slider-thumb-surface', solid);
      place(this.#wheelFace.firstElementChild as HTMLElement, hue / 360);
    }
    if (this.#typed !== undefined && this.#typed.getAttribute('aria-invalid') === null) this.#typed.value = written;
    this.#shown?.style.setProperty('--ir-colour', writeColour(colour, 'hexa'));
    if (this.#words !== undefined) this.#words.textContent = written;
    for (const input of this.querySelectorAll<HTMLInputElement>('[data-ir-swatches] input')) input.checked = input.value === writeColour(colour, 'hexa');
  }

  protected override update(): void {
    this.paint('ir:block ir:min-w-0');
    const value = this.getAttribute('value');
    if (value !== this.#applied) {
      this.#applied = value;
      this.#started ??= value ?? undefined;
      if (value !== null) this.#take(value);
    }
    const made = JSON.stringify([this.#parts(), this.#list('swatches'), this.flag('opens'), this.scaleStep('controlsize', ''), IrColourPanel.observedAttributes.filter(name => name.endsWith('label') || name === 'badwords').map(name => this.#word(name))]);
    if (made !== this.#made || this.#root?.parentElement !== this) {
      this.#made = made;
      this.#build();
    }
    this.#paint();
    if (this.#typed !== undefined) this.#typed.readOnly = this.flag('readonly');
    for (const slider of this.#sliders.values()) slider.setAttribute('aria-readonly', String(this.flag('readonly')));
    this.#knob?.setAttribute('aria-readonly', String(this.flag('readonly')));
    this.#wheelFace?.setAttribute('aria-readonly', String(this.flag('readonly')));
    this.#wheelFace?.setAttribute('aria-disabled', String(this.flag('disabled')));
    this.#knob?.setAttribute('aria-disabled', String(this.flag('disabled')));
    // A field-label names the first thing a person would go to.
    const main = this.#typed ?? this.querySelector<HTMLElement>('button[popovertarget]') ?? this.#sliders.values().next().value ?? this.#knob;
    if (main !== undefined) wireControl(main, this.#word('field'));
  }
}

reflect(IrColourPanel);
