import { focusedIn } from '../blocks/root.ts';
import { partAt, setAttr, type Behaviour } from './behaviour.ts';

/** The buttons of a tree a person can see now, in page order. One in a folded branch is left out. */
const shownIn = (tree: HTMLElement): HTMLElement[] => [...tree.querySelectorAll<HTMLElement>('button')].filter(one => one.closest('[hidden]') === null);

/**
 * `tree-keys`: the buttons inside the atom are one tree, and one stop for the Tab key. A button that folds a part, as `disclose`
 * makes one, is a branch: what is in its part is one level down. Up and Down go through what is shown, Home and End to the ends.
 * The arrow toward the end opens a folded branch, and goes into an open one; the arrow toward the start folds an open branch, and
 * from anything else goes to the branch it is in. The two turn round in a language read right to left. A letter goes to the next
 * one that starts with it.
 *
 * It keeps the tree's roles true: `tree` on the atom, `treeitem` on each button with its level and its place among its siblings,
 * and `group` on each branch's part. Folding is the branch's own: a key presses it, so the page answers as it answers a press.
 */
export const behaviour: Behaviour = {
  name: 'tree-keys',
  attach(context) {
    const { element } = context;
    let by: unknown;
    /** The button that holds the one stop. */
    let stop: HTMLElement | undefined;

    const partOf = (button: HTMLElement): HTMLElement | null => partAt(element, button.getAttribute('aria-controls'));

    /** Gives every button and part its role, its level and its place, and one button the stop. */
    const apply = (): void => {
      const buttons = [...element.querySelectorAll<HTMLElement>('button')];
      const parts = new Map<HTMLElement, HTMLElement>();
      for (const button of buttons) {
        const part = partOf(button);
        if (part !== null && button.hasAttribute('aria-expanded')) parts.set(part, button);
      }
      for (const part of parts.keys()) setAttr(part, 'role', 'group');
      const holderOf = (button: HTMLElement): HTMLElement | undefined => {
        for (let at = button.parentElement; at !== null && at !== element; at = at.parentElement) if (parts.has(at)) return at;
        return undefined;
      };
      const siblings = new Map<HTMLElement | undefined, HTMLElement[]>();
      for (const button of buttons) {
        const holder = holderOf(button);
        const list = siblings.get(holder) ?? [];
        siblings.set(holder, list);
        list.push(button);
      }
      const levelOf = (holder: HTMLElement | undefined): number => {
        const branch = holder === undefined ? undefined : parts.get(holder);
        return branch === undefined ? 1 : levelOf(holderOf(branch)) + 1;
      };
      for (const [holder, list] of siblings) {
        const level = String(levelOf(holder));
        list.forEach((button, index) => {
          setAttr(button, 'role', 'treeitem');
          setAttr(button, 'aria-level', level);
          setAttr(button, 'aria-posinset', String(index + 1));
          setAttr(button, 'aria-setsize', String(list.length));
        });
      }
      const shown = shownIn(element);
      if (stop === undefined || !shown.includes(stop)) {
        // A branch folded over the stop takes it. A tree drawn for the first time starts at the page the person is on.
        const over = stop?.isConnected === true ? shown.filter(one => partOf(one)?.contains(stop ?? null) === true).at(-1) : undefined;
        stop = over ?? shown.find(one => one.hasAttribute('aria-current')) ?? shown[0];
      }
      for (const button of buttons) setAttr(button, 'tabindex', button === stop ? '0' : '-1');
    };

    const go = (to: HTMLElement | undefined): void => {
      if (to === undefined) return;
      stop = to;
      apply();
      to.focus();
    };

    const onKey = (event: KeyboardEvent): void => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      const shown = shownIn(element);
      const at = shown.findIndex(one => one === event.target);
      const button = shown[at];
      if (button === undefined) return;
      const open = button.getAttribute('aria-expanded');
      const [into, out] = context.rightToLeft() ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
      let to: HTMLElement | undefined;
      if (event.key === 'ArrowDown') to = shown[at + 1];
      else if (event.key === 'ArrowUp') to = shown[at - 1];
      else if (event.key === 'Home') to = shown[0];
      else if (event.key === 'End') to = shown.at(-1);
      else if (event.key === into) {
        if (open === 'false') button.click();
        else if (open === 'true') to = shown.find(one => partOf(button)?.contains(one) === true);
      } else if (event.key === out) {
        if (open === 'true') button.click();
        else to = shown.slice(0, at).filter(one => partOf(one)?.contains(button) === true).at(-1);
      } else if (event.key.length === 1 && event.key !== ' ') {
        const letter = event.key.toLocaleLowerCase();
        to = [...shown.slice(at + 1), ...shown.slice(0, at)].find(one => (one.textContent ?? '').trim().toLocaleLowerCase().startsWith(letter));
        if (to === undefined) return;
      } else return;
      event.preventDefault();
      go(to);
    };
    /** A press moves the stop to what was pressed, so Tab comes back there. */
    const onFocus = (): void => {
      const at = focusedIn(element);
      if (at instanceof HTMLElement && at !== stop && at.localName === 'button' && element.contains(at)) {
        stop = at;
        apply();
      }
    };
    element.addEventListener('keydown', onKey);
    element.addEventListener('focusin', onFocus);
    // What is inside is another card's, so its folding and its lists are followed here. Only what others write is watched.
    const watch = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(apply);
    watch?.observe(element, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'aria-expanded', 'aria-controls'] });
    return {
      update(reads) {
        by = reads['by'];
        setAttr(element, 'role', 'tree');
        setAttr(element, 'aria-labelledby', partAt(element, by)?.id);
        apply();
      },
      detach() {
        watch?.disconnect();
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('focusin', onFocus);
      },
    };
  },
};
