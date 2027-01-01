import { partAt, type Behaviour } from './behaviour.ts';

/**
 * `reveal`: a slider shows as much of a part as its value says, from the start of the line, so two pictures laid on top of each
 * other can be compared. Both stay whole and in place; the upper one is only clipped. The slider is the browser's own, so it moves
 * with the arrow keys, a press on its track and a drag.
 */
export const behaviour: Behaviour = {
  name: 'reveal',
  attach(context) {
    let part: HTMLElement | null = null;
    const input = context.control() as HTMLInputElement;
    const show = (): void => {
      if (part === null) return;
      const least = Number(input.min || 0);
      const most = Number(input.max || 100);
      const share = most > least ? Math.min(1, Math.max(0, (Number(input.value) - least) / (most - least))) : 0;
      const off = `${Math.round((1 - share) * 1000) / 10}%`;
      part.style.clipPath = context.rightToLeft() ? `inset(0 0 0 ${off})` : `inset(0 ${off} 0 0)`;
    };
    input.addEventListener('input', show);
    input.addEventListener('change', show);
    return {
      update(reads) {
        const found = partAt(context.element, reads['part']);
        if (found !== part && part !== null) part.style.clipPath = '';
        part = found;
        show();
      },
      detach() {
        input.removeEventListener('input', show);
        input.removeEventListener('change', show);
        if (part !== null) part.style.clipPath = '';
      },
    };
  },
};
