import { CHANNELS, FORMATS, held, MOST, moved, readColour, writeColour, type Channel, type Format, type Hsv } from '../colour.ts';
import { IrBlock, reflect } from './base.ts';
import { place } from './dial.ts';
import { wireControl } from './field.ts';
import { holdWidth } from './inline.ts';
import { sentAs } from './sent.ts';

const SHAPES = ['square', 'ring', 'strip', 'chip'] as const;
type Shape = (typeof SHAPES)[number];
/** Where a key takes a slider that goes from 0 to `most`, or nothing where the key is not one of its own. */
function keyed(key: string, at: number, most: number, small: number, big: number): number | undefined {
  const next: Partial<Record<string, number>> = { ArrowRight: at + small, ArrowUp: at + small, ArrowLeft: at - small, ArrowDown: at - small, PageUp: at + big, PageDown: at - big, Home: 0, End: most };
  const found = next[key];
  return found === undefined ? undefined : Math.min(most, Math.max(0, found));
}

/**
 * `ir-colour-area`: one way of picking part of a colour (0214): a square of shades, a ring of hues, a strip for one channel, or
 * a chip that only shows the colour. Props: `field`, `value`, `format`, `shape`, `channel`, `disabled`, `reason`, `readonly`, `boxwidth`, `ratio`,
 * `valueplace`. Event: `change` with `{ value }`, the whole colour.
 *
 * It keeps one control, a slider of the ARIA Authoring Practices: the arrows move it, one press sets it, so nothing needs a drag.
 * Typed words, ready colours and the screen's own picker are other blocks, joined to it by a composition that holds the value.
 */
export class IrColourArea extends IrBlock {
  static readonly observedAttributes = ['field', 'value', 'format', 'shape', 'channel', 'disabled', 'reason', 'readonly', 'controlsize', 'round', 'name', 'xname', 'yname', 'showvalue', 'upright', 'label', 'saturationlabel', 'brightnesslabel', 'badwords', 'stops', 'boxwidth', 'ratio', 'valueplace'] as const;

  declare stops: unknown;
  declare field: string;
  declare value: string;

  #colour: Hsv = { h: 0, s: 0, v: 0, a: 1 };
  #applied: string | null = null;
  #made = '';
  #root: HTMLElement | undefined;
  #control: HTMLElement | undefined;
  #knob: HTMLElement | undefined;
  #note: HTMLElement | undefined;
  #written: HTMLElement | undefined;
  /** What a form is sent: one hidden input for each name given. */
  #sent: readonly HTMLInputElement[] = [];

