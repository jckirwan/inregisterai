import { partAt, setAttr, tabbable, text, truth, type Behaviour } from './behaviour.ts';

/** How long the tip waits before it shows under a resting pointer, when the brand does not say (`--tip-wait`). */
const WAIT = 300;

/** The product's named waits, in milliseconds. `normal` is the brand's `--tip-wait`. A note that may be moved onto never goes at once (WCAG 1.4.13). */
const WAITS: Readonly<Record<string, number>> = { none: 0, short: 150, long: 800 };

/** How long after a note goes that the next `warm` one still shows at once. */
const WARM = 300;

/** The notes now shown in each document, and when the last one went. */
const SHOWN = new WeakMap<Document, { readonly open: Set<Element>; went: number }>();
const shownIn = (doc: Document): { readonly open: Set<Element>; went: number } => {
  let known = SHOWN.get(doc);
  if (known === undefined) SHOWN.set(doc, (known = { open: new Set(), went: 0 }));
  return known;
};

/**
 * The first control a person can reach in the trigger, else its first control, else the trigger. With one control it is that one
 * whether or not it can be reached, so the browser is not asked to style and lay out the page to say so (issue 445).
 */
function controlOf(trigger: HTMLElement): HTMLElement {
  const controls = trigger.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea');
  const [only] = controls;
  if (only !== undefined && controls.length === 1 && trigger.querySelector('summary, [tabindex]:not(button, a[href], input, select, textarea)') === null) return only;
  return tabbable(trigger)[0] ?? only ?? trigger;
}

/**
 * `hover-tip`: the atom is a short note about the part `trigger` points at, shown while that part is pointed at or has focus. It
 * raises `show` with the open value it asks for (not `toggle`, which the browser fires itself on a top-layer popover); the composition sets `open`, and the behaviour keeps `hidden` on the atom true
 * to it. It keeps `role="tooltip"` on the atom's control and ties the note to the trigger's first control with
 * `aria-describedby`, so a screen reader reads the note after the control's own name.
 *
 * Focus shows it at once. A resting pointer shows it after the brand's `--tip-wait`, so a pointer passing over does not flash it.
 * Leaving waits the same time before it goes, and the pointer may move onto the note meanwhile and keep it (WCAG 1.4.13,
 * hoverable). `wait` and `linger` give one note its own time to show and to go, and a `warm` note shows at once while
 * another is shown or has just gone. Escape puts it away without moving focus or the pointer (dismissable). Blur puts it away at once.
 */
export const behaviour: Behaviour = {
  name: 'hover-tip',
  attach(context) {
    const { element } = context;
    const doc = element.ownerDocument;
    let open = false;
    /** Whether it was shown the last time. Undefined before the first. */
    let was: boolean | undefined;
    let trigger: HTMLElement | null = null;
    let described: HTMLElement | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let opening = '';
    let going = '';
    let warm = false;
    const wait = (step: string): number => WAITS[step] ?? context.time('tip-wait', WAIT);
    const warmed = (): boolean => {
      const notes = shownIn(doc);
      return warm && ([...notes.open].some(one => one !== element && one.isConnected) || Date.now() - notes.went < WARM);
    };
    const cancel = (): void => {
      clearTimeout(timer);
      timer = undefined;
    };
    const ask = (wanted: boolean): void => {
      cancel();
      if (wanted !== open) context.raise('show', { open: wanted });
    };
    const later = (wanted: boolean): void => {
      cancel();
      const after = !wanted ? wait(going === 'none' ? '' : going) : warmed() ? 0 : wait(opening);
      timer = setTimeout(() => ask(wanted), after);
    };
    /** With focusonly, a pointer passing or resting neither shows the note nor puts it away. */
    let focusonly = false;
    const onEnter = (): void => (open ? cancel() : focusonly ? undefined : later(true));
    const onLeave = (): void => (focusonly ? undefined : open ? later(false) : cancel());
    const onFocus = (): void => ask(true);
    const onBlur = (): void => ask(false);
    const onKey = (event: KeyboardEvent): void => {
      if (open && event.key === 'Escape') ask(false);
    };
    const listen = (part: HTMLElement | null, on: boolean): void => {
      if (part === null) return;
      const change = on ? part.addEventListener.bind(part) : part.removeEventListener.bind(part);
      change('pointerenter', onEnter as EventListener);
      change('pointerleave', onLeave as EventListener);
      change('focusin', onFocus as EventListener);
      change('focusout', onBlur as EventListener);
    };
    element.addEventListener('pointerenter', onEnter);
    element.addEventListener('pointerleave', onLeave);
    doc.addEventListener('keydown', onKey, true);
    /** Ties the note to the first control in the trigger, or the trigger itself, once it is drawn. */
    const tie = (): void => {
      if (trigger === null) return;
      const id = context.control().id || element.id;
      const to = controlOf(trigger);
      if (described !== null && described !== to) setAttr(described, 'aria-describedby', (described.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(one => one !== '' && one !== id).join(' ') || undefined);
      const ids = (to.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(one => one !== '');
      if (id !== '' && !ids.includes(id)) to.setAttribute('aria-describedby', [...ids, id].join(' '));
      described = to;
    };
    return {
      update(reads) {
        open = truth(reads['open']);
        focusonly = truth(reads['focusonly']);
        const part = partAt(element, reads['trigger']);
        if (part !== trigger) {
          listen(trigger, false);
          listen(part, true);
          trigger = part;
        }
        setAttr(context.control(), 'role', 'tooltip');
        element.hidden = !open;
        opening = text(reads['wait']);
        going = text(reads['linger']);
        warm = truth(reads['warm']);
        const notes = shownIn(doc);
        if (open) notes.open.add(element);
        else if (notes.open.delete(element)) notes.went = Date.now();
        // As it opens and as it closes, the browser takes in `hidden` before `anchor-position` lifts the note or lets it go, or its
        // fade starts from a box in the wrong place (#276). Not as the page is first drawn, when it would lay out the page (issue 445).
        if (was !== undefined && was !== open) element.getClientRects?.();
        was = open;
        tie();
        // What the trigger holds draws after this atom, so it is tied again a moment later.
        queueMicrotask(tie);
      },
      detach() {
        cancel();
        shownIn(doc).open.delete(element);
        listen(trigger, false);
        element.removeEventListener('pointerenter', onEnter);
        element.removeEventListener('pointerleave', onLeave);
        doc.removeEventListener('keydown', onKey, true);
      },
    };
  },
};
