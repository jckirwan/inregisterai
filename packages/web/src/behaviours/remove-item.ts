import { setAttr, truth, type Behaviour } from './behaviour.ts';

/** What a person types words in, where Delete and Backspace take away a letter. */
const TYPED = 'textarea, select, input:not([type=checkbox], [type=radio], [type=button], [type=submit]), [contenteditable]';

/**
 * `remove-item`: Delete or Backspace on an item of the atom raises `dropitem` with its key and its place, and the page takes it from
 * its list. The page then puts focus on the next item, or the one before, as it does for anything with focus that goes.
 *
 * With `mark`, the icon at the end of an item is its close mark: a press on it, or within 12px of its middle, raises
 * `dropitem` in place of the item's own press, and each item says Delete is its key. The mark is the item's own icon, so the
 * behaviour draws nothing (0259).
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
    let marked = false;
    /** Heard on the way down, so a press on the mark does not also press the item. */
    const onClick = (event: MouseEvent): void => {
      if (!marked || event.detail === 0 || !(event.target instanceof Node)) return;
      const index = context.items().findIndex(one => one.element.contains(event.target as Node));
      const item = context.items()[index];
      const icons = item?.control.querySelectorAll('[data-ir-icon]');
      const box = icons?.[icons.length - 1]?.getBoundingClientRect();
      if (item === undefined || box === undefined || item.control.getAttribute('aria-disabled') === 'true') return;
      if (Math.abs(event.clientX - (box.left + box.width / 2)) > 12 || Math.abs(event.clientY - (box.top + box.height / 2)) > 12) return;
      event.preventDefault();
      event.stopPropagation();
      context.raise('dropitem', { key: item.key, index: index + 1 });
    };
    element.addEventListener('click', onClick, true);
    const say = (): void => {
      for (const { control } of context.items()) setAttr(control, 'aria-keyshortcuts', marked ? 'Delete' : undefined);
    };
    return {
      update: reads => {
        const now = truth(reads['mark']);
        if (!now && !marked) return;
        marked = now;
        say();
      },
      detach: () => {
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('click', onClick, true);
      },
    };
  },
};
