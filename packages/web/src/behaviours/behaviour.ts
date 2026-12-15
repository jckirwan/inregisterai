/**
 * Behaviours (0053): small coded units that draw nothing and do one thing. A composition attaches them to an atom with a
 * `behaviours` list on the node. Each one is told the values its card says it reads, raises the events its card lists on
 * the atom, and writes only the ARIA its card names, onto the atom's named control (the card's `control`), the atom's items,
 * or the parts a read points at. Two on one atom run in the order written.
 *
 * A behaviour reads its motion and timing from the brand, as an atom reads its looks, and a person who asked for less
 * motion gets none from any of them. It never makes an element, holds a word or sets a look.
 *
 * A registration is the card plus this code, as for a coded block: the card names the file, the generator writes one
 * `registerBehaviour` call for each card into `generated/web/registered.ts`, and the product's own base is registered the
 * same way. There is no second way in.
 */

/** One item of an atom that works over the blocks in its slots: the block's element, its control, and its key in its list. */
export interface Item {
  readonly element: HTMLElement;
  readonly control: HTMLElement;
  /** The key its list gives it (0053), or its place from 1 where the list gives none. */
  readonly key: string;
}

/** What changed in an atom's items since the behaviour was last told. */
export interface ItemsChange {
  /** Items that went, with the place each had before, from 0. */
  readonly removed: readonly { readonly key: string; readonly index: number }[];
  /** The keys of items that came. */
  readonly added: readonly string[];
}

/** What a behaviour is handed when it attaches. */
export interface BehaviourContext {
  /** The atom's own element. */
  readonly element: HTMLElement;
  /** The control the atom's card names (0053): where the behaviour writes its ARIA. The atom's element for `self`. */
  control(): HTMLElement;
  /** The control another atom's card names, such as the input of a field a read points at. The element itself for `self`. */
  controlOf(element: HTMLElement): HTMLElement;
  /** The atom's items, in page order, for a behaviour whose card says `items`. */
  items(): readonly Item[];
  /** Raises an event on the atom. The node's `on` hears it, as it hears the atom's own. */
  raise(event: string, detail?: Readonly<Record<string, unknown>>): void;
  /** How long a brand motion setting lasts, in milliseconds, such as `motion-quick`. Nothing for a person who asked for less. */
  motion(setting: string): number;
  /** Whether the person asked for less motion. */
  lessMotion(): boolean;
  /**
   * How long a brand timing setting lasts, in milliseconds, such as `notice-time`, or `fallback` when the brand does not set it.
   * Unlike `motion`, a time to read or to wait is kept for a person who asked for less motion.
   */
  time(setting: string, fallback: number): number;
  /** Says something to a screen reader, politely. Only words the page already holds are said. */
  announce(text: string): void;
  /** Whether the atom sits in a language read right to left. */
  rightToLeft(): boolean;
}

/** One behaviour attached to one atom. */
export interface Attached {
  /** Called after the atom is on the page, and again each time a value it reads or its items change. */
  update(reads: Readonly<Record<string, unknown>>): void;
  /** Called before `update` when the atom's items changed, so the behaviour can keep its ARIA true. */
  itemsChanged?(change: ItemsChange): void;
  detach(): void;
}

export interface Behaviour {
  /** The name on its card. */
  readonly name: string;
  attach(context: BehaviourContext): Attached;
}

const registered = new Map<string, Behaviour>();

/** Adds one behaviour to the web target. A name is registered once; the same behaviour again changes nothing. */
export function registerBehaviour(behaviour: Behaviour): void {
  const { name } = behaviour;
  if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(name)) throw new Error(`A behaviour's name must be lower-case words joined by "-". Got ${JSON.stringify(name)}.`);
  const earlier = registered.get(name);
  if (earlier !== undefined && earlier !== behaviour) throw new Error(`The behaviour "${name}" is registered twice. Each name in the behaviour registry has one behaviour.`);
  registered.set(name, behaviour);
}

/** The behaviour registered under a name. */
export function behaviourNamed(name: string): Behaviour | undefined {
  return registered.get(name);
}

/** Every registered behaviour, by name. */
export function registeredBehaviours(): ReadonlyMap<string, Behaviour> {
  return registered;
}

const FOCUSABLE = 'button:not([disabled]), a[href], input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

/** What a person can reach with the Tab key inside an element, in order, leaving out what is hidden or inert. */
export function tabbable(inside: Element): HTMLElement[] {
  // A document with no layout, as on a server, has no boxes to tell a hidden control by, so only `hidden` and `inert` count there.
  const laidOut = typeof document !== 'undefined' && document.documentElement.getClientRects().length > 0;
  return [...inside.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(one => one.tabIndex >= 0 && one.closest('[inert],[hidden]') === null && (!laidOut || one.getClientRects().length > 0));
}

/** Sets an attribute only when it says something new, so nothing that watches the element is told of a change that is none. */
export function setAttr(element: Element, name: string, value: string | undefined): void {
  if (value === undefined) {
    if (element.hasAttribute(name)) element.removeAttribute(name);
  } else if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}

/**
 * The items a person can act on. A block that only says something, such as words (`p`), a heading or a line (`hr`), may sit
 * among the items of a list, such as a menu's group label or its separator: it is no stop for the keyboard, no menu item, and
 * keeps its own role.
 */
export function actionable(items: readonly Item[]): Item[] {
  return items.filter(item => !/^(p|hr|h[1-6])$/.test(item.control.localName));
}

/** A read as a boolean: only `true` is true. */
export const truth = (value: unknown): boolean => value === true;

/** A read as text: a string or a number, else empty. */
export const text = (value: unknown): string => (typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '');

/** The elements a `parts` read gives, else none. */
export const partsOf = (value: unknown): HTMLElement[] => (Array.isArray(value) ? value.filter((one): one is HTMLElement => one instanceof HTMLElement) : []);

/** The element a `handle` read points at, in the atom's document or shadow root. */
export function partAt(from: Element, id: unknown): HTMLElement | null {
  if (typeof id !== 'string' || id === '') return null;
  const tree = from.getRootNode() as Document | ShadowRoot | Element;
  // A page drawn apart from any document, as a server draws one, is a tree of its own: its parts are found inside it.
  const found = 'getElementById' in tree && typeof tree.getElementById === 'function' ? tree.getElementById(id) : 'querySelector' in tree ? tree.querySelector(`[id="${id.replace(/["\\]/g, '\\$&')}"]`) : null;
  return found instanceof HTMLElement ? found : null;
}
