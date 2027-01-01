import { partAt, setAttr, text, truth, type Behaviour } from './behaviour.ts';

/**
 * `pick-one`: the atom is a `radiogroup`, named by `label` or by the part `labelledby` points at. It draws nothing and
 * holds no state: the radios inside keep their real inputs, so the browser keeps one picked, the arrow keys move between
 * them, and the Tab key stops once on the group. Only the role and the name are its own (0053).
 *
 * With `unpick`, a press on the radio already chosen lets it go, by pointer, Space or Enter, and raises `unpick` with its
 * value, so the page can clear what it holds. Enter then takes a radio as Space does.
 */
export const behaviour: Behaviour = {
  name: 'pick-one',
  attach(context) {
    const { element } = context;
    let orientation = '';
    let holdEnter = false;
    let unpick = false;
    /** The radio a press began on, and whether it was chosen then: by the time of its click the browser has chosen it. */
    let pressed: { readonly input: HTMLInputElement; readonly was: boolean } | undefined;
    const radioOf = (target: EventTarget | null): HTMLInputElement | undefined => {
      if (!(target instanceof Element)) return undefined;
      const found = target.closest('label')?.control ?? target;
      return found instanceof HTMLInputElement && found.type === 'radio' ? found : undefined;
    };
    const noted = (event: Event): void => {
      const input = radioOf(event.target);
      pressed = input === undefined ? undefined : { input, was: input.checked };
    };
    const letGo = (input: HTMLInputElement): void => {
      if (input.disabled || input.getAttribute('aria-disabled') === 'true') return;
      input.checked = false;
      context.raise('unpick', { value: input.value });
    };
    const onClick = (event: Event): void => {
      if (!unpick || pressed === undefined || event.target !== pressed.input || !pressed.was) return;
      const { input } = pressed;
      pressed = undefined;
      letGo(input);
    };
    element.addEventListener('pointerdown', noted, true);
    element.addEventListener('keydown', noted, true);
    element.addEventListener('click', onClick);
    const onKey = (event: KeyboardEvent): void => {
      if (!(event.target instanceof HTMLInputElement) || event.target.type !== 'radio') return;
      // Only the arrows of the group's own direction move; the others do nothing.
      const off = orientation === 'horizontal' ? ['ArrowUp', 'ArrowDown'] : orientation === 'vertical' ? ['ArrowLeft', 'ArrowRight'] : [];
      if (off.includes(event.key)) event.preventDefault();
      if (holdEnter && event.key === 'Enter') return event.preventDefault();
      if (!unpick || (event.key !== 'Enter' && event.key !== ' ')) return;
      // The browser raises no click for Space on the chosen radio, and does nothing at all for Enter.
      if (event.target.checked) {
        event.preventDefault();
        letGo(event.target);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        event.target.click();
      }
    };
    element.addEventListener('keydown', onKey);
    return {
      update(reads) {
        orientation = text(reads['orientation']);
        holdEnter = truth(reads['holdenter']);
        unpick = truth(reads['unpick']);
        setAttr(element, 'aria-orientation', orientation === '' ? undefined : orientation);
        const label = text(reads['label']);
        const by = partAt(element, reads['labelledby'])?.id;
        setAttr(element, 'role', 'radiogroup');
        setAttr(element, 'aria-labelledby', by);
        setAttr(element, 'aria-label', by === undefined && label !== '' ? label : undefined);
      },
      detach() {
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('pointerdown', noted, true);
        element.removeEventListener('keydown', noted, true);
        element.removeEventListener('click', onClick);
        for (const name of ['role', 'aria-label', 'aria-labelledby', 'aria-orientation']) setAttr(element, name, undefined);
      },
    };
  },
};
