import { partAt, type Behaviour } from './behaviour.ts';

/**
 * `keep-apart`: two number controls inside the atom, `low` and `high`, never pass each other. The one a person moves stops at the
 * other, or `gap` short of it. It is held before anything else hears of the move, so the page and the control's own look are only
 * ever told a pair that makes sense. The other control never moves by itself. `pair` is raised with both numbers when the page is
 * first drawn and each time one of them moves, so the page can show them while they are dragged.
 */
export const behaviour: Behaviour = {
  name: 'keep-apart',
  attach(context) {
    const { element } = context;
    let reads: Readonly<Record<string, unknown>> = {};
    const inputOf = (name: string): HTMLInputElement | undefined => {
      const part = partAt(element, reads[name]);
      const control = part === null ? undefined : context.controlOf(part);
      return control instanceof HTMLInputElement ? control : undefined;
    };
    let said = '';
    const say = (): void => {
      const [low, high] = [inputOf('low')?.valueAsNumber ?? NaN, inputOf('high')?.valueAsNumber ?? NaN];
      if (!Number.isFinite(low) || !Number.isFinite(high) || said === `${low} ${high}`) return;
      said = `${low} ${high}`;
      context.raise('pair', { low, high });
    };
    const hold = (event: Event): void => {
      const low = inputOf('low');
      const high = inputOf('high');
      if (low === undefined || high === undefined || (event.target !== low && event.target !== high)) return;
      const [from, to] = [low.valueAsNumber, high.valueAsNumber];
      const gap = typeof reads['gap'] === 'number' ? Math.max(0, reads['gap']) : 0;
      // An empty number field is no number yet, so there is nothing to keep it from.
      if (!Number.isFinite(from) || !Number.isFinite(to) || to - from >= gap) return;
      if (event.target === low) low.value = String(to - gap);
      else high.value = String(from + gap);
    };
    const onChange = (event: Event): void => {
      hold(event);
      say();
    };
    // On the way down to the control, so it runs before the control's own block hears the event. A number that is typed is held only
    // once it is given, since its first digit is rarely what the person means.
    const onInput = (event: Event): void => {
      if (event.target instanceof HTMLInputElement && event.target.type === 'range') onChange(event);
    };
    element.addEventListener('input', onInput, true);
    element.addEventListener('change', onChange, true);
    return {
      update(next) {
        reads = next;
        say();
      },
      detach() {
        element.removeEventListener('input', onInput, true);
        element.removeEventListener('change', onChange, true);
      },
    };
  },
};
