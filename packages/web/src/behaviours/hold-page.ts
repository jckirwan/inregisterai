import { text, truth, type Behaviour } from './behaviour.ts';

/** What the page's root had of its own before a hold, and how many open atoms are holding it now. */
interface Hold {
  count: number;
  overflow: string;
  gutter: string;
}

/** One hold per document, shared by every open atom in it, so a submenu opening over its menu holds the page once and frees it once. */
const holds = new WeakMap<Document, Hold>();

/**
 * `hold-page`: while `active`, the page behind does not scroll, as when a modal window is open. The page keeps its place, and the
 * room its scrollbar took stays reserved (`scrollbar-gutter: stable`), so nothing on it shifts when the bar goes. Each atom names
 * its kind in `setting` (menu, select or popover), and the brand turns the hold off for that kind with `--<setting>-hold-page: free`;
 * hold, or none, holds, and the check refuses any other word (IR525). The atom must fit the window and scroll inside itself when it
 * is taller, which `anchor-position` does for the atom it places, or what is below the edge could not be reached.
 */
export const behaviour: Behaviour = {
  name: 'hold-page',
  attach(context) {
    const { element } = context;
    const doc = element.ownerDocument;
    let mine = false;
    const take = (): void => {
      if (mine) return;
      mine = true;
      const held = holds.get(doc);
      if (held !== undefined) {
        held.count += 1;
        return;
      }
      const root = doc.documentElement;
      holds.set(doc, { count: 1, overflow: root.style.overflow, gutter: root.style.getPropertyValue('scrollbar-gutter') });
      root.style.overflow = 'hidden';
      root.style.setProperty('scrollbar-gutter', 'stable');
    };
    const give = (): void => {
      if (!mine) return;
      mine = false;
      const held = holds.get(doc);
      if (held === undefined) return;
      held.count -= 1;
      if (held.count > 0) return;
      holds.delete(doc);
      const root = doc.documentElement;
      root.style.overflow = held.overflow;
      if (held.gutter === '') root.style.removeProperty('scrollbar-gutter');
      else root.style.setProperty('scrollbar-gutter', held.gutter);
    };
    const wanted = (setting: string): boolean => typeof getComputedStyle !== 'function' || getComputedStyle(element).getPropertyValue(`--${setting}-hold-page`).trim() !== 'free';
    return {
      update(reads) {
        // A box a resting pointer opened holds no page: a person only passing over goes on scrolling.
        if (truth(reads['active']) && !element.hasAttribute('data-ir-rested') && wanted(text(reads['setting']) || 'menu')) take();
        else give();
      },
      detach: give,
    };
  },
};
