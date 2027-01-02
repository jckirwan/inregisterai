import { partAt, type Behaviour } from './behaviour.ts';

/** The size of the knob on the line, and the room a finger has round it. */
const KNOB = 'var(--space-6)';

/** The slider laid over the pictures: it fills them and is not seen. */
const UNSEEN = ['ir:absolute', 'ir:inset-0', 'ir:w-full', 'ir:h-full', 'ir:m-0', 'ir:opacity-0'];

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
      for (const [name, value] of Object.entries(styles)) if (target.style.getPropertyValue(name) !== value) target.style.setProperty(name, value, 'important');
    };
    const ring = (): void => {
      const knob = line?.firstElementChild as HTMLElement | null | undefined;
      if (knob) set(knob, { outline: input.matches(':focus-visible') ? 'var(--ir-focus-width, 2px) solid var(--ir-focus-colour, var(--color-text))' : 'none', 'outline-offset': 'var(--focus-ring-offset, 2px)' });
    };
    // Classes place it, so that saved HTML may hold them: the sheet has each.
    const drawLine = (): void => {
      // The slider fills the pictures, unseen: its line and knob are what is seen. The atom writes the input's classes again as
      // it draws, so they are added each time.
      input.classList.add(...UNSEEN);
      if (line === undefined) {
        line = doc.createElement('span');
        line.setAttribute('aria-hidden', 'true');
        line.dataset['irReveal'] = '';
        line.className = 'ir:absolute ir:inset-y-0 ir:w-0 ir:pointer-events-none';
        set(line, { 'border-inline-start': 'calc(var(--rule-width) * 2) solid var(--color-surface)' });
        const knob = line.appendChild(doc.createElement('span'));
        knob.className = 'ir:absolute ir:top-1/2 ir:box-border ir:rounded-full ir:bg-ir-surface';
        set(knob, { 'inset-inline-start': `calc(${KNOB} / -2 - var(--rule-width))`, width: KNOB, height: KNOB, 'margin-top': `calc(${KNOB} / -2)`, border: 'calc(var(--rule-width) * 2) solid var(--color-text)' });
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
      element.style.touchAction = on ? 'pan-y' : '';
      element.classList.toggle('ir:cursor-ew-resize', on);
      for (const [event, listener] of heard) element[on ? 'addEventListener' : 'removeEventListener'](event, listener as EventListener);
      if (!on) {
        input.classList.remove(...UNSEEN);
        line?.remove();
      }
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
