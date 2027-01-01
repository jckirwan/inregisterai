import { holdPictures } from '../blocks/pictures.ts';
import { partAt, setAttr, text, truth, type Behaviour } from './behaviour.ts';

/** How long a slide stays when the brand does not say (`--notice-time`), in milliseconds. */
const STAY = 6000;

/** How many times the brand's time each step of `stay` is. */
const STAYS: Readonly<Record<string, number>> = { regular: 1, long: 2, longer: 3 };

/** A press on one of these is a press on a control, never the start of a swipe. */
const CONTROLS = 'button, a, input, select, textarea, [contenteditable]';

/** How far a swipe goes before it counts, in CSS pixels. */
const FAR = 40;

/** How far a pointer goes before the slides follow it, in CSS pixels, so a press that wavers moves nothing. */
const HELD = 6;

/** What takes the arrow keys for itself, so they never move the slides from there. */
const ARROWS_TAKEN = 'input, select, textarea, [contenteditable], [role="slider"], [role="tablist"], [role="menu"], [role="listbox"], video, audio';

type Reason = 'previous' | 'next' | 'time' | 'swipe' | 'tab' | 'key';

/** Ids for slides and their tabs that have none of their own. */
let made = 0;
const named = (element: Element): string => (element.id === '' ? (element.id = `ir-slide-${++made}`) : element.id);

/**
 * `slides`: the atom's items shown one at a time, or `perview` at a time. The one whose key is `current` is shown (the first when
 * none is) and the rest are hidden. A press on the part `previous` or `next`, or a swipe across the atom, raises `move` with the
 * key, the place and the reason; the page sets `current`. It goes round at either end unless `loop` is false. The slide that comes
 * in slides from that side, up and down with `down`, or fades in with `effect: fade`.
 *
 * Nothing moves by itself unless `playing` is true and a `play` button is named to pause it (WCAG 2.2.2). Then it moves on after
 * the brand's `--notice-time`, the time a brand gives a person to read, and waits while the pointer is over the atom or
 * `controls`, or focus is in them. A person who asked for less motion gets no timed move and no slide, and `play` is hidden,
 * since it would do nothing.
 *
 * A swipe is only a second way (2.5.1, 2.5.7), so there is no swipe unless both `previous` and `next` are named to do the same.
 * While a finger or a pointer drags, the slides follow it as one strip, with the next one coming in beside them; let go past the
 * swipe's distance and they run on, short of it and they run back. With `effect: fade` nothing follows.
 *
 * With `tabs`, the buttons in that part are a tab list, one for each slide, and each slide is its tab panel.
 */
