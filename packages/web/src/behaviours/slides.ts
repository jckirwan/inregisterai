import { holdPictures } from '../blocks/pictures.ts';
import { partAt, setAttr, text, truth, type Behaviour } from './behaviour.ts';

/** How long a slide stays when the brand does not say (`--notice-time`), in milliseconds. */
const STAY = 6000;

/** A press on one of these is a press on a control, never the start of a swipe. */
const CONTROLS = 'button, a, input, select, textarea, [contenteditable]';

/** How far a swipe goes, sideways, before it counts, in CSS pixels. */
const FAR = 40;

type Reason = 'previous' | 'next' | 'time' | 'swipe';

/**
 * `slides`: the atom's items shown one at a time. The one whose key is `current` is shown (the first when none is) and the rest
 * are hidden. A press on the part `previous` or `next`, or a swipe across the atom, raises `move` with the key, the place and
 * the reason, going round at either end; the page sets `current`. The slide that comes in slides from that side.
 *
 * Nothing moves by itself unless `playing` is true (WCAG 2.2.2). Then it moves on after the brand's `--notice-time`, the time a
 * brand gives a person to read, and waits while the pointer is over the atom or `controls`, or focus is in them. A person who
 * asked for less motion gets no timed move and no slide, and `play` is hidden, since it would do nothing.
 *
 * A swipe is only a second way (2.5.1, 2.5.7): `previous` and `next` do the same, and a use must name both.
 */
export const behaviour: Behaviour = {
  name: 'slides',
  attach(context) {
    const { element } = context;
    let current = '';
    let playing = false;
    let shown: string | undefined;
    /** Which way the next new slide comes from: 1 from the end, -1 from the start. */
    let way = 1;
    let timer: ReturnType<typeof setTimeout> | undefined;
    /** Pictures that have been in a shown slide, so they are never held again. */
    const seen = new WeakSet<Element>();
    const pointed = new Set<Element>();
    const focused = new Set<Element>();
    let parts: Record<'previous' | 'next' | 'play' | 'controls', HTMLElement | null> = { previous: null, next: null, play: null, controls: null };
    const at = (): number => {
      const found = context.items().findIndex(item => item.key === current);
      return found < 0 ? 0 : found;
    };
    const move = (step: 1 | -1, reason: Reason): void => {
      const items = context.items();
      if (items.length < 2) return;
      const index = (at() + step + items.length) % items.length;
      const item = items[index];
      if (item === undefined) return;
      way = step;
      context.raise('move', { key: item.key, index: index + 1, reason });
    };
    const stop = (): void => {
      clearTimeout(timer);
      timer = undefined;
    };
    /** Starts the whole time again, or stops it: a person who paused it gets the whole time to read once it goes on. */
    const clock = (): void => {
      stop();
      const still = !playing || context.lessMotion();
      setAttr(element, 'aria-live', still || pointed.size > 0 || focused.size > 0 ? 'polite' : 'off');
      if (still || pointed.size > 0 || focused.size > 0) return;
      timer = setTimeout(() => {
        timer = undefined;
        if (!context.lessMotion()) move(1, 'time');
      }, context.time('notice-time', STAY));
    };
    const onEnter = (event: Event): void => {
      pointed.add(event.currentTarget as Element);
      clock();
    };
    const onLeave = (event: Event): void => {
      pointed.delete(event.currentTarget as Element);
      clock();
    };
    const onFocusIn = (event: Event): void => {
      focused.add(event.currentTarget as Element);
      clock();
    };
    const onFocusOut = (event: Event): void => {
      const area = event.currentTarget as Element;
      const to = (event as FocusEvent).relatedTarget;
      if (to instanceof Node && area.contains(to)) return;
      focused.delete(area);
      clock();
    };
    const onPrevious = (): void => move(-1, 'previous');
    const onNext = (): void => move(1, 'next');
    const WAITS = [
      ['pointerenter', onEnter],
      ['pointerleave', onLeave],
      ['focusin', onFocusIn],
      ['focusout', onFocusOut],
    ] as const;
    const watch = (area: HTMLElement | null, on: boolean): void => {
      if (area === null) return;
      for (const [event, heard] of WAITS) area[on ? 'addEventListener' : 'removeEventListener'](event, heard);
      if (on) return;
      pointed.delete(area);
      focused.delete(area);
    };
    let from: { x: number; y: number } | undefined;
    const onDown = (event: PointerEvent): void => {
      if (event.button !== 0 || (event.target instanceof Element && event.target.closest(CONTROLS) !== null)) return;
      from = { x: event.clientX, y: event.clientY };
    };
    const onUp = (event: PointerEvent): void => {
      if (from === undefined) return;
      const across = (event.clientX - from.x) * (context.rightToLeft() ? -1 : 1);
      const down = event.clientY - from.y;
      from = undefined;
      // A swipe toward the start of the reading direction brings the next slide, as turning a page does.
      if (Math.abs(across) > FAR && Math.abs(across) > Math.abs(down)) move(across < 0 ? 1 : -1, 'swipe');
    };
    const onCancel = (): void => {
      from = undefined;
    };
    watch(element, true);
    element.addEventListener('pointerdown', onDown);
    element.addEventListener('pointerup', onUp);
    element.addEventListener('pointercancel', onCancel);
    // The page scrolls up and down under a finger as before; sideways is the swipe's. The coming slide never widens the page.
    element.style.touchAction = 'pan-y';
    element.style.overflowX = 'clip';

    const draw = (): void => {
      const items = context.items();
      const index = at();
      items.forEach((item, place) => {
        item.element.hidden = place !== index;
        holdPictures(item.element, place !== index, seen);
      });
      const item = items[index];
      if (item === undefined || item.key === shown) return;
      const first = shown === undefined;
      shown = item.key;
      // The first is there already. Reading a brand timing has the browser style the page, so it is read only for a slide that moves.
      if (first || typeof item.element.animate !== 'function') return;
      const duration = context.motion('motion-steady');
      if (duration === 0) return;
      const side = way * (context.rightToLeft() ? -1 : 1);
      item.element.animate([{ translate: `${side * 100}% 0` }, { translate: '0 0' }], { duration, easing: 'ease-out' });
    };

    return {
      itemsChanged() {
        draw();
      },
      update(reads) {
        current = text(reads['current']);
        playing = truth(reads['playing']);
        const found = {
          previous: partAt(element, reads['previous']),
          next: partAt(element, reads['next']),
          play: partAt(element, reads['play']),
          controls: partAt(element, reads['controls']),
        };
        if (found.previous !== parts.previous) {
          parts.previous?.removeEventListener('press', onPrevious);
          found.previous?.addEventListener('press', onPrevious);
        }
        if (found.next !== parts.next) {
          parts.next?.removeEventListener('press', onNext);
          found.next?.addEventListener('press', onNext);
        }
        if (found.controls !== parts.controls) {
          watch(parts.controls, false);
          watch(found.controls, true);
        }
        parts = found;
        if (parts.play !== null) parts.play.hidden = context.lessMotion();
        draw();
        clock();
      },
      detach() {
        stop();
        watch(element, false);
        watch(parts.controls, false);
        parts.previous?.removeEventListener('press', onPrevious);
        parts.next?.removeEventListener('press', onNext);
        element.removeEventListener('pointerdown', onDown);
        element.removeEventListener('pointerup', onUp);
        element.removeEventListener('pointercancel', onCancel);
        setAttr(element, 'aria-live', undefined);
        for (const item of context.items()) item.element.hidden = false;
      },
    };
  },
};
