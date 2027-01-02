import { madeIn, rootOf } from '../blocks/root.ts';
import { partAt, text, truth, type Behaviour } from './behaviour.ts';

/** The atoms in each document that are open and listening, oldest first, so a key meant for the page reaches only the newest. */
const OPEN = new WeakMap<Document, HTMLElement[]>();

/** One panel of a `group`: its name, its button now, and how to put it away when another of the group opens. */
interface Grouped {
  readonly name: string;
  readonly button: () => HTMLElement | null;
  readonly giveWay: () => void;
}
const GROUPS = new WeakMap<Document, Set<Grouped>>();

/**
 * `dismiss`: Escape, or a press outside the atom, raises `dismiss` with its reason. It closes nothing: the page sets the
 * value that shows the atom back to false. On the browser's own modal window the browser's `cancel` is held, so the window
 * stays open until the page says, and the page stays the one owner of whether it is open. `besides` names a part that counts as
 * inside too, such as the button that opened it: a press on it is not a press outside, and Escape on it puts the atom away.
 *
 * A panel that a button opened (one with `besides`) is also put away when focus moves from it, or from its button, to
 * something else on the page, as a Tab past its end does. Left open it would lie over what has focus (WCAG 2.4.11). It counts as
 * a press outside, so `outside: false` holds it too.
 *
 * With `stays`, the panel is not put away as focus moves on, unless what takes focus lies wholly under it (WCAG 2.4.11).
 *
 * With a `group`, a name the panels of one set of buttons share, such as the menus of a site's top bar, it also stays as focus
 * moves to another button of the group, so Shift with Tab from there goes back into it. It is put away when focus leaves the group,
 * when another panel of the group opens, by Escape on any of the buttons, and where the button that took focus lies under it.
 *
 * With focus nowhere (a person tabbed out of it, or the page took focus away), Escape on the page still asks to put it away, so an
 * open atom is never stuck until a press outside.
 *
 * With `side` at `end` the atom sits beside what opened it, as a submenu does (#227): the arrow toward the start (Left, or Right in
 * a language read right to left) inside it puts it away too, with the reason `back`, and goes no further, so the menu it came from
 * keeps the key.
 *
 * With `onpick`, picking a radio or an option inside raises it with the reason `pick`, after the choice is made: a press, or
 * Enter or Space. The arrow keys, which move between radios as they go, close nothing.
 */
