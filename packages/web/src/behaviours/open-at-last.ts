import { partAt, setAttr, text, truth, type Behaviour } from './behaviour.ts';

const POPUPS = ['menu', 'listbox', 'tree', 'grid', 'dialog'] as const;

/** What can take focus in the part it opens: the items a behaviour there named, else its buttons and links. */
function itemsIn(panel: HTMLElement): HTMLElement[] {
  const named = [...panel.querySelectorAll<HTMLElement>('[role=menuitem], [role=option]')];
  const list = named.length > 0 ? named : [...panel.querySelectorAll<HTMLElement>('button, a[href]')];
  return list.filter(one => !one.hasAttribute('disabled') && one.closest('[hidden]') === null);
}

/**
 * `open-at-last`: the button that opens a list, as a menu button is. The Down arrow on it asks to open the list, and the Up arrow
 * asks to open it at its last item: each raises `expand` with `open: true`, which the page answers as it answers a press. When
 * `open` turns true, focus goes to the first item of the part `panel` points at, or to the last after the Up arrow. It keeps
 * `aria-haspopup` on the button's control true, saying what it opens (`popup`, a menu unless said).
 */
export const behaviour: Behaviour = {
  name: 'open-at-last',
  attach(context) {
    const { element } = context;
    let open = false;
    let last = false;
    let panelId: unknown;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      last = event.key === 'ArrowUp';
      if (open) focusItem();
      else context.raise('expand', { open: true });
    };
    const focusItem = (): void => {
      const panel = partAt(element, panelId);
      const items = panel === null ? [] : itemsIn(panel);
      const item = last ? items[items.length - 1] : items[0];
      last = false;
      item?.focus();
    };
    element.addEventListener('keydown', onKey);
    return {
      update(reads) {
        const was = open;
        open = truth(reads['open']);
        panelId = reads['panel'];
        setAttr(context.control(), 'aria-haspopup', POPUPS.find(one => one === text(reads['popup'])) ?? 'menu');
        // After every behaviour has run, so the part is shown before focus moves into it.
        if (open && !was) queueMicrotask(focusItem);
        if (!open) last = false;
      },
      detach() {
        element.removeEventListener('keydown', onKey);
      },
    };
  },
};
