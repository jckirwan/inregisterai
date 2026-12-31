import { truth, type Behaviour } from './behaviour.ts';

const whole = (value: unknown, other: number): number => (typeof value === 'number' && value > 0 ? Math.ceil(value) : other);

/**
 * `time-left`: a clock that runs down from `seconds` while `active`. `tick` is raised each second with the seconds left, `warn` once
 * when `warn` seconds are left, and `done` when none are. It starts again from the top each time `round` changes, which is how a
 * person is given more time. While `paused` the clock holds, and goes on with the time that was left (0216). It keeps to the clock on the wall: a tab left in the background, or a computer asleep, comes back to
 * the time that is really left.
 */
export const behaviour: Behaviour = {
  name: 'time-left',
  attach(context) {
    const doc = context.element.ownerDocument;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let running = '';
    let end = 0;
    let before = 0;
    let warned = false;
    let said = -1;
    let paused = false;
    /** The time left while the clock is paused. */
    let rest = 0;
    const stop = (): void => {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
    };
    const look = (): void => {
      stop();
      if (running === '') return;
      const away = paused ? rest : Math.max(0, end - Date.now());
      const left = Math.ceil(away / 1000);
      if (left !== said) {
        said = left;
        context.raise('tick', { left });
      }
      if (left <= before && left > 0 && !warned) {
        warned = true;
        context.raise('warn', { left });
      }
      // What it raised may have stopped it, or begun it again.
      if (running === '' || timer !== undefined || paused) return;
      if (left <= 0) {
        running = '';
        context.raise('done', {});
        return;
      }
      // To the moment the number changes, so it does not drift.
      timer = setTimeout(look, away - (left - 1) * 1000 || 1000);
    };
    doc.addEventListener('visibilitychange', look);
    let last = '';
    return {
      update(reads) {
        const seconds = whole(reads['seconds'], 0);
        before = whole(reads['warn'], 60);
        const key = truth(reads['active']) && seconds > 0 ? `${seconds} ${String(reads['round'] ?? '')}` : '';
        const hold = truth(reads['paused']);
        if (key === last) {
          if (hold === paused) return;
          paused = hold;
          if (paused) {
            rest = Math.max(0, end - Date.now());
            stop();
          } else {
            end = Date.now() + rest;
            look();
          }
          return;
        }
        last = key;
        paused = hold;
        stop();
        running = key;
        warned = false;
        said = -1;
        if (key === '') return;
        end = Date.now() + seconds * 1000;
        rest = seconds * 1000;
        look();
      },
      detach() {
        running = '';
        stop();
        doc.removeEventListener('visibilitychange', look);
      },
    };
  },
};
