import { setAttr, text, truth, type Behaviour } from './behaviour.ts';

/** How far each step turns, in degrees. */
const TURNS: Readonly<Record<string, number>> = { slight: 6, regular: 12 };

/**
 * `tilt`: the atom turns a little toward a mouse or pen over it, and lies flat again as it leaves. With `glare`, a soft light
 * follows the pointer. With `depth`, what the atom holds stands out from it, each further than the one before, and no light is
 * drawn, since the edge a light is clipped to would press the parts flat. It is decoration only: nothing is shown, said or done by it, so a keyboard or a finger misses nothing. It
 * does nothing for a person who asked for less motion.
 */
export const behaviour: Behaviour = {
  name: 'tilt',
  attach(context) {
    let most = TURNS['regular']!;
    let glare = false;
    const control = context.control();
    let box: DOMRect | undefined;
    const flat = (): void => {
      box = undefined;
      control.style.removeProperty('transform');
      control.style.removeProperty('--ir-glare-x');
      control.style.removeProperty('--ir-glare-y');
    };
    const onMove = (event: PointerEvent): void => {
      if (event.pointerType === 'touch' || context.lessMotion()) return;
      // Measured as the pointer arrives, while it still lies flat.
      box ??= control.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return;
      const x = Math.max(-1, Math.min(1, ((event.clientX - box.left) / box.width) * 2 - 1));
      const y = Math.max(-1, Math.min(1, ((event.clientY - box.top) / box.height) * 2 - 1));
      control.style.transform = `perspective(50rem) rotateX(${(-y * most).toFixed(1)}deg) rotateY(${(x * most).toFixed(1)}deg)`;
      if (!glare) return;
      control.style.setProperty('--ir-glare-x', `${(x * 50).toFixed(1)}%`);
      control.style.setProperty('--ir-glare-y', `${(y * 50).toFixed(1)}%`);
    };
    control.addEventListener('pointermove', onMove);
    control.addEventListener('pointerleave', flat);
    return {
      update(reads) {
        most = TURNS[text(reads['amount'])] ?? TURNS['regular']!;
        const depth = truth(reads['depth']);
        glare = truth(reads['glare']) && !depth;
        setAttr(control, 'data-ir-tilt', depth ? 'depth' : glare ? 'glare' : '');
      },
      detach() {
        control.removeEventListener('pointermove', onMove);
        control.removeEventListener('pointerleave', flat);
        flat();
        setAttr(control, 'data-ir-tilt', undefined);
      },
    };
  },
};
