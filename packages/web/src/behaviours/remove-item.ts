import type { Behaviour } from './behaviour.ts';

/** What a person types words in, where Delete and Backspace take away a letter. */
const TYPED = 'textarea, select, input:not([type=checkbox], [type=radio], [type=button], [type=submit]), [contenteditable]';

/**
 * `remove-item`: Delete or Backspace on an item of the atom raises `dropitem` with its key and its place, and the page takes it from
 * its list. The page then puts focus on the next item, or the one before, as it does for anything with focus that goes.
 */
export const behaviour: Behaviour = {
  name: 'remove-item',
  attach(context) {
    const { element } = context;
    const onKey = (event: KeyboardEvent): void => {
      if ((event.key !== 'Delete' && event.key !== 'Backspace') || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      if (event.target instanceof Element && event.target.matches(TYPED)) return;
      const index = context.items().findIndex(one => event.target instanceof Node && one.element.contains(event.target));
      const item = context.items()[index];
      if (item === undefined) return;
      event.preventDefault();
      // A key held down takes one, not all of them.
      if (!event.repeat) context.raise('dropitem', { key: item.key, index: index + 1 });
    };
    element.addEventListener('keydown', onKey);
    return { update: () => undefined, detach: () => element.removeEventListener('keydown', onKey) };
  },
};
