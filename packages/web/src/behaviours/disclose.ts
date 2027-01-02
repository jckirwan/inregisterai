import { madeIn } from '../blocks/root.ts';
import { screenWidth } from './screens.ts';
import { WAITS, partAt, setAttr, text, truth, type Behaviour } from './behaviour.ts';

/** How the part comes and, run backwards, goes (0201). Opacity, translate and scale only. */
const KINDS: Readonly<Record<string, Keyframe>> = {
  fade: { opacity: 0 },
  rise: { opacity: 0, translate: '0 0.5rem' },
  drop: { opacity: 0, translate: '0 -0.5rem' },
  slide: { opacity: 0, translate: '-1.5rem 0' },
  scale: { opacity: 0, scale: '0.95' },
  unfold: { opacity: 0, scale: '1 0', transformOrigin: 'top' },
  'unfold-across': { opacity: 0, scale: '0 1', transformOrigin: 'left' },
};
const PACES: Readonly<Record<string, readonly [string, number]>> = { quick: ['motion-quick', 1], steady: ['motion-steady', 1], slow: ['motion-steady', 2] };

/**
 * `disclose`: a button that shows and hides one part. On a link, a press follows the link and nothing else, and `hover` and
 * `onfocus` are always on, so the part opens as a preview that may hold things to press. A press raises `expand` with the open value it asks for; the page sets
 * `open`. It keeps `aria-expanded` and `aria-controls` on the button's control true, and `hidden` on the part. The part
 * fades in over the brand's `motion-steady`, and appears at once for a person who asked for less motion.
 *
 * How it starts (0057): with `startfolded`, it asks once, when first drawn, for that; with `wide`, it asks once to be open at
 * or above that screen step and folded under it. After that it follows `open`, which the person changes with the button. With
 * `escape`, Escape in the open part or on the button asks to fold it and puts focus back on the button.
 *
 * On a text field it makes the field a combobox that opens a dialog: a press in it or the Down arrow opens the part, Alt with
 * the Down arrow keeps focus in the field, and focus leaving both folds it (0234). A read-only field opens nothing, unless
 * `picker` says the part is how its value is chosen: then a press, the Down arrow, Enter and Space open it (0323).
 *
 * With `hover`, a mouse that rests on the button also opens it, and with `onfocus`, keyboard focus does; neither takes focus in.
 * A press still opens and closes it, so nothing is reached only by pointing. What opened it that way goes again when the mouse
 * has left the button and the part for the brand's `--tip-wait` and focus is not in them, or at Escape (WCAG 1.4.13). `from`
 * names a part, such as a field, that opens it too: a press in it, or Alt with the Down arrow, and with `fromfocus` its focus.
 */
