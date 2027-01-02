import { partAt, setAttr, text, type Behaviour } from './behaviour.ts';

/**
 * `toolbar-role`: the atom is a named toolbar (the ARIA Authoring Practices). Every control in it, those in a row or a stack
 * placed inside it too, is one stop for the Tab key, moved through with the arrows, Home and End. A field that takes typing keeps
 * its own arrows and its own stop. A nested row or stack that holds controls is a group, and each divider is a separator a screen
 * reader meets. What opens over the page, such as a menu's list, keeps its own keys.
 */

const CONTROLS = 'button, a[href], input, select, textarea, [tabindex]';
/** Controls whose own arrows matter, so they are not part of the arrow row. */
const TYPED = 'textarea, select, input:not([type=checkbox], [type=radio], [type=button], [type=submit], [type=reset])';
/** What opens over the page has its own keys. */
const APART = '[popover], dialog, [role=menu], [role=listbox], [role=dialog], [hidden], [inert]';

export const behaviour: Behaviour = {
  name: 'toolbar-role',
  attach(context) {
    const { element } = context;
    let down = false;
    let both = false;
    let wrap = true;
    /** The part whose control holds the Tab stop until a person moves. */
    let asked: unknown;
    /** Or the item whose key holds it, which a page can name where the items come by a slot. */
    let first = '';
    /** The control that holds the Tab stop. */
    let current: HTMLElement | undefined;
    const apart = (one: Element): boolean => {
      const out = one.closest(APART);
      return out !== null && out !== element && element.contains(out);
    };
    const controls = (): HTMLElement[] => [...element.querySelectorAll<HTMLElement>(CONTROLS)].filter(one => !one.matches(TYPED) && !apart(one));
    const apply = (): HTMLElement[] => {
      const all = controls();
      if (current === undefined || !all.includes(current)) {
        const part = partAt(element, asked) ?? (first === '' ? null : (context.items().find(one => one.key === first)?.element ?? context.keyed?.(first) ?? null));
        current = all.find(one => part !== null && part.contains(one)) ?? all[0];
      }
      for (const one of all) {
        const value = one === current ? 0 : -1;
        if (one.tabIndex !== value || !one.hasAttribute('tabindex')) one.tabIndex = value;
      }
      return all;
    };
    const dress = (): void => {
      // A row or a stack inside, with something to press in it, is a group.
      for (const item of context.items()) {
        const box = item.control;
        if (/^ir-(row|stack)$/.test(item.element.localName) && box.querySelector(CONTROLS) !== null && !box.hasAttribute('role')) box.setAttribute('role', 'group');
      }
      // A line between controls is a separator, across the way the arrows go.
      for (const rule of element.querySelectorAll('hr')) {
        if (apart(rule)) continue;
        rule.removeAttribute('aria-hidden');
        setAttr(rule, 'aria-orientation', down ? 'horizontal' : 'vertical');
      }
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      const all = controls();
      const from = all.indexOf(event.target as HTMLElement);
      if (from < 0) return;
      const back = context.rightToLeft();
      // Space presses a link here, as it presses every other item of a toolbar.
      if (event.key === ' ' && all[from]?.localName === 'a') {
        event.preventDefault();
        all[from]?.click();
        return;
      }
      const steps: Readonly<Record<string, number | undefined>> = {
        ...(both ? { ArrowDown: from + 1, ArrowUp: from - 1 } : {}),
        [down ? 'ArrowDown' : back ? 'ArrowLeft' : 'ArrowRight']: from + 1,
        [down ? 'ArrowUp' : back ? 'ArrowRight' : 'ArrowLeft']: from - 1,
        Home: 0,
        End: all.length - 1,
      };
      const to = steps[event.key];
      if (to === undefined) return;
      // The toolbar owns these keys: a group inside with keys of its own does not move as well.
      event.preventDefault();
      event.stopImmediatePropagation();
      current = all[wrap ? (to + all.length) % all.length : Math.max(0, Math.min(all.length - 1, to))];
      apply();
      current?.focus();
    };
    const onFocus = (event: FocusEvent): void => {
      if (controls().includes(event.target as HTMLElement)) {
        current = event.target as HTMLElement;
        apply();
      }
    };
    element.addEventListener('keydown', onKey, true);
    element.addEventListener('focusin', onFocus);
    // Blocks inside draw after the toolbar, and a behaviour inside may give its own Tab stops.
    const watch = typeof MutationObserver === 'function' ? new MutationObserver(() => (dress(), apply())) : undefined;
    watch?.observe(element, { childList: true, subtree: true, attributes: true, attributeFilter: ['tabindex', 'hidden'] });
    return {
      itemsChanged() {
        dress();
        apply();
      },
      update(reads) {
        down = text(reads['orientation']) === 'vertical';
        both = text(reads['orientation']) === 'both';
        wrap = reads['wrap'] !== false;
        asked = reads['current'];
        first = text(reads['first']);
        const control = context.control();
        const by = partAt(element, reads['labelledby'])?.id;
        const label = text(reads['label']);
        setAttr(control, 'role', 'toolbar');
        setAttr(control, 'aria-orientation', down ? 'vertical' : 'horizontal');
        setAttr(control, 'aria-labelledby', by);
        setAttr(control, 'aria-label', by === undefined && label !== '' ? label : undefined);
        dress();
        apply();
      },
      detach() {
        watch?.disconnect();
        element.removeEventListener('keydown', onKey, true);
        element.removeEventListener('focusin', onFocus);
      },
    };
  },
};
