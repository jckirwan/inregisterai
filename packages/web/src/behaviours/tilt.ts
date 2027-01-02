import { setAttr, text, truth, type Behaviour } from './behaviour.ts';

/** How far each step turns, in degrees. */
const TURNS: Readonly<Record<string, number>> = { slight: 6, regular: 12 };

/** A browser that reads the device's motion only once the person has said it may. */
type Asks = { requestPermission?: () => Promise<string> };

/** How far the device is turned from where it was first held for the atom to be at its furthest. */
const HELD = 30;

/**
 * `tilt`: the atom turns a little toward a mouse or pen over it, and lies flat again as it leaves. With `glare`, a soft light
 * follows the pointer. With `depth`, what the atom holds stands out from it, each further than the one before, and no light is
 * drawn, since the edge a light is clipped to would press the parts flat. It is decoration only: nothing is shown, said or done by it, so a keyboard or a finger misses nothing. It
 * does nothing for a person who asked for less motion.
 *
 * With `device` it turns as the phone is turned too, from where it was first held, while it is on the screen. Where a browser
 * reads the device's motion only by leave, that is asked at a press on the atom and never as the page loads (0324).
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
    /** Leans the atom by how far along each way it is turned, from -1 to 1. */
    const lean = (x: number, y: number): void => {
      control.style.transform = `perspective(50rem) rotateX(${(-y * most).toFixed(1)}deg) rotateY(${(x * most).toFixed(1)}deg)`;
      if (!glare) return;
      control.style.setProperty('--ir-glare-x', `${(x * 50).toFixed(1)}%`);
      control.style.setProperty('--ir-glare-y', `${(y * 50).toFixed(1)}%`);
    };
    const within = (value: number): number => Math.max(-1, Math.min(1, value));
    const view = control.ownerDocument.defaultView;
    /** How the device was first held, and the last lean drawn, so a still hand writes nothing. */
    let held: readonly [number, number] | undefined;
    let drawn = '';
    const onTurn = (event: DeviceOrientationEvent): void => {
      if (event.beta === null || event.gamma === null || context.lessMotion()) return;
      // Which way is across turns with the screen.
      const angle = view?.screen.orientation?.angle ?? 0;
      const [across, down] = angle === 90 ? [event.beta, -event.gamma] : angle === 270 ? [-event.beta, event.gamma] : angle === 180 ? [-event.gamma, -event.beta] : [event.gamma, event.beta];
      held ??= [across, down];
      // In tenths, so the small shake of a hand is no change.
      const x = Math.round(within((across - held[0]) / HELD) * 10) / 10;
      const y = Math.round(within((down - held[1]) / HELD) * 10) / 10;
      const now = `${x} ${y}`;
      if (now === drawn) return;
      drawn = now;
      lean(x, y);
    };
    let turns = false;
    let seen: IntersectionObserver | undefined;
    const hearTurns = (on: boolean): void => {
      view?.[on ? 'addEventListener' : 'removeEventListener']('deviceorientation', onTurn as EventListener);
      if (!on) {
        held = undefined;
        drawn = '';
      }
    };
    /** Where the browser wants leave first, it is asked at a press. A person who says no sees it flat. */
    const ask = (): void => {
      const motion = (view as unknown as { DeviceOrientationEvent?: Asks } | null)?.DeviceOrientationEvent;
      if (!context.lessMotion()) motion?.requestPermission?.().catch(() => {});
    };
    const follow = (on: boolean): void => {
      if (on === turns) return;
      turns = on;
      seen?.disconnect();
      hearTurns(false);
      control[on ? 'addEventListener' : 'removeEventListener']('click', ask);
      if (!on) return flat();
      // Heard only while the atom is on the screen.
      if (typeof IntersectionObserver !== 'function') return hearTurns(true);
      seen = new IntersectionObserver(entries => {
        const shown = entries.at(-1)?.isIntersecting === true;
        hearTurns(shown);
        if (!shown) flat();
      });
      seen.observe(control);
    };
    const onMove = (event: PointerEvent): void => {
      if (event.pointerType === 'touch' || context.lessMotion()) return;
      // Measured as the pointer arrives, while it still lies flat.
      box ??= control.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return;
      lean(within(((event.clientX - box.left) / box.width) * 2 - 1), within(((event.clientY - box.top) / box.height) * 2 - 1));
    };
    control.addEventListener('pointermove', onMove);
    control.addEventListener('pointerleave', flat);
    return {
      update(reads) {
        most = TURNS[text(reads['amount'])] ?? TURNS['regular']!;
        const depth = truth(reads['depth']);
        glare = truth(reads['glare']) && !depth;
        setAttr(control, 'data-ir-tilt', depth ? 'depth' : glare ? 'glare' : '');
        follow(truth(reads['device']));
      },
      detach() {
        control.removeEventListener('pointermove', onMove);
        control.removeEventListener('pointerleave', flat);
        follow(false);
        flat();
        setAttr(control, 'data-ir-tilt', undefined);
      },
    };
  },
};
