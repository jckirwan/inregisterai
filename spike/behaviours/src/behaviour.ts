/**
 * SPIKE. A behaviour is its own kind of entry: a card (name, purpose, what it reads, what it emits, the ARIA it keeps true, the
 * keys it takes) and web code that attaches to one atom's element and draws nothing. It never makes an element, never holds a
 * word, and never sets a look. It changes attributes the card lists, listens, and emits events the composition answers.
 */

export interface BehaviourCard {
  readonly name: string;
  readonly kind: 'behaviour';
  readonly purpose: string;
  /** What the composition hands it, each bound or literal. */
  readonly reads: Readonly<Record<string, string>>;
  /** Events it raises on the atom, with what they carry. The composition answers them with `on`. */
  readonly emits: Readonly<Record<string, string>>;
  /** The ARIA it keeps true, and on what: `self` (the atom), `items` (the controls of its children), `panels`, `outside`. */
  readonly aria: readonly string[];
  /** The keys it takes. Two behaviours on one atom may not take the same key. */
  readonly keys: readonly string[];
  /** Roles of atom it may attach to (by what the atom draws), for the check. */
  readonly attachesTo: readonly string[];
  /** Another behaviour or event it needs beside it, for the check (see `check.ts`). */
  readonly needs?: readonly string[];
}

export interface BehaviourContext {
  /** The atom's element. */
  readonly element: HTMLElement;
  /** Raises an event on the atom. The composition's `on` for that atom hears it. */
  emit(name: string, detail?: Readonly<Record<string, unknown>>): void;
}

export interface Attached {
  /** Called once after attach, and again each time a value it reads changes. Only the values it reads are given. */
  update(reads: Readonly<Record<string, unknown>>): void;
  detach(): void;
}

export interface Behaviour {
  readonly card: BehaviourCard;
  attach(context: BehaviourContext): Attached;
}

const FOCUSABLE = 'button:not([disabled]), a[href], input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

/** The control an atom drew: the real button, link or field inside it, or the atom itself. Behaviours set ARIA here. */
export function controlOf(atom: Element): HTMLElement | undefined {
  if (atom.matches('button, a[href], input, select, textarea')) return atom as HTMLElement;
  return atom.querySelector<HTMLElement>('button, a[href], input, select, textarea') ?? (atom instanceof HTMLElement ? atom : undefined);
}

/** What a person can reach with the Tab key inside an element, in order, leaving out what is hidden or inert. */
export function tabbable(inside: Element): HTMLElement[] {
  return [...inside.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(one => one.tabIndex >= 0 && one.closest('[inert],[hidden]') === null && one.getClientRects().length > 0);
}

/** The atoms a behaviour on a row or a list works over: the element's children, in order. */
export function itemsOf(element: HTMLElement): HTMLElement[] {
  return [...element.children].filter((child): child is HTMLElement => child instanceof HTMLElement && child.dataset.irBehaviourSkip === undefined);
}