export const behaviour: Behaviour = {
  name: 'dismiss',
  attach(context) {
    const { element } = context;
    let active = false;
    let outside = true;
    let stays = false;
    let besides: HTMLElement | null = null;
    let beside = false;
    const inside = (event: Event): boolean => madeIn(event, element) || madeIn(event, besides);
    let mine: Grouped | undefined;
    const others = (): Grouped[] => (mine === undefined ? [] : [...(GROUPS.get(element.ownerDocument) ?? [])].filter(one => one !== mine && one.name === mine?.name));
    /** Whether an event is on another button of the group. */
    const among = (event: Event): boolean => others().some(one => madeIn(event, one.button()));
    const join = (name: string): void => {
      if (name === (mine?.name ?? '')) return;
      const doc = element.ownerDocument;
      const all = GROUPS.get(doc) ?? new Set<Grouped>();
      if (mine !== undefined) all.delete(mine);
      mine = name === '' ? undefined : { name, button: () => besides, giveWay: () => void (active && context.raise('dismiss', { reason: 'outside' })) };
      if (mine !== undefined) all.add(mine);
      GROUPS.set(doc, all);
    };
    let onpick = false;
    let arrowed = false;
    const notArrowed = (): void => void (arrowed = false);
    const onPick = (event: Event): void => {
      if (!active || arrowed || !(event.target instanceof Element)) return;
      if (!(event.target instanceof HTMLInputElement && event.target.type === 'radio') && event.target.closest('[role=option]') === null) return;
      // After the choice's own change is raised.
      setTimeout(() => context.raise('dismiss', { reason: 'pick' }));
    };
    const onPickKey = (event: KeyboardEvent): void => {
      arrowed = event.key.startsWith('Arrow');
      if (event.key !== 'Enter' || event.defaultPrevented || !(event.target instanceof HTMLInputElement) || event.target.type !== 'radio') return;
      event.preventDefault();
      event.target.click();
    };
    const picks = (on: boolean): void => {
      if (on === onpick) return;
      onpick = on;
      const change = on ? element.addEventListener.bind(element) : element.removeEventListener.bind(element);
      change('click', onPick as EventListener);
      change('keydown', onPickKey as EventListener);
      change('keyup', notArrowed);
      change('pointerdown', notArrowed);
    };
    const dialog = (): HTMLDialogElement | null => {
      const control = context.control();
      return control instanceof HTMLDialogElement ? control : null;
    };
    const onCancel = (event: Event): void => {
      if (!active) return;
      event.preventDefault();
      context.raise('dismiss', { reason: 'escape' });
    };
    const onKey = (event: KeyboardEvent): void => {
      if (!active || event.defaultPrevented || dialog() !== null) return;
      const back = context.rightToLeft() ? 'ArrowRight' : 'ArrowLeft';
      if (beside && event.key === back && event.currentTarget === element) {
        event.preventDefault();
        event.stopPropagation();
        context.raise('dismiss', { reason: 'back' });
        return;
      }
      if (event.key !== 'Escape') return;
      event.preventDefault();
      context.raise('dismiss', { reason: 'escape' });
    };
    // Focus nowhere: the key lands on the page itself, not inside the atom, so it is heard on the document. So is one on another button of its group.
    const onPageKey = (event: KeyboardEvent): void => {
      const at = element.ownerDocument.activeElement;
      if (!active || event.defaultPrevented || event.key !== 'Escape' || dialog() !== null) return;
      if (at !== null && at !== element.ownerDocument.body && !among(event)) return;
      // Only the newest open atom answers, so one Escape puts one thing away.
      // An atom taken out of the page without being walked is not newest: it could never answer.
      const open = (OPEN.get(element.ownerDocument) ?? []).filter(one => one.isConnected);
      OPEN.set(element.ownerDocument, open);
      if (open[open.length - 1] !== element) return;
      event.preventDefault();
      context.raise('dismiss', { reason: 'escape' });
    };
    // Pointer down, not click: the press that opened the atom has ended before it is active, so it never counts as outside.
    const onPointer = (event: PointerEvent): void => {
      if (!active || !outside) return;
      const modal = dialog();
      // The path starts at what was pressed, where the target the document sees is the host of the part it is in (0051).
      const [target] = event.composedPath();
      let isOutside: boolean;
      // A window that leaves the page usable has no backdrop: it is pressed outside as any panel is.
      if (modal !== null && !modal.hasAttribute('data-ir-modeless')) {
        // Over the browser's own modal window, a press on its backdrop lands on the window itself, outside its box.
        const box = modal.getBoundingClientRect();
        const within = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
        isOutside = target === modal && !within;
      } else isOutside = !inside(event);
      // A press in a modal window opened over it is that window's, not a press on the page.
      if (modal?.hasAttribute('data-ir-modeless') === true && target instanceof Element && target.closest('dialog:not([data-ir-modeless])[open]') !== null && !inside(event)) isOutside = false;
      // A press on the label that names the button is a press on the button: the browser hands it on. Put away here, it would open again.
      const labelled = target instanceof Element ? target.closest('label')?.control : undefined;
      if (labelled !== undefined && labelled !== null && besides?.contains(labelled) === true) isOutside = false;
      if (isOutside) context.raise('dismiss', { reason: 'outside' });
    };
    /** Whether the focus now moving was in the atom or its button. It is noted as focus goes, since from outside a part only the part's host is seen to lose it. */
    let left = false;
    const onLeave = (event: FocusEvent): void => void (left = event.relatedTarget !== null && (inside(event) || among(event)));
    // Focus in, not out: by now focus has landed, so what puts focus back sees where it went.
    const onFocus = (event: FocusEvent): void => {
      const from = left;
      left = false;
      if (!active || !outside || besides === null || dialog() !== null) return;
      if (from && !inside(event) && !((stays || among(event)) && !covered(event))) context.raise('dismiss', { reason: 'outside' });
    };
    /** Whether what took focus lies wholly under the atom, where a person could not see it. */
    const covered = (event: Event): boolean => {
      const [to] = event.composedPath();
      if (!(to instanceof Element)) return false;
      const over = context.control().getBoundingClientRect();
      const under = to.getBoundingClientRect();
      return under.width > 0 && under.left >= over.left && under.right <= over.right && under.top >= over.top && under.bottom <= over.bottom;
    };
    const doc = element.ownerDocument;
    const hearFocus = (tree: Document | ShadowRoot): void => {
      tree.addEventListener('focusout', onLeave as EventListener, true);
      tree.addEventListener('focusin', onFocus as EventListener, true);
    };
    hearFocus(doc);
    /** The atom's own part, once it is in one: the document is not told of focus that moves inside a part. */
    let part: ShadowRoot | undefined;
    doc.addEventListener('pointerdown', onPointer, true);
    doc.addEventListener('keydown', onPageKey);
    element.addEventListener('keydown', onKey);
    element.addEventListener('cancel', onCancel, true);
    return {
      update(reads) {
        const root = rootOf(element);
        if (part === undefined && 'host' in root) hearFocus((part = root));
        const was = active;
        active = truth(reads['active']);
        if (active !== was) {
          const open = (OPEN.get(doc) ?? []).filter(one => one !== element);
          if (active) open.push(element);
          OPEN.set(doc, open);
        }
        join(text(reads['group']));
        // One panel of a group is open at a time. After the walk, since each is put away by the page.
        if (active && !was && mine !== undefined) queueMicrotask(() => active && others().forEach(one => one.giveWay()));
        outside = reads['outside'] !== false;
        picks(truth(reads['onpick']));
        stays = truth(reads['stays']);
        beside = text(reads['side']) === 'end';
        const button = partAt(element, reads['besides']);
        if (button !== besides) {
          besides?.removeEventListener('keydown', onKey);
          button?.addEventListener('keydown', onKey);
          besides = button;
        }
      },
      detach() {
        picks(false);
        join('');
        OPEN.set(doc, (OPEN.get(doc) ?? []).filter(one => one !== element));
        besides?.removeEventListener('keydown', onKey);
        for (const tree of [doc, part]) {
          tree?.removeEventListener('focusout', onLeave as EventListener, true);
          tree?.removeEventListener('focusin', onFocus as EventListener, true);
        }
        doc.removeEventListener('pointerdown', onPointer, true);
        doc.removeEventListener('keydown', onPageKey);
        element.removeEventListener('keydown', onKey);
        element.removeEventListener('cancel', onCancel, true);
      },
    };
  },
};
