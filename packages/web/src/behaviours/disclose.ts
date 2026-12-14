import { partAt, setAttr, truth, type Behaviour } from './behaviour.ts';

/**
 * `disclose`: a button that shows and hides one part. A press raises `expand` with the open value it asks for; the page sets
 * `open`. It keeps `aria-expanded` and `aria-controls` on the button's control true, and `hidden` on the part. The part
 * fades in over the brand's `motion-steady`, and appears at once for a person who asked for less motion.
 */
export const behaviour: Behaviour = {
  name: 'disclose',
  attach(context) {
    const { element } = context;
    let open = false;
    let first = true;
    const onPress = (event: Event): void => {
      if (event.target !== element) return;
      context.raise('expand', { open: !open });
    };
    element.addEventListener('press', onPress);
    return {
      update(reads) {
        const was = open;
        open = truth(reads['open']);
        const control = context.control();
        const panel = partAt(element, reads['panel']);
        setAttr(control, 'aria-expanded', String(open));
        setAttr(control, 'aria-controls', panel?.id);
        if (panel === null) return;
        panel.hidden = !open;
        const duration = context.motion('motion-steady');
        if (open && !was && !first && duration > 0 && typeof panel.animate === 'function') panel.animate([{ opacity: 0 }, { opacity: 1 }], { duration, easing: 'ease-out' });
        first = false;
      },
      detach() {
        element.removeEventListener('press', onPress);
      },
    };
  },
};
