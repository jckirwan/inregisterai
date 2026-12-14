import { setAttr, text, type Behaviour } from './behaviour.ts';

const KINDS = ['page', 'step', 'location', 'true'] as const;

/**
 * `mark-current`: `aria-current` on the control of the one item whose key is `current`, and on no other. `kind` says what
 * current means (page unless said). It is set again whenever the items or `current` change, so it is always true.
 */
export const behaviour: Behaviour = {
  name: 'mark-current',
  attach(context) {
    return {
      update(reads) {
        const current = text(reads['current']);
        const asked = text(reads['kind']);
        const kind = (KINDS as readonly string[]).includes(asked) ? asked : 'page';
        for (const item of context.items()) setAttr(item.control, 'aria-current', current !== '' && item.key === current ? kind : undefined);
      },
      detach() {
        for (const item of context.items()) setAttr(item.control, 'aria-current', undefined);
      },
    };
  },
};
