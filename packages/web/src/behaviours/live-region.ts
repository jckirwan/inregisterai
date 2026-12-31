import { setAttr, text, truth, type Behaviour } from './behaviour.ts';

/**
 * `live-region`: the atom is a live region, so a screen reader says what arrives in it without moving focus. It keeps `role` and
 * `aria-live` on the atom's control: `status` and `polite` (said when the reader is free), or with `urgency` set to `assertive`,
 * `alert` and `assertive` (said at once). With `kind` `log` it is a log: new entries are said politely. It is on the page before anything arrives in it, as a screen reader needs.
 */
export const behaviour: Behaviour = {
  name: 'live-region',
  attach(context) {
    return {
      update(reads) {
        const kind = text(reads['kind']);
        const assertive = kind === 'alert' || (kind === '' && text(reads['urgency']) === 'assertive');
        const control = context.control();
        setAttr(control, 'role', kind === 'log' ? 'log' : assertive ? 'alert' : 'status');
        setAttr(control, 'aria-live', assertive ? 'assertive' : 'polite');
        const newest = truth(reads['newonly']);
        setAttr(control, 'aria-atomic', newest ? 'false' : undefined);
        setAttr(control, 'aria-relevant', newest ? 'additions text' : undefined);
      },
      detach() {},
    };
  },
};