export const behaviour: Behaviour = {
  name: 'slides',
  attach(context) {
    const { element } = context;
    let current = '';
    let playing = false;
    let perView = 1;
    let loop = true;
    let down = false;
    let fade = false;
    let motion = 'motion-steady';
    let stay = 1;
    let shown: string | undefined;
    /** Which way the next new slide comes from: 1 from the end, -1 from the start. */
    let way = 1;
    let timer: ReturnType<typeof setTimeout> | undefined;
    /** Pictures that have been in a shown slide, so they are never held again. */
    const seen = new WeakSet<Element>();
    const pointed = new Set<Element>();
    const focused = new Set<Element>();
    let parts: Record<'previous' | 'next' | 'play' | 'controls' | 'tabs', HTMLElement | null> = { previous: null, next: null, play: null, controls: null, tabs: null };
    /** The last place the window of slides may start. */
    const last = (): number => Math.max(0, context.items().length - perView);
    const at = (): number => {
      const found = context.items().findIndex(item => item.key === current);
      return found < 0 ? 0 : Math.min(found, last());
    };
    const go = (index: number, step: 1 | -1, reason: Reason): void => {
      const item = context.items()[index];
      if (item === undefined) return;
      way = step;
      context.raise('move', { key: item.key, index: index + 1, reason });
    };
    const move = (step: 1 | -1, reason: Reason): void => {
      if (last() === 0) return;
      let index = at() + step;
      if (index < 0 || index > last()) {
        if (!loop) return;
        index = index < 0 ? last() : 0;
      }
      go(index, step, reason);
    };
    const stop = (): void => {
      clearTimeout(timer);
      timer = undefined;
    };
    /** Starts the whole time again, or stops it: a person who paused it gets the whole time to read once it goes on. */
    const clock = (): void => {
      stop();
      const still = !playing || parts.play === null || context.lessMotion();
      const waiting = still || pointed.size > 0 || focused.size > 0;
      setAttr(element, 'aria-live', waiting ? 'polite' : 'off');
      if (waiting) return;
      timer = setTimeout(() => {
        timer = undefined;
        if (!context.lessMotion()) move(1, 'time');
      }, context.time('notice-time', STAY) * stay);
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
    const tabButtons = (): HTMLElement[] => (parts.tabs === null ? [] : [...parts.tabs.querySelectorAll<HTMLElement>('button')]);
    const onTabPress = (event: Event): void => {
      const index = tabButtons().indexOf((event.target as Element).closest('button') as HTMLElement);
      if (index >= 0 && index !== at()) go(index, index > at() ? 1 : -1, 'tab');
    };
    const onTabKey = (event: KeyboardEvent): void => {
      const buttons = tabButtons();
      const from = buttons.indexOf(event.target as HTMLElement);
      if (from < 0) return;
      const ahead = down ? 'ArrowDown' : context.rightToLeft() ? 'ArrowLeft' : 'ArrowRight';
      const back = down ? 'ArrowUp' : context.rightToLeft() ? 'ArrowRight' : 'ArrowLeft';
      const to = event.key === ahead ? (from + 1) % buttons.length : event.key === back ? (from - 1 + buttons.length) % buttons.length : event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : undefined;
      if (to === undefined) return;
      event.preventDefault();
      buttons[to]?.focus();
      go(to, to > from ? 1 : -1, 'key');
    };
    /** The tab list and its panels, when the buttons of `tabs` stand one for each slide and one slide shows at a time. */
    const drawTabs = (index: number): void => {
      const items = context.items();
      const buttons = tabButtons();
      if (parts.tabs === null || perView > 1 || buttons.length !== items.length) return;
      setAttr(parts.tabs, 'role', 'tablist');
      buttons.forEach((button, place) => {
        const item = items[place];
        if (item === undefined) return;
        setAttr(button, 'role', 'tab');
        setAttr(button, 'aria-selected', String(place === index));
        setAttr(button, 'aria-controls', named(item.element));
        setAttr(button, 'tabindex', place === index ? '0' : '-1');
        setAttr(item.element, 'role', 'tabpanel');
        setAttr(item.element, 'aria-labelledby', named(button));
      });
    };
    /** With `arrowkeys`, the keys that press what previous and next press. Heard on the window the slides are in, or on themselves. */
    let keyed: HTMLElement | undefined;
    const onArrow = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || parts.previous === null || parts.next === null) return;
      // What takes the arrows itself keeps them.
      if (event.target instanceof Element && event.target.closest(ARROWS_TAKEN) !== null) return;
      const ahead = down ? 'ArrowDown' : context.rightToLeft() ? 'ArrowLeft' : 'ArrowRight';
      const back = down ? 'ArrowUp' : context.rightToLeft() ? 'ArrowRight' : 'ArrowLeft';
      if (event.key !== ahead && event.key !== back) return;
      event.preventDefault();
      move(event.key === ahead ? 1 : -1, 'key');
    };
    const hearArrows = (on: boolean): void => {
      const next = on ? (element.closest<HTMLElement>('ir-overlay') ?? element) : undefined;
      if (next === keyed) return;
      keyed?.removeEventListener('keydown', onArrow);
      next?.addEventListener('keydown', onArrow);
      keyed = next;
    };
    let from: { x: number; y: number; id: number } | undefined;
    /** A drag that the slides are following: how far it has come, which way it goes, and how to put everything back. */
    let drag: { along: number; moving: HTMLElement[]; ahead: HTMLElement | undefined; behind: HTMLElement | undefined; step: number; undo: () => void } | undefined;
    /** Set while a drag that has run its course asks for the new slide, which is there already and does not come in again. */
    let arrived = false;

    /** The distance along the way the slides move, toward the start of the reading direction being less than nought. */
    const along = (event: PointerEvent, start: { x: number; y: number }): [along: number, other: number] => {
      const across = (event.clientX - start.x) * (context.rightToLeft() ? -1 : 1);
      const under = event.clientY - start.y;
      return down ? [under, across] : [across, under];
    };

    /** Sets out the strip: the slides in view, and the one either side laid beside them, out of reach while they are on the way. */
    const lift = (): typeof drag => {
      const items = context.items();
      const index = at();
      const shown = items.slice(index, index + perView).map(item => item.element);
      const first = shown[0];
      const second = shown[1];
      const parent = first?.parentElement;
      if (first === undefined || parent == null || last() === 0) return undefined;
      const restore: (() => void)[] = [];
      const style = (target: HTMLElement, name: string, value: string): void => {
        const before = target.style.getPropertyValue(name);
        const how = target.style.getPropertyPriority(name);
        target.style.setProperty(name, value, 'important');
        restore.push(() => (before === '' ? target.style.removeProperty(name) : target.style.setProperty(name, before, how)));
      };
      style(parent, 'position', 'relative');
      style(element, 'user-select', 'none');
      const [left, top, width, height] = [first.offsetLeft, first.offsetTop, first.offsetWidth, first.offsetHeight];
      // From one slide to the next, on the screen: as the slides in view stand, or a slide's own size.
      const step = second !== undefined ? (down ? second.offsetTop - top : second.offsetLeft - left) : down ? height : width * (context.rightToLeft() ? -1 : 1);
      const beside = (place: number, slot: number): HTMLElement | undefined => {
        const inside = place >= 0 && place < items.length;
        if (!inside && !loop) return undefined;
        const one = items[(place + items.length) % items.length]?.element;
        if (one === undefined || shown.includes(one)) return undefined;
        const hidden = one.hidden;
        const inert = one.inert;
        one.hidden = false;
        one.inert = true;
        holdPictures(one, false, seen);
        restore.push(() => {
          one.hidden = hidden;
          one.inert = inert;
        });
        style(one, 'position', 'absolute');
        style(one, 'left', `${down ? left : left + step * slot}px`);
        style(one, 'top', `${down ? top + step * slot : top}px`);
        style(one, 'width', `${width}px`);
        return one;
      };
      // With two slides and one in view, the other is the one either side, so it goes where the pointer first makes for.
      const ahead = beside(index + perView, perView);
      const behind = beside(index - 1, -1);
      const moving = [...shown, ahead, behind].filter((one): one is HTMLElement => one !== undefined);
      for (const one of moving) style(one, 'translate', '0px 0px');
      return { along: 0, moving: [...new Set(moving)], ahead, behind, step, undo: () => restore.reverse().forEach(one => one()) };
    };

    const shift = (distance: number): string => {
      const on = distance * (!down && context.rightToLeft() ? -1 : 1);
      return down ? `0px ${on}px` : `${on}px 0px`;
    };

    /** Lets go: the strip runs on to the next slide, or back, and the page is asked for the new one once it is there. */
    const settle = (held: NonNullable<typeof drag>, far: boolean): void => {
      const step: 1 | -1 = held.along < 0 ? 1 : -1;
      const goes = far && (step === 1 ? held.ahead : held.behind) !== undefined;
      const to = goes ? -step * Math.abs(held.step) : 0;
      const done = (): void => {
        held.undo();
        if (!goes) return clock();
        arrived = true;
        move(step, 'swipe');
        // A page that hands the new slide over later still gets it without a second entrance.
        setTimeout(() => (arrived = false), 0);
      };
      const duration = context.motion(motion);
      const from = held.moving[0];
      if (duration === 0 || typeof from?.animate !== 'function') return done();
      const runs = held.moving.map(one => one.animate([{ translate: one.style.translate }, { translate: shift(to) }], { duration, easing: 'ease-out', fill: 'forwards' }));
      void Promise.allSettled(runs.map(run => run.finished)).then(() => {
        done();
        for (const run of runs) run.cancel();
      });
    };

    const onDown = (event: PointerEvent): void => {
      if (drag !== undefined || event.button !== 0 || parts.previous === null || parts.next === null || (event.target instanceof Element && event.target.closest(CONTROLS) !== null)) return;
      from = { x: event.clientX, y: event.clientY, id: event.pointerId };
    };
    const onMove = (event: PointerEvent): void => {
      if (from === undefined || event.pointerId !== from.id || fade) return;
      const [gone, other] = along(event, from);
      if (drag === undefined) {
        if (Math.abs(gone) < HELD || Math.abs(gone) <= Math.abs(other)) return;
        drag = lift();
        if (drag === undefined) return;
        element.setPointerCapture?.(event.pointerId);
        stop();
      }
      // With nothing that way, the strip gives a little and no more.
      const open = (gone < 0 ? drag.ahead : drag.behind) !== undefined;
      drag.along = open ? gone : gone / 3;
      for (const one of drag.moving) one.style.setProperty('translate', shift(drag.along), 'important');
    };
    const onUp = (event: PointerEvent): void => {
      if (from === undefined || event.pointerId !== from.id) return;
      // A swipe toward the start of the reading direction brings the next slide, as turning a page does; up does when they stack.
      const [gone, other] = along(event, from);
      from = undefined;
      const held = drag;
      drag = undefined;
      if (held !== undefined) return settle(held, Math.abs(gone) > FAR);
      if (Math.abs(gone) > FAR && Math.abs(gone) > Math.abs(other)) move(gone < 0 ? 1 : -1, 'swipe');
    };
    const onCancel = (): void => {
      from = undefined;
      const held = drag;
      drag = undefined;
      if (held !== undefined) settle(held, false);
    };
    /** A picture in a slide is not dragged off on its own. */
    const onDragStart = (event: Event): void => {
      if (parts.previous !== null && parts.next !== null) event.preventDefault();
    };
    watch(element, true);
    element.addEventListener('pointerdown', onDown);
    element.addEventListener('pointerup', onUp);
    element.addEventListener('pointercancel', onCancel);
    element.addEventListener('pointermove', onMove);
    element.addEventListener('dragstart', onDragStart);

    const draw = (): void => {
      const items = context.items();
      const index = at();
      items.forEach((item, place) => {
        const out = place < index || place >= index + perView;
        item.element.hidden = out;
        holdPictures(item.element, out, seen);
      });
      drawTabs(index);
      const item = items[index];
      if (item === undefined || item.key === shown) return;
      const first = shown === undefined;
      shown = item.key;
      // The first is there already. Reading a brand timing has the browser style the page, so it is read only for a slide that moves.
      if (first || arrived || typeof item.element.animate !== 'function') return;
      const duration = context.motion(motion);
      if (duration === 0) return;
      const side = way * (!down && context.rightToLeft() ? -1 : 1);
      const coming = fade ? { opacity: 0 } : { translate: down ? `0 ${side * 100}%` : `${side * 100}% 0` };
      const there = fade ? { opacity: 1 } : { translate: '0 0' };
      for (const one of items.slice(index, index + perView)) one.element.animate?.([coming, there], { duration, easing: 'ease-out' });
    };

    return {
      itemsChanged() {
        draw();
      },
      update(reads) {
        current = text(reads['current']);
        playing = truth(reads['playing']);
        perView = Math.max(1, Math.floor(Number(reads['perview']) || 1));
        loop = reads['loop'] !== false;
        down = truth(reads['down']);
        fade = reads['effect'] === 'fade';
        motion = reads['pace'] === 'quick' ? 'motion-quick' : 'motion-steady';
        stay = STAYS[text(reads['stay'])] ?? 1;
        // The page scrolls along the other way under a finger as before; this way is the swipe's. The coming slide never widens the page.
        element.style.touchAction = down ? 'pan-x' : 'pan-y';
        element.style.overflowX = down ? '' : 'clip';
        element.style.overflowY = down ? 'clip' : '';
        const found = {
          previous: partAt(element, reads['previous']),
          next: partAt(element, reads['next']),
          play: partAt(element, reads['play']),
          controls: partAt(element, reads['controls']),
          tabs: partAt(element, reads['tabs']),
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
        if (found.tabs !== parts.tabs) {
          parts.tabs?.removeEventListener('click', onTabPress);
          parts.tabs?.removeEventListener('keydown', onTabKey);
          watch(parts.tabs, false);
          found.tabs?.addEventListener('click', onTabPress);
          found.tabs?.addEventListener('keydown', onTabKey);
          watch(found.tabs, true);
        }
        parts = found;
        hearArrows(truth(reads['arrowkeys']));
        if (parts.play !== null) parts.play.hidden = context.lessMotion();
        draw();
        clock();
      },
      detach() {
        stop();
        watch(element, false);
        watch(parts.controls, false);
        watch(parts.tabs, false);
        hearArrows(false);
        parts.previous?.removeEventListener('press', onPrevious);
        parts.next?.removeEventListener('press', onNext);
        parts.tabs?.removeEventListener('click', onTabPress);
        parts.tabs?.removeEventListener('keydown', onTabKey);
        element.removeEventListener('pointerdown', onDown);
        element.removeEventListener('pointerup', onUp);
        element.removeEventListener('pointercancel', onCancel);
        element.removeEventListener('pointermove', onMove);
        element.removeEventListener('dragstart', onDragStart);
        drag?.undo();
        drag = undefined;
        setAttr(element, 'aria-live', undefined);
        for (const item of context.items()) item.element.hidden = false;
      },
    };
  },
};
