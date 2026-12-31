import { setAttr, text, type Behaviour } from './behaviour.ts';

/**
 * `reading-direction`: sets which way one part is read, apart from the page's language: `ltr`, `rtl`, or `auto` for the
 * browser to tell from the words. Left out, the part is read as what is round it.
 */
export const behaviour: Behaviour = {
  name: 'reading-direction',
  attach(context) {
    return {
      update(reads) {
        const way = text(reads['way']);
        setAttr(context.element, 'dir', way === 'ltr' || way === 'rtl' || way === 'auto' ? way : undefined);
      },
      detach() {
        setAttr(context.element, 'dir', undefined);
      },
    };
  },
};
