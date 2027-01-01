import { partAt, setAttr, text, truth, type Behaviour } from './behaviour.ts';

/**
 * `pick-one`: the atom is a `radiogroup`, named by `label` or by the part `labelledby` points at. It draws nothing and
 * holds no state: the radios inside keep their real inputs, so the browser keeps one picked, the arrow keys move between
 * them, and the Tab key stops once on the group. Only the role and the name are its own (0053).
 */
export const behaviour: Behaviour = {
  name: 'pick-one',
  attach(context) {
    const { element } = context;
    let orientation = '';
    let holdEnter = false;
    const onKey = (event: KeyboardEvent): void => {
      if (!(event.target instanceof HTMLInputElement) || event.target.type !== 'radio') return;
      // Only the arrows of the group's own direction move; the others do nothing.
      const off = orientation === 'horizontal' ? ['ArrowUp', 'ArrowDown'] : orientation === 'vertical' ? ['ArrowLeft', 'ArrowRight'] : [];
      if (off.includes(event.key)) event.preventDefault();
      if (holdEnter && event.key === 'Enter') event.preventDefault();
    };
    element.addEventListener('keydown', onKey);
    return {
      update(reads) {
        orientation = text(reads['orientation']);
        holdEnter = truth(reads['holdenter']);
        setAttr(element, 'aria-orientation', orientation === '' ? undefined : orientation);
        const label = text(reads['label']);
        const by = partAt(element, reads['labelledby'])?.id;
        setAttr(element, 'role', 'radiogroup');
        setAttr(element, 'aria-labelledby', by);
        setAttr(element, 'aria-label', by === undefined && label !== '' ? label : undefined);
      },
      detach() {
        element.removeEventListener('keydown', onKey);
        for (const name of ['role', 'aria-label', 'aria-labelledby', 'aria-orientation']) setAttr(element, name, undefined);
      },
    };
  },
};
