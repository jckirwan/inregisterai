import { rowAt } from '../blocks/row-places.ts';
import { choicesOf, type Behaviour, type Item } from './behaviour.ts';

/**
 * How long the letters a person has typed are kept, so that typing "ed" finds "Edit" and not the first "e" and then the first "d".
 * It is the pause the ARIA Authoring Practices give for type-ahead, not a motion, so it stays the same for a person who asked
 * for less motion.
 */
const TYPING = 700;

/** The words of an item as a person reads them: its control's own, or, for a box or a radio drawn beside its words, the item's. */
const wordsOf = (item: Item): string => (item.control.textContent ?? '').trim() || (item.element.textContent ?? '').trim();

/**
 * `type-ahead`: typing a letter while focus is on one of the atom's items moves focus to the next item whose words start with what
 * has been typed. Letters typed close together add up, so "ed" finds "Edit"; the same letter again goes on to the next item that
 * starts with it. It sets no ARIA: the item it moves to is reached as if by the arrow keys.
 */
export const behaviour: Behaviour = {
  name: 'type-ahead',
  attach(context) {
    const { element } = context;
    let typed = '';
    let typedAt = 0;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key.length !== 1 || event.key === ' ' || event.ctrlKey || event.metaKey || event.altKey) return;
      const items = choicesOf(context);
      const from = items.findIndex(item => item.control === event.target || item.control.contains(event.target as Node));
      if (from < 0) return;
      const now = Date.now();
      typed = now - typedAt > TYPING ? event.key : typed + event.key;
      typedAt = now;
      const wanted = typed.toLowerCase();
      // One letter looks from the next item on; more letters look from the one focused, so "ed" stays on "Edit".
      const start = from + (typed.length === 1 ? 1 : 0);
      // A long list mounts only some rows (0213), so the words are looked for in its data, and the row found is mounted.
      const place = rowAt(items[from]!.element);
      if (place !== undefined) {
        const first = place.index + (typed.length === 1 ? 1 : 0);
        for (let step = 0; step < place.rows.count; step += 1) {
          const index = (first + step) % place.rows.count;
          if (!place.rows.words(index).toLowerCase().startsWith(wanted)) continue;
          const row = place.rows.reveal(index);
          const found = choicesOf(context).find(item => item.element === row);
          if (found === undefined) return;
          event.preventDefault();
          found.control.focus();
          return;
        }
        return;
      }
      for (let step = 0; step < items.length; step += 1) {
        const item = items[(start + step) % items.length];
        if (item === undefined || !wordsOf(item).toLowerCase().startsWith(wanted)) continue;
        event.preventDefault();
        item.control.focus();
        return;
      }
    };
    element.addEventListener('keydown', onKey);
    return {
      update() {},
      detach() {
        element.removeEventListener('keydown', onKey);
      },
    };
  },
};
