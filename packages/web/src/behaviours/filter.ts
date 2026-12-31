import { choiceWords as wordsOf, listedIn, groupsOf, rulesIn, setAttr, text, truth, watchGroups, type Behaviour } from './behaviour.ts';

/**
 * `filter`: shows only the items whose words contain what was `typed`, whatever the letter case, and hides the rest. It owns
 * `hidden` on its items. An item with no words is never shown. A named group of options is looked into: its options are
 * filtered one by one, and the group is hidden when none of them is shown.
 *
 * It tells each item what it is (0053, answer 2), with marks the item's atom reads to draw itself: `data-ir-listed-by` that a
 * behaviour shows and hides it, so the atom leaves `hidden` alone (one owner, 0055); `data-ir-typed` the typed words, so a
 * choice draws them heavier; and `data-ir-chosen` on the item whose words are exactly what was typed, so it draws a tick.
 * With `description`, an option's second line counts too. A divider among the items is shown while nothing is typed, and put
 * away while words narrow the list. It raises `filtered` with how many items are shown, the first time and each time that number changes.
 */
export const behaviour: Behaviour = {
  name: 'filter',
  attach(context) {
    let told: readonly HTMLElement[] = [];
    let count: number | undefined;
    let typed = '';
    let second = false;
    const draw = (): void => {
      const items = listedIn(context);
      for (const one of told) {
        if (items.some(item => item.element === one)) continue;
        for (const mark of ['data-ir-listed-by', 'data-ir-typed', 'data-ir-chosen']) setAttr(one, mark, undefined);
      }
      told = items.map(item => item.element);
      const wanted = typed.trim().toLowerCase();
      let shown = 0;
      for (const item of items) {
        const words = wordsOf(item);
        const also = second && item.element.localName === 'ir-option' ? (item.element.getAttribute('description') ?? '') : '';
        const fits = words !== '' && (words.toLowerCase().includes(wanted) || also.toLowerCase().includes(wanted));
        setAttr(item.element, 'data-ir-listed-by', 'filter');
        setAttr(item.element, 'data-ir-typed', fits && wanted !== '' ? typed.trim() : undefined);
        setAttr(item.element, 'data-ir-chosen', fits && words === typed ? '' : undefined);
        if (item.element.hidden === fits) item.element.hidden = !fits;
        if (fits) shown += 1;
      }
      for (const rule of rulesIn(context)) if (rule.element.hidden === (wanted === '')) rule.element.hidden = wanted !== '';
      // A group with nothing left to show goes too, so its name is not read out over nothing.
      for (const group of groupsOf(context)) {
        const empty = items.every(item => !group.contains(item.element) || item.element.hidden);
        setAttr(group, 'data-ir-listed-by', 'filter');
        if (group.hidden !== empty) group.hidden = empty;
      }
      if (shown === count) return;
      count = shown;
      context.raise('filtered', { count: shown });
    };
    const unwatch = watchGroups(context.element, draw);
    return {
      update(reads) {
        typed = text(reads['typed']);
        second = truth(reads['description']);
        draw();
      },
      detach() {
        unwatch();
        for (const one of told) for (const mark of ['data-ir-listed-by', 'data-ir-typed', 'data-ir-chosen']) setAttr(one, mark, undefined);
        told = [];
      },
    };
  },
};
