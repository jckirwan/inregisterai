import { partAt, setAttr, text, type Behaviour } from './behaviour.ts';

/**
 * `pick-one`: the atom is a `radiogroup`, named by `label` or by the part `labelledby` points at. It draws nothing and
 * holds no state: the radios inside keep their real inputs, so the browser keeps one picked, the arrow keys move between
 * them, and the Tab key stops once on the group. Only the role and the name are its own (0053).
 */
export const behaviour: Behaviour = {
  name: 'pick-one',
  attach(context) {
    const { element } = context;
    return {
      update(reads) {
        const label = text(reads['label']);
        const by = partAt(element, reads['labelledby'])?.id;
        setAttr(element, 'role', 'radiogroup');
        setAttr(element, 'aria-labelledby', by);
        setAttr(element, 'aria-label', by === undefined && label !== '' ? label : undefined);
      },
      detach() {
        for (const name of ['role', 'aria-label', 'aria-labelledby']) setAttr(element, name, undefined);
      },
    };
  },
};
