import { partAt, type Behaviour } from './behaviour.ts';

/** The size of the knob on the line, and the room a finger has round it. */
const KNOB = 'var(--space-6)';

/**
 * `reveal`: a slider shows as much of a part as its value says, from the start of the line, so two pictures laid on top of each
 * other can be compared. Both stay whole and in place; the upper one is only clipped. The slider is the browser's own, so it moves
 * with the arrow keys, a press on its track and a drag.
 *
 * With `onpicture`, the slider is laid over the pictures and drawn as a line where they meet, with a knob on it. The slider stays,
 * unseen, for the keyboard and a screen reader; the knob takes its focus ring, and a press or a drag anywhere on the pictures
 * moves it to that very point.
 */
export const behaviour: Behaviour = {
  name: 'reveal',
  attach(context) {
    let part: HTMLElement | null = null;
    const { element } = context;
    const doc = element.ownerDocument;
    const input = context.control() as HTMLInputElement;
    let over = false;
    let line: HTMLElement | undefined;
    let dragging: number | undefined;
    const share = (): number => {
      const least = Number(input.min || 0);
      const most = Number(input.max || 100);
      return most > least ? Math.min(1, Math.max(0, (Number(input.value) - least) / (most - least))) : 0;
    };
    const set = (target: HTMLElement, styles: Readonly<Record<string, string>>): void => {
      for (const [name, value] of Object.entries(styles)) target.style.setProperty(name, value, 'important');
    };
    const ring = (): void => {
      const knob = line?.firstElementChild as HTMLElement | null | undefined;
      if (knob) set(knob, { outline: input.matches(':focus-visible') ? 'var(--ir-focus-width, 2px) solid var(--ir-focus-colour, var(--color-text))' : 'none', 'outline-offset': '2px' });
    };
    const drawLine = (): void => {
      if (line === undefined) {
        line = doc.createElement('span');
        line.setAttribute('aria-hidden', 'true');
        line.dataset['irReveal'] = '';
        set(line, { position: 'absolute', top: '0', bottom: '0', width: '0', 'pointer-events': 'none', 'border-inline-start': 'calc(var(--rule-width) * 2) solid var(--color-surface)' });
        const knob = line.appendChild(doc.createElement('span'));
        set(knob, { position: 'absolute', top: '50%', 'inset-inline-start': `calc(${KNOB} / -2 - var(--rule-width))`, width: KNOB, height: KNOB, 'margin-top': `calc(${KNOB} / -2)`, 'box-sizing': 'border-box', 'border-radius': '50%', background: 'var(--color-surface)', border: 'calc(var(--rule-width) * 2) solid var(--color-text)' });
      }
      if (line.parentElement !== element) element.append(line);
      set(line, { 'inset-inline-start': `${Math.round(share() * 1000) / 10}%` });
      ring();
    };
    const show = (): void => {
      if (over) drawLine();
      if (part === null) return;
      const off = `${Math.round((1 - share()) * 1000) / 10}%`;
      part.style.clipPath = context.rightToLeft() ? `inset(0 0 0 ${off})` : `inset(0 ${off} 0 0)`;
    };
    const move = (event: PointerEvent): void => {
      const box = element.getBoundingClientRect();
      if (box.width === 0) return;
      const across = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
      const least = Number(input.min || 0);
      const most = Number(input.max || 100);
      const before = input.value;
      input.value = String(least + (context.rightToLeft() ? 1 - across : across) * (most - least));
      if (input.value !== before) input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const onDown = (event: PointerEvent): void => {
      if (!over || event.button !== 0 || input.disabled || input.getAttribute('aria-disabled') === 'true') return;
      event.preventDefault();
      input.focus({ preventScroll: true });
      dragging = event.pointerId;
      element.setPointerCapture?.(event.pointerId);
      move(event);
    };
    const onMove = (event: PointerEvent): void => {
      if (dragging === event.pointerId) move(event);
    };
    const onUp = (event: PointerEvent): void => {
      if (dragging !== event.pointerId) return;
      dragging = undefined;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const heard = [
      ['pointerdown', onDown],
      ['pointermove', onMove],
      ['pointerup', onUp],
      ['pointercancel', onUp],
    ] as const;
    const lay = (on: boolean): void => {
      if (on === over) return;
      over = on;
      // The slider fills the pictures, unseen: its line and knob are what is seen.
      for (const [name, value] of Object.entries({ position: 'absolute', inset: '0', width: '100%', height: '100%', margin: '0', opacity: '0' })) {
        if (on) input.style.setProperty(name, value, 'important');
        else input.style.removeProperty(name);
      }
      element.style.touchAction = on ? 'pan-y' : '';
      element.style.cursor = on ? 'ew-resize' : '';
      for (const [event, listener] of heard) element[on ? 'addEventListener' : 'removeEventListener'](event, listener as EventListener);
      if (!on) line?.remove();
    };
    input.addEventListener('input', show);
    input.addEventListener('change', show);
    input.addEventListener('focus', ring);
    input.addEventListener('blur', ring);
    input.addEventListener('keydown', ring);
    return {
      update(reads) {
        const found = partAt(context.element, reads['part']);
        if (found !== part && part !== null) part.style.clipPath = '';
        part = found;
        lay(reads['onpicture'] === true);
        show();
      },
      detach() {
        input.removeEventListener('input', show);
        input.removeEventListener('change', show);
        input.removeEventListener('focus', ring);
        input.removeEventListener('blur', ring);
        input.removeEventListener('keydown', ring);
        lay(false);
        if (part !== null) part.style.clipPath = '';
      },
    };
  },
};