  /** The strip stands upright: its number goes from the bottom. */
  #tall(): boolean {
    return this.#shape() === 'strip' && this.flag('upright');
  }

  /** Back to how it started, after its form was reset. */
  startAgain(): void {
    this.#colour = readColour(this.getAttribute('value') ?? '') ?? { h: 0, s: 0, v: 0, a: 1 };
    this.#draw();
  }

  /** What a form is sent under `name`, `xname` and `yname`. A disabled one sends nothing; a read only one is sent. */
  #send(): void {
    const colour = this.#colour;
    const across = this.#shape() === 'square' ? Math.round(colour.s * 100) : Math.round(held(colour, this.#channel()));
    const wanted = ([['name', writeColour(colour, this.#format())], ['xname', String(across)], ['yname', String(Math.round(colour.v * 100))]] as const).flatMap(([setting, value]) => (this.#word(setting) === '' ? [] : [[this.#word(setting), value] as const]));
    if (wanted.length > 0 || this.#sent.length > 0) this.#sent = sentAs(this, wanted, this.flag('disabled'));
  }

  #shape(): Shape {
    return this.choice('shape', SHAPES, 'square');
  }

  #channel(): Channel {
    return this.#shape() === 'ring' ? 'hue' : this.choice('channel', CHANNELS, 'hue');
  }

  #format(): Format {
    return this.choice('format', FORMATS, 'hex');
  }

  #word(name: string): string {
    return this.getAttribute(name) ?? '';
  }

  #locked(): boolean {
    return this.flag('readonly') || this.flag('disabled');
  }

  /** A person picked this colour: show it and tell the page. A read only or disabled one is put back. */
  #pick(colour: Hsv, tell: boolean): void {
    if (!this.#locked()) this.#colour = colour;
    this.#draw();
    if (tell && !this.#locked()) this.raise('change', { value: writeColour(this.#colour, this.#format()) });
  }

  #key(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (this.#shape() === 'square') {
      const { s, v } = this.#colour;
      const step = event.shiftKey ? 0.1 : 0.01;
      const to: Partial<Record<string, readonly [number, number]>> = { ArrowRight: [s + step, v], ArrowLeft: [s - step, v], ArrowUp: [s, v + step], ArrowDown: [s, v - step], PageUp: [s, v + 0.1], PageDown: [s, v - 0.1], Home: [0, v], End: [1, v] };
      const found = to[event.key];
      if (found === undefined) return;
      event.preventDefault();
      this.#pick({ ...this.#colour, s: Math.min(1, Math.max(0, found[0])), v: Math.min(1, Math.max(0, found[1])) }, true);
      return;
    }
    const channel = this.#channel();
    const most = channel === 'hue' ? 359 : MOST[channel];
    const big = channel === 'hue' ? 30 : Math.round(most / 10);
    const found = keyed(event.key, Math.round(held(this.#colour, channel)), most, event.shiftKey ? 10 : 1, big);
    if (found === undefined) return;
    event.preventDefault();
    this.#pick(moved(this.#colour, channel, found), true);
  }

  /** The colour where the pointer is. */
  #at(event: PointerEvent): Hsv {
    const box = (this.#root as HTMLElement).getBoundingClientRect();
    const across = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    const shape = this.#shape();
    const up = 1 - Math.min(1, Math.max(0, (event.clientY - box.top) / box.height));
    if (shape === 'square') return { ...this.#colour, s: across, v: up };
    if (shape === 'strip') return moved(this.#colour, this.#channel(), Math.round((this.#tall() ? up : across) * MOST[this.#channel()]));
    const turn = Math.atan2(event.clientX - box.left - box.width / 2, box.top + box.height / 2 - event.clientY) / (2 * Math.PI);
    return { ...this.#colour, h: (Math.round(turn * 360) + 360) % 360 };
  }

  #build(): void {
    const shape = this.#shape();
    // What a server drew is taken over, the first time: later parts are made anew, so nothing listens twice.
    const first = this.#root === undefined;
    // By their places, since nothing said on them is taken on trust: the colour, then the chip's words.
    const [drawn, said] = first ? [...this.querySelectorAll(':scope > span:not([data-ir-reason], [data-ir-said])')] : [];
    const root = this.claim(drawn, 'span');
    this.#control = this.#knob = undefined;
    this.#note = undefined;
    if (shape === 'chip') {
      root.setAttribute('data-ir-chip', '');
      this.keepOnly(root);
    } else {
      const knob = this.claim(root.firstElementChild, 'span');
      this.keepOnly(knob);
      // The square's handle is the slider; a ring and a strip are one slider each, whole.
      const control = shape === 'square' ? knob : root;
      control.tabIndex = 0;
      control.setAttribute('role', 'slider');
      if (shape === 'ring') {
        root.dataset['irDial'] = 'hues';
        root.className = 'ir:ir-dial ir:ir-focus-inset';
        knob.setAttribute('data-ir-thumb', '');
        knob.setAttribute('aria-hidden', 'true');
      } else {
        root.setAttribute(shape === 'square' ? 'data-ir-area' : 'data-ir-strip', '');
        // A colour's axes are not words, so they do not turn round on a right to left page.
        root.dir = 'ltr';
        knob.setAttribute('data-ir-knob', '');
        control.className = shape === 'square' ? 'ir:ir-focus' : 'ir:ir-focus ir:block ir:min-h-ir-tap ir:rounded-ir-control';
      }
      this.keepOnly(root, knob);
      if (knob.parentNode !== root) root.append(knob);
      control.addEventListener('keydown', event => this.#key(event));
      let pressed = false;
      root.addEventListener('pointerdown', event => {
        if (event.button !== 0 || this.#locked()) return;
        event.preventDefault();
        pressed = true;
        root.setPointerCapture?.(event.pointerId);
        control.focus({ preventScroll: true });
        this.#pick(this.#at(event), false);
      });
      root.addEventListener('pointermove', event => {
        if (pressed) this.#pick(this.#at(event), false);
      });
      root.addEventListener('pointerup', event => {
        if (!pressed) return;
        pressed = false;
        this.#pick(this.#at(event), true);
      });
      root.addEventListener('pointercancel', () => (pressed = false));
      this.#control = control;
      this.#knob = knob;
    }
    this.#root = root;
    if (root.parentNode !== this) this.prepend(root);
    if (shape === 'chip') this.#warn(said);
    this.keepOnly(this, root, this.#note, this.#written, ...this.#sent);
  }

  /** What says that the words typed beside it are no colour. Only a chip with `badwords` has the alert: a row of swatches has none. */
  #warn(drawn?: Element): void {
    const root = this.#root;
    if (root === undefined || this.#word('badwords') === '') {
      this.#note?.remove();
      this.#note = undefined;
      return;
    }
    if (this.#note !== undefined) return;
    const note = (this.#note = this.claim(drawn, 'span'));
    note.setAttribute('role', 'alert');
    note.className = 'ir:font-ir-body ir:text-ir-size-small ir:text-ir-ink';
    if (note.previousSibling !== root) root.after(note);
  }

  /** The chip's `stops` as a gradient's, in order along it. Fewer than two colours are no gradient. */
  #gradient(): string {
    let given: unknown = this.stops;
    try {
      if (typeof given === 'string') given = JSON.parse(given);
    } catch {
      return '';
    }
    const read = (Array.isArray(given) ? given.slice(0, 16) : []).flatMap(one => {
      const { at, colour } = (one ?? {}) as { at?: unknown; colour?: unknown };
      const found = typeof colour === 'string' ? readColour(colour) : undefined;
      return found === undefined ? [] : [{ at: Math.min(100, Math.max(0, Number(at) || 0)), colour: writeColour(found, 'hexa') }];
    });
    return read.length < 2 ? '' : read.sort((one, two) => one.at - two.at).map(one => `${one.colour} ${one.at}%`).join(', ');
  }

  #draw(): void {
    const colour = this.#colour;
    const solid = writeColour(colour, 'hex');
    const shape = this.#shape();
    if (shape === 'chip') {
      this.#root?.style.setProperty('--ir-colour', writeColour(colour, 'hexa'));
      // Several colours are a gradient, drawn over the squares that show what is seen through. Read as colours, never as CSS.
      const gradient = this.#gradient();
      if (gradient === '') this.#root?.style.removeProperty('--ir-gradient');
      else this.#root?.style.setProperty('--ir-gradient', `linear-gradient(to right, ${gradient})`);
      if (this.#root !== undefined) this.#root.className = this.looks(['controlsize', 'round']);
      // Inside another block's label, such as a radio's, that block's words name it.
      const named = this.#word('label') !== '' && this.closest('label') === null;
      if (this.#root !== undefined) this.pass(this.#root, 'role', named ? 'img' : null);
      if (this.#root !== undefined) this.pass(this.#root, 'aria-label', named ? this.#word('label') : null);
      this.#warn();
      const typed = this.getAttribute('value') ?? '';
      if (this.#note !== undefined) this.setText(this.#note, typed !== '' && readColour(typed) === undefined ? this.#word('badwords') : '');
      this.#send();
      return;
    }
    this.#send();
    const control = this.#control as HTMLElement;
    const knob = this.#knob as HTMLElement;
    control.setAttribute('aria-label', this.#word('label'));
    control.setAttribute('aria-valuemin', '0');
    if (shape === 'square') {
      this.#root?.style.setProperty('--ir-hue', writeColour({ h: colour.h, s: 1, v: 1, a: 1 }, 'hex'));
      knob.style.insetInlineStart = `${colour.s * 100}%`;
      knob.style.insetBlockStart = `${(1 - colour.v) * 100}%`;
      knob.style.setProperty('--ir-colour', solid);
      control.setAttribute('aria-valuemax', '100');
      control.setAttribute('aria-valuenow', String(Math.round(colour.s * 100)));
      control.setAttribute('aria-valuetext', `${this.#word('saturationlabel')} ${Math.round(colour.s * 100)}%, ${this.#word('brightnesslabel')} ${Math.round(colour.v * 100)}%`);
      return;
    }
    const channel = this.#channel();
    const value = Math.round(held(colour, channel)) % (channel === 'hue' ? 360 : 1000);
    const unit = channel === 'hue' ? '°' : channel === 'red' || channel === 'green' || channel === 'blue' ? '' : '%';
    control.setAttribute('aria-valuemax', String(channel === 'hue' ? 359 : MOST[channel]));
    control.setAttribute('aria-valuenow', String(value));
    const said = `${new Intl.NumberFormat(this.locale()).format(value)}${unit}`;
    control.setAttribute('aria-valuetext', said);
    this.#say(said);
    if (shape === 'ring') {
      control.style.setProperty('--slider-thumb-surface', solid);
      place(knob, value / 360);
      return;
    }
    // The strip shows what each place along it would pick.
    const parts = channel === 'hue' ? 6 : 2;
    const stops = Array.from({ length: parts + 1 }, (_, at) => {
      const share = at / parts;
      const there = moved(channel === 'hue' ? { h: 0, s: 1, v: 1, a: 1 } : { ...colour, a: 1 }, channel, share * MOST[channel]);
      return writeColour(channel === 'alpha' ? { ...there, a: share } : there, 'hexa');
    });
    const tall = this.#tall();
    control.style.background = `linear-gradient(to ${tall ? 'top' : 'right'}, ${stops.join(', ')})${channel === 'alpha' ? ', var(--ir-checks)' : ''}`;
    const along = (held(colour, channel) / MOST[channel]) * 100;
    knob.style.insetInlineStart = tall ? '50%' : `${along}%`;
    knob.style.insetBlockStart = tall ? `${100 - along}%` : '';
    this.#root?.toggleAttribute('data-ir-upright', tall);
    this.pass(control, 'aria-orientation', tall ? 'vertical' : null);
    knob.style.setProperty('--ir-colour', solid);
  }

  /** The channel's number written under the strip or the ring (`showvalue`). The slider says it, so this is not read again. */
  #say(said: string): void {
    if (!this.flag('showvalue')) {
      this.#written?.remove();
      this.#written = undefined;
      return;
    }
    const written = (this.#written ??= this.querySelector<HTMLElement>(':scope > span[data-ir-said]') ?? document.createElement('span'));
    written.dataset['irSaid'] = '';
    written.setAttribute('aria-hidden', 'true');
    // Under a ring, in the middle of the ring and not of its holder.
    written.className = `ir:block ir:font-ir-body ir:text-ir-size-small ir:text-ir-ink ir:text-center${this.#shape() === 'ring' ? ' ir:max-w-full ir:w-[calc(var(--space-1)*56)]' : ''}`;
    if (written.textContent !== said) written.textContent = said;
    if (this.#root !== undefined && written.previousSibling !== this.#root) this.#root.after(written);
  }

  protected override update(): void {
    // The number may stand at the side of the strip or the ring, which then takes what room is left.
    const beside = this.flag('showvalue') && this.getAttribute('valueplace') === 'beside';
    this.paint(`${beside ? 'ir:flex ir:flex-wrap ir:items-center ir:gap-x-ir-3 ir:[&>:first-child]:flex-1' : 'ir:block'} ir:min-w-0`);
    holdWidth(this, this.space(['boxwidth']));
    const value = this.getAttribute('value');
    if (value !== this.#applied) {
      this.#applied = value;
      // What it would itself write for the colour it holds keeps the hue of a grey.
      if (value !== null && value !== writeColour(this.#colour, this.#format())) this.#colour = readColour(value) ?? this.#colour;
    }
    const made = this.#shape();
    if (made !== this.#made || this.#root?.parentElement !== this) {
      this.#made = made;
      this.#build();
    }
    this.#draw();
    // The shape of the square, a step of the ratio scale in place of its own.
    const ratio = this.#shape() === 'square' ? this.scaleStep('ratio', '') : '';
    if (this.#shape() === 'square' && this.#root !== undefined) this.#root.className = ratio === '' ? '' : `ir-ratio-${ratio}`;
    const control = this.#control;
    if (control === undefined) return;
    control.setAttribute('aria-readonly', String(this.flag('readonly')));
    control.setAttribute('aria-disabled', String(this.flag('disabled')));
    wireControl(control, this.#word('field'));
    const tie = (): void => {
      const reason = this.flag('disabled') ? this.querySelector(':scope > [data-ir-reason]')?.id : undefined;
      const notes = (control.getAttribute('aria-describedby') ?? '').split(' ').filter(id => id !== '' && !id.startsWith('ir-reason'));
      if (reason !== undefined) notes.push(reason);
      this.pass(control, 'aria-describedby', notes.length > 0 ? notes.join(' ') : null);
    };
    if (this.flag('disabled')) queueMicrotask(tie);
    else tie();
  }
}

reflect(IrColourArea);