export const behaviour: Behaviour = {
  name: 'disclose',
  attach(context) {
    const { element } = context;
    let open = false;
    let first = true;
    let escape = false;
    let panel: HTMLElement | null = null;
    let started = false;
    const doc = element.ownerDocument;
    /** Opened by a resting pointer or by focus, and not by a press. What it opens takes no focus and holds no page. */
    let rested = false;
    let pressedByPointer = false;
    /** The control when it is a typed field: it opens the part itself, as a combobox with a dialog does. */
    let typed: HTMLInputElement | null = null;
    /** The part is how the value is chosen, so a field that cannot be typed in opens it too (0323). */
    let picker = false;
    /** Whether a field opens nothing: one that is off, or read only and not a picker. */
    const shutTo = (field: Element): boolean => field.matches(picker ? ':disabled, [aria-disabled="true"]' : ':disabled, [aria-disabled="true"], [readonly]');
    let hover = false;
    let onfocus = false;
    let from: HTMLElement | null = null;
    let fromfocus = false;
    let hovered: HTMLElement | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    /** The named waits before it opens under a resting pointer, and before it goes once the pointer has left. */
    let opening = '';
    let going = '';
    const waits = (step: string): number => WAITS[step] ?? context.time('tip-wait', 300);
    const still = (): void => clearTimeout(timer);
    const onPageKey = (event: KeyboardEvent): void => {
      if (!open || event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      context.raise('expand', { open: false });
    };
    const rest = (on: boolean): void => {
      if (on === rested) return;
      rested = on;
      for (const one of [element, panel]) one?.toggleAttribute('data-ir-rested', on);
      doc[on ? 'addEventListener' : 'removeEventListener']('keydown', onPageKey as EventListener);
    };
    const softly = (): void => {
      rest(true);
      context.raise('expand', { open: true });
    };
    const holds = (): boolean => {
      const at = doc.activeElement;
      return at instanceof Element && (panel?.contains(at) === true || (element.contains(at) && at.matches(':focus-visible')));
    };
    const onEnter = (event: PointerEvent): void => {
      if (!hover || event.pointerType !== 'mouse') return;
      still();
      if (!open && !context.control().hasAttribute('data-ir-disabled')) timer = setTimeout(softly, waits(opening));
    };
    const onLeave = (event: PointerEvent): void => {
      if (event.pointerType !== 'mouse') return;
      still();
      if (open && rested) timer = setTimeout(() => void (holds() || context.raise('expand', { open: false })), waits(going));
    };
    const onDown = (): void => void (pressedByPointer = true);
    const onFocus = (event: FocusEvent): void => {
      const control = context.control();
      if (!onfocus || open || control.hasAttribute('data-ir-disabled') || !(event.target instanceof Element) || !event.target.matches(':focus-visible')) return;
      // Focus coming back out of the part does not open it again.
      if (event.relatedTarget instanceof Node && panel?.contains(event.relatedTarget) === true) return;
      softly();
    };
    const hear = (part: HTMLElement | null, on: boolean): void => {
      part?.[on ? 'addEventListener' : 'removeEventListener']('pointerenter', onEnter as EventListener);
      part?.[on ? 'addEventListener' : 'removeEventListener']('pointerleave', onLeave as EventListener);
    };
    const onFrom = (event: Event): void => {
      if (open || from === null) return;
      const field = context.controlOf(from);
      if (!(event.target instanceof Node && field.contains(event.target)) || shutTo(field)) return;
      if (event instanceof KeyboardEvent && !(event.altKey && event.key === 'ArrowDown')) return;
      // Focus coming back from the part or the button, as when it is closed, does not open it again.
      if (event.type === 'focusin') {
        const was = (event as FocusEvent).relatedTarget;
        if (!fromfocus || (was instanceof Node && (panel?.contains(was) === true || element.contains(was) || from.contains(was)))) return;
      }
      if (event instanceof KeyboardEvent) event.preventDefault();
      context.raise('expand', { open: true });
    };
    let leaving: Animation | undefined;
    const linked = (): boolean => context.control().localName === 'a';
    const ask = (next: boolean): void => {
      const field = typed!;
      if (next !== open && !shutTo(field)) context.raise('expand', { open: next });
    };
    // A press on the field opens and never closes: the next press is to place the caret.
    const onFieldPress = (event: Event): void => {
      if (event.target === typed) ask(true);
    };
    const inPart = (): void => panel?.querySelector<HTMLElement>('[tabindex="0"], button:not([tabindex="-1"]), input, select, textarea, a[href]')?.focus();
    const onFieldKey = (event: KeyboardEvent): void => {
      // A field with nothing to type opens on Enter and Space too, as a button does.
      const presses = picker && typed?.readOnly === true && (event.key === 'Enter' || event.key === ' ');
      if (event.target !== typed || (event.key !== 'ArrowDown' && !presses) || event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      // The Down arrow goes into the part; with Alt the field keeps focus as the part opens.
      if (open) inPart();
      else {
        ask(true);
        if (!event.altKey) setTimeout(inPart, 0);
      }
    };
    // Focus that leaves the field and its part folds it, so it never covers what a keyboard goes to next.
    const onFieldLeave = (event: FocusEvent): void => {
      const to = event.relatedTarget;
      if (!open || !(to instanceof Node) || element.contains(to) || panel?.contains(to) === true) return;
      context.raise('expand', { open: false });
    };
    let bound: HTMLElement | null = null;
    const bind = (on: boolean): void => {
      element[on ? 'addEventListener' : 'removeEventListener']('click', onFieldPress);
      element[on ? 'addEventListener' : 'removeEventListener']('keydown', onFieldKey as EventListener);
      for (const part of [element, bound]) part?.[on ? 'addEventListener' : 'removeEventListener']('focusout', onFieldLeave as EventListener);
    };
    const onPress = (event: Event): void => {
      // A press on a link follows it, and is not a press of this.
      if (event.target !== element || linked()) return;
      still();
      // A press with the pointer on a button whose part a resting pointer opened keeps it open, as a press opens it.
      const keep = rested && open && pressedByPointer;
      pressedByPointer = false;
      rest(false);
      if (keep) return;
      context.raise('expand', { open: !open });
    };
    const onKey = (event: KeyboardEvent): void => {
      if (!escape || !open || event.key !== 'Escape' || event.defaultPrevented) return;
      if (!madeIn(event, element) && !madeIn(event, panel)) return;
      event.preventDefault();
      context.raise('expand', { open: false });
      context.control().focus();
    };
    element.addEventListener('press', onPress);
    doc.addEventListener('keydown', onKey);
    /** How it starts, when the reads say: `startfolded` first, then the screen against `wide`. Nothing when neither is given. */
    const start = (reads: Readonly<Record<string, unknown>>): boolean | undefined => {
      if (typeof reads['startfolded'] === 'boolean') return !reads['startfolded'];
      const wide = screenWidth(text(reads['wide']));
      if (wide === undefined) return undefined;
      const view = doc.defaultView;
      // Where the screen cannot be measured, as on a server, it starts open, as on a wide screen.
      return typeof view?.matchMedia === 'function' ? view.matchMedia(`(min-width: ${wide})`).matches : true;
    };
    return {
      update(reads) {
        const was = open;
        open = truth(reads['open']);
        escape = truth(reads['escape']);
        const control = context.control();
        panel = partAt(element, reads['panel']);
        picker = truth(reads['picker']);
        const field = control instanceof HTMLInputElement ? control : null;
        if (field !== typed || panel !== bound) {
          if (typed !== null) bind(false);
          typed = field;
          bound = panel;
          if (typed !== null) bind(true);
        }
        opening = text(reads['wait']);
        // Going at once would leave no way to move onto the part.
        going = text(reads['linger']).replace('none', '');
        const soft = linked() || truth(reads['hover']);
        onfocus = linked() || truth(reads['onfocus']);
        const next = soft ? panel : null;
        if (soft !== hover || next !== hovered) {
          hear(hover ? element : null, false);
          hear(hovered, false);
          hover = soft;
          hovered = next;
          hear(hover ? element : null, true);
          hear(hovered, true);
          element[hover ? 'addEventListener' : 'removeEventListener']('pointerdown', onDown);
        }
        element[onfocus ? 'addEventListener' : 'removeEventListener']('focusin', onFocus as EventListener);
        fromfocus = truth(reads['fromfocus']);
        const also = partAt(element, reads['from']);
        if (also !== from) {
          from?.removeEventListener('click', onFrom);
          from?.removeEventListener('keydown', onFrom);
          from?.removeEventListener('focusin', onFrom);
          from = also;
          from?.addEventListener('focusin', onFrom);
          from?.addEventListener('click', onFrom);
          from?.addEventListener('keydown', onFrom);
        }
        if (!open && was) {
          still();
          rest(false);
        }
        if (field !== null) {
          setAttr(field, 'role', 'combobox');
          setAttr(field, 'aria-haspopup', 'dialog');
          // A part with no role of its own is the dialog the field says it opens, named as the field is.
          if (panel !== null && (panel.getAttribute('role') ?? 'group') === 'group') {
            panel.setAttribute('role', 'dialog');
            if (!panel.hasAttribute('aria-label') && !panel.hasAttribute('aria-labelledby')) panel.setAttribute('aria-label', field.labels?.[0]?.textContent?.trim() || '');
          }
        }
        // Closed with focus in the part, by Escape or a choice there: focus goes back to the field that opened it.
        if (field !== null && was && !open && panel?.contains(field.ownerDocument.activeElement) === true) field.focus();
        setAttr(control, 'aria-expanded', String(open));
        setAttr(control, 'aria-controls', panel?.id);
        if (!started) {
          started = true;
          const wanted = start(reads);
          // Asked once the page has finished drawing, so the answer walks a page that is all there.
          if (wanted !== undefined && wanted !== open) queueMicrotask(() => context.raise('expand', { open: wanted }));
        }
        if (panel === null) return;
        const changed = open !== was && !first;
        first = false;
        const kind = text(reads['motion']);
        const back = context.rightToLeft();
        // Slide comes from the start side, and a part unfolding across opens from it.
        const pose = back && kind === 'slide' ? { ...KINDS[kind], translate: '1.5rem 0' } : back && kind === 'unfold-across' ? { ...KINDS[kind], transformOrigin: 'right' } : KINDS[kind];
        const [setting, times] = PACES[text(reads['pace'])] ?? PACES['steady']!;
        if (open || changed) {
          leaving?.cancel();
          leaving = undefined;
          panel.inert = false;
        }
        // The edge a part opens from is said at both ends, or it would drift from it to the middle as it moves.
        const ends: Keyframe = pose?.['transformOrigin'] === undefined ? {} : { transformOrigin: pose['transformOrigin'] };
        // With a kind of its own it plays that backwards before it goes, out of reach while it does.
        if (changed && !open && pose !== undefined && typeof panel.animate === 'function') {
          const time = context.motion(setting) * times;
          if (time > 0) {
            const part = panel;
            part.inert = true;
            leaving = part.animate([ends, pose], { duration: time, easing: 'ease-in', fill: 'forwards' });
            leaving.onfinish = () => {
              part.hidden = true;
              part.inert = false;
              leaving?.cancel();
              leaving = undefined;
              context.raise('settled', { open: false });
            };
            return;
          }
        }
        if (leaving === undefined) panel.hidden = !open;
        // Nothing is read as the page is first drawn: a brand timing has the browser style the page (issue 445).
        if (!changed) return;
        const settled = (): void => void context.raise('settled', { open });
        // As it opens and as it closes, that is what is wanted: the browser takes in `hidden` before `anchor-position` lifts the
        // panel or lets it go, or its fade starts from a box in the wrong place, and a closed one is still drawn (#276).
        const duration = context.motion(setting) * times;
        if (!open || duration <= 0 || typeof panel.animate !== 'function') {
          settled();
          return;
        }
        // Only where it starts is said, so it ends where the page draws it.
        const run = panel.animate([pose ?? { opacity: 0 }, ends], { duration, easing: 'ease-out' });
        run?.finished?.then(settled, () => {});
      },
      detach() {
        still();
        rest(false);
        if (typed !== null) bind(false);
        typed = null;
        hear(element, false);
        hear(hovered, false);
        element.removeEventListener('pointerdown', onDown);
        element.removeEventListener('focusin', onFocus as EventListener);
        from?.removeEventListener('click', onFrom);
        from?.removeEventListener('keydown', onFrom);
        from?.removeEventListener('focusin', onFrom);
        element.removeEventListener('press', onPress);
        doc.removeEventListener('keydown', onKey);
      },
    };
  },
};
