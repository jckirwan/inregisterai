import { text, type Behaviour } from './behaviour.ts';

/**
 * `one-track`: the sliders inside the atom lie on one track, each with its own thumb, filled from the lowest to the highest.
 * No thumb passes the one before or after it, or comes nearer than `gap`: the one a person moves stops there, unless `pass`. A press on the
 * track moves the nearest thumb to it. Each stays the browser's own slider, with its own name, value, stop for the Tab key and
 * keys. `pair` is raised with the lowest and highest numbers, and `moved` with the place of the one moved, from 1, and its number.
 */
export const behaviour: Behaviour = {
  name: 'one-track',
  attach(context) {
    const { element } = context;
    let gap = 0;
    let pass = false;
    let said = '';
    const inputs = (): HTMLInputElement[] => context.items().flatMap(item => (item.control instanceof HTMLInputElement && item.control.type === 'range' ? [item.control] : []));
    const range = (input: HTMLInputElement): [number, number] => [input.min === '' ? 0 : Number(input.min), input.max === '' ? 100 : Number(input.max)];
    const draw = (): void => {
      const all = inputs();
      const [first, last] = [all[0], all[all.length - 1]];
      if (first === undefined || last === undefined) return;
      const [min, max] = range(first);
      const share = (value: number): string => `${max > min ? ((value - min) / (max - min)) * 100 : 0}%`;
      element.setAttribute('data-ir-one-track', '');
      // Said as strongly as the atoms' own classes say theirs, which an inline style otherwise loses to.
      element.style.setProperty('display', 'grid', 'important');
      for (const item of context.items()) item.element.style.setProperty('grid-area', '1 / 1', 'important');
      const upright = first.getAttribute('aria-orientation') === 'vertical';
      const way = upright ? 'to top' : context.rightToLeft() ? 'to left' : 'to right';
      // Thumbs that may pass each other are filled between the lowest and the highest, wherever each one is.
      const values = all.map(one => one.valueAsNumber);
      const low = pass ? Math.min(...values) : first.valueAsNumber;
      const top = pass ? Math.max(...values) : last.valueAsNumber;
      const from = share(all.length > 1 ? low : min);
      const to = share(top);
      // The first one's track is painted from the lowest thumb to the highest, and the others' tracks are clear.
      const filled = `linear-gradient(${way}, var(--slider-rail) ${from}, var(--color-action) ${from}, var(--color-action) ${to}, var(--slider-rail) ${to})`;
      // The thumbs that could be hidden under another are raised: past the middle, the lower ones are on top.
      const high = first.valueAsNumber > (min + max) / 2;
      all.forEach((input, index) => {
        input.style.setProperty('--ir-paint', index === 0 ? filled : 'none');
        input.style.setProperty('--ir-progress', 'transparent');
        input.style.pointerEvents = 'none';
        input.style.position = 'relative';
        input.style.zIndex = String(high ? all.length - index : index + 1);
      });
      const key = `${low} ${top}`;
      if (all.length > 1 && key !== said) {
        said = key;
        context.raise('pair', { low, high: top });
      }
    };
    const onMove = (event: Event): void => {
      const all = inputs();
      const at = all.indexOf(event.target as HTMLInputElement);
      const input = all[at];
      if (input === undefined) return;
      const below = pass ? undefined : all[at - 1];
      const above = pass ? undefined : all[at + 1];
      if (below !== undefined && input.valueAsNumber < below.valueAsNumber + gap) input.value = String(below.valueAsNumber + gap);
      if (above !== undefined && input.valueAsNumber > above.valueAsNumber - gap) input.value = String(above.valueAsNumber - gap);
      draw();
      context.raise('moved', { index: at + 1, value: input.valueAsNumber });
    };
    const onPress = (event: PointerEvent): void => {
      const all = inputs();
      const first = all[0];
      // A press on a thumb is the slider's own.
      if (first === undefined || event.button !== 0 || all.includes(event.target as HTMLInputElement)) return;
      const box = first.getBoundingClientRect();
      const upright = first.getAttribute('aria-orientation') === 'vertical';
      const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
      if (!inside) return;
      let share = upright ? (box.bottom - event.clientY) / box.height : (event.clientX - box.left) / box.width;
      if (!upright && context.rightToLeft()) share = 1 - share;
      const [min, max] = range(first);
      const to = min + share * (max - min);
      const nearest = all.reduce((best, one) => {
        const [away, held] = [Math.abs(one.valueAsNumber - to), Math.abs(best.valueAsNumber - to)];
        return away < held || (away === held && to > one.valueAsNumber) ? one : best;
      }, first);
      if (nearest.disabled || nearest.getAttribute('aria-disabled') === 'true' || nearest.getAttribute('aria-readonly') === 'true') return;
      event.preventDefault();
      nearest.focus();
      nearest.value = String(to);
      nearest.dispatchEvent(new Event('input', { bubbles: true }));
      nearest.dispatchEvent(new Event('change', { bubbles: true }));
    };
    // On the way down to the slider, so it is held before anything else hears where it went.
    element.addEventListener('input', onMove, true);
    element.addEventListener('change', onMove, true);
    element.addEventListener('pointerdown', onPress);
    return {
      itemsChanged: draw,
      update(reads) {
        pass = reads['pass'] === true || reads['pass'] === 'true';
        gap = typeof reads['gap'] === 'number' ? Math.max(0, reads['gap']) : Number(text(reads['gap'])) || 0;
        draw();
      },
      detach() {
        element.removeEventListener('input', onMove, true);
        element.removeEventListener('change', onMove, true);
        element.removeEventListener('pointerdown', onPress);
        element.removeAttribute('data-ir-one-track');
        element.style.display = '';
        for (const item of context.items()) item.element.style.gridArea = '';
        for (const input of inputs()) {
          for (const name of ['--ir-paint', '--ir-range', 'pointer-events', 'position', 'z-index']) input.style.removeProperty(name);
        }
      },
    };
  },
};
