import { CHANNELS, FORMATS, held, MOST, moved, readColour, writeColour, type Channel, type Format, type Hsv } from '../colour.ts';
import { text, type Behaviour } from './behaviour.ts';

const HEX_MOST = 0xffffff;
const STEPS: Readonly<Record<string, number>> = { ArrowUp: 1, ArrowDown: -1 };

/** The colour a number of steps on, as one number of six hex digits, which stops at black and at white. */
function stepped(colour: Hsv, steps: number): Hsv {
  const at = Math.min(HEX_MOST, Math.max(0, parseInt(writeColour(colour, 'hex').slice(1), 16) + steps));
  return { ...(readColour(`#${at.toString(16).padStart(6, '0')}`) as Hsv), a: colour.a };
}

/**
 * `colour-entry`: makes a typed field hold a colour, or one channel of it. The field shows it written one way; what is typed is
 * rewritten that way and raised as `colour`, and what is no colour is put back. Up and Down step a whole colour.
 */
export const behaviour: Behaviour = {
  name: 'colour-entry',
  attach(context) {
    let colour: Hsv = { h: 0, s: 0, v: 0, a: 1 };
    let given: string | undefined;
    let format: Format = 'hex';
    let channel: Channel | undefined;
    const input = (): HTMLInputElement => context.control() as HTMLInputElement;
    const locked = (): boolean => input().readOnly || input().hasAttribute('data-ir-disabled');
    const show = (): void => {
      const now = channel === undefined ? writeColour(colour, format) : String(Math.round(held(colour, channel)) % (channel === 'hue' ? 360 : 1000));
      if (given !== undefined && input().value !== now) input().value = now;
    };
    const take = (next: Hsv): void => {
      colour = next;
      show();
      void context.raise('colour', { value: writeColour(colour, format) });
    };
    // Before the field's own listener reads it, so what the field says it holds is what is shown.
    const typed = (event: Event): void => {
      if (event.target !== input() || locked()) return;
      const words = input().value.trim();
      if (channel === undefined) {
        const read = readColour(words);
        if (read === undefined) return show();
        // A grey typed has no hue of its own, so it keeps the one held.
        take(read.s === 0 ? { ...read, h: colour.h } : read);
      } else {
        const number = words === '' ? Number.NaN : Number(words);
        if (!Number.isFinite(number)) return show();
        take(moved(colour, channel, Math.min(MOST[channel], Math.max(0, number))));
      }
    };
    const key = (event: KeyboardEvent): void => {
      const step = STEPS[event.key];
      // A number field steps its own number.
      if (channel !== undefined || step === undefined || event.target !== input() || locked() || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      take(stepped(colour, event.shiftKey ? step * 16 : step));
    };
    context.element.addEventListener('change', typed, true);
    context.element.addEventListener('keydown', key);
    return {
      update(reads) {
        const way = text(reads['format']) as Format;
        const nextFormat = FORMATS.includes(way) ? way : 'hex';
        const part = text(reads['channel']) as Channel;
        const nextChannel = CHANNELS.includes(part) ? part : undefined;
        const words = text(reads['colour']);
        if (words === given && nextFormat === format && nextChannel === channel) return;
        given = words;
        format = nextFormat;
        channel = nextChannel;
        // What it would itself write for the colour it holds keeps the hue of a grey.
        if (words !== writeColour(colour, format)) colour = readColour(words) ?? colour;
        show();
      },
      detach() {
        context.element.removeEventListener('change', typed, true);
        context.element.removeEventListener('keydown', key);
      },
    };
  },
};
