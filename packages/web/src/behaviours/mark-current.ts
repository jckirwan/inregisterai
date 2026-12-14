import { setAttr, text, truth, type Behaviour } from './behaviour.ts';

const KINDS = ['page', 'step', 'location', 'true'] as const;

/**
 * `mark-current`: `aria-current` on the control of the one item whose key is `current`, or of the last item with `last`, and
 * on no other. `kind` says what current means (page unless said). It is set again whenever the items or what it reads change,
 * so it is always true.
 *
 * One owner per ARIA attribute (0055): it tells each item it works over that it owns `aria-current` there, with
 * `data-ir-current-by`, so an atom that would mark itself, such as a link to the page being shown, leaves it alone.
 */
export const behaviour: Behaviour = {
  name: 'mark-current',
  attach(context) {
    let told: readonly HTMLElement[] = [];
    return {
      update(reads) {
        const current = text(reads['current']);
        const last = truth(reads['last']);
        const asked = text(reads['kind']);
        const kind = (KINDS as readonly string[]).includes(asked) ? asked : 'page';
        const items = context.items();
        for (const one of told) if (!items.some(item => item.element === one)) setAttr(one, 'data-ir-current-by', undefined);
        told = items.map(item => item.element);
        items.forEach((item, index) => {
          setAttr(item.element, 'data-ir-current-by', 'mark-current');
          const marked = last ? index === items.length - 1 : current !== '' && item.key === current;
          setAttr(item.control, 'aria-current', marked ? kind : undefined);
        });
      },
      detach() {
        for (const item of context.items()) setAttr(item.control, 'aria-current', undefined);
        for (const one of told) setAttr(one, 'data-ir-current-by', undefined);
        told = [];
      },
    };
  },
};
