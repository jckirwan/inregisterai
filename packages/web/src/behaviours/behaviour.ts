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
  /** The element a list gave this key, at any depth inside the atom, such as one in a `columns` inside a box. */
  keyed?(key: string): HTMLElement | undefined;
  /** The cells of the atom's control when it is a table, row by row, the header row first (#229). None for any other control. */
  cells(): readonly (readonly HTMLTableCellElement[])[];
  /**
   * Raises an event on the atom. The node's `on` hears it, as it hears the atom's own. Where the page tied it to an action, it
   * hands back the run, which says whether every action worked (0093).
   */
  raise(event: string, detail?: Readonly<Record<string, unknown>>): Promise<boolean> | undefined;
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
  /** Called before `detach` when the atom left the page while the page stays, so what was owed to a person is still done. */
  leaving?(): void;
  /** Called before any behaviour's `leaving`, by one that holds the rest of the page out of reach, so focus can go back there. */
  release?(): void;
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

const loaders = new Map<string, () => Promise<unknown>>();

/**
 * How to load a behaviour that is not registered yet (0225). A release's core holds none of the base's behaviours: a site's
 * `web/blocks.js` imports the ones its pages use, and one a page first names later, as from a live definition, is loaded here.
 */
export function behaviourLoaders(all: Readonly<Record<string, () => Promise<unknown>>>): void {
  for (const [name, load] of Object.entries(all)) loaders.set(name, load);
}

/** Loads a behaviour that is not registered yet, or `undefined` when nothing says how to. */
export function loadBehaviour(name: string): Promise<unknown> | undefined {
  return registered.has(name) ? undefined : loaders.get(name)?.();
}

const FOCUSABLE = 'button:not([disabled]), a[href], input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

/** What a person can reach with the Tab key inside an element, in order, leaving out what is hidden or inert. */
export function tabbable(inside: Element): HTMLElement[] {
  // A document with no layout, as on a server, has no boxes to tell a hidden control by, so only `hidden` and `inert` count there.
  const laidOut = typeof document !== 'undefined' && document.documentElement.getClientRects().length > 0;
  return [...inside.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(one => one.tabIndex >= 0 && one.closest('[inert],[hidden]') === null && (!laidOut || one.getClientRects().length > 0));
}

/** The first thing to press in what a node marked `focusfirst` drew (0201), when something inside holds such a node. */
export function markedFirst(inside: Element): HTMLElement | undefined {
  const marked = inside.querySelector('[data-ir-focus-first]');
  return marked === null ? undefined : tabbable(marked)[0];
}

/** Sets an attribute only when it says something new, so nothing that watches the element is told of a change that is none. */
export function setAttr(element: Element, name: string, value: string | undefined): void {
  if (value === undefined) {
    if (element.hasAttribute(name)) element.removeAttribute(name);
  } else if (element.getAttribute(name) !== value) element.setAttribute(name, value);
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

/** Words and rules placed among the choices of a list, such as a group's title or a divider: not choices. */
export const SAYS_ONLY = /^(p|h[1-6]|hr)$/;

/** The words of a choice. An option's are its `label`: its second line and its reason are not part of them. */
export const choiceWords = (item: Item): string =>
  ((item.element.localName === 'ir-option' ? item.element.getAttribute('label') : null) ?? item.control.getAttribute('aria-label') ?? item.control.textContent ?? '').trim();

/** Whether a choice is disabled, so it can be reached and read but not taken. */
export const isOff = (item: Item): boolean => item.control.getAttribute('aria-disabled') === 'true';

/** A read as a list of words. Anything else is none. */
export const listed = (value: unknown): string[] => (Array.isArray(value) ? value.map(text).filter(one => one !== '') : []);

/** A list with a word taken out when it holds it, and put at the end when it does not. */
export const flipped = (list: readonly string[], word: string): string[] => (list.includes(word) ? list.filter(one => one !== word) : [...list, word]);

/** How many choices a box shows at once, which Page Up and Page Down move by. Ten where nothing can be measured. */
export function pageOf(box: HTMLElement, item: HTMLElement | undefined): number {
  const each = item?.getBoundingClientRect?.().height ?? 0;
  return each > 0 && box.clientHeight > 0 ? Math.max(1, Math.floor(box.clientHeight / each) - 1) : 10;
}

/**
 * Scrolls a list that scrolls so that a choice is in its middle, or with `top` at its top. A list that does not scroll itself but stands in a scroll box,
 * such as a column of a time picker, scrolls that box. The page round it does not move.
 */
export function bringIn(list: HTMLElement, item: HTMLElement, top = false): void {
  const box = list.scrollHeight > list.clientHeight ? list : list.closest<HTMLElement>('ir-scroll-box');
  if (box === null || box.scrollHeight <= box.clientHeight) return;
  box.scrollTop += item.getBoundingClientRect().top - box.getBoundingClientRect().top - (top ? 0 : (box.clientHeight - item.getBoundingClientRect().height) / 2);
}

/**
 * The choices of a list: the atom's items, with a named group of options (`ir-option-group`) opened into the options inside
 * it, so a list in groups is filtered and moved through like one that is not.
 */
export function listedIn(context: BehaviourContext): readonly Item[] {
  const open = (item: Item): readonly Item[] => {
    if (item.element.localName === 'ir-option-group') return [...item.element.children].flatMap((one, index) => (one instanceof HTMLElement ? open({ element: one, control: context.controlOf(one), key: `${item.key}.${index + 1}` }) : []));
    // Words and rules among the choices are not a choice: they are not counted, filtered or moved to.
    return SAYS_ONLY.test(item.control.localName) ? [] : [item];
  };
  return context.items().flatMap(open);
}

/** The dividers among a list's items, those inside its groups too. */
export function rulesIn(context: BehaviourContext): readonly Item[] {
  const open = (item: Item): readonly Item[] => {
    if (item.element.localName === 'ir-option-group') return [...item.element.children].flatMap((one, index) => (one instanceof HTMLElement ? open({ element: one, control: context.controlOf(one), key: `${item.key}.${index + 1}` }) : []));
    return item.control.localName === 'hr' ? [item] : [];
  };
  return context.items().flatMap(open);
}

/** The groups among a list's items, the outer ones after the ones inside them. */
export function groupsOf(context: BehaviourContext): readonly HTMLElement[] {
  return context.items().flatMap(item => (item.element.localName === 'ir-option-group' ? [...item.element.querySelectorAll<HTMLElement>('ir-option-group')].reverse().concat(item.element) : []));
}

/**
 * Calls `changed` when something comes or goes inside a group of the atom's choices. A behaviour is told when the atom's own
 * items change, but not when a group's do. Returns the way to stop.
 */
export function watchGroups(element: HTMLElement, changed: () => void): () => void {
  if (typeof MutationObserver !== 'function') return () => {};
  const watch = new MutationObserver(records => {
    if (records.some(record => record.target !== element && (record.target as Element).closest?.('ir-option-group') != null)) changed();
  });
  watch.observe(element, { childList: true, subtree: true });
  return () => watch.disconnect();
}

/** Controls a person can move to by their tag, whatever role a behaviour gave them. */
const CONTROL_TAGS = new Set(['button', 'a', 'input', 'select', 'textarea', 'summary']);

/** Roles a behaviour gives to something a person moves to and uses, such as an option of a list. */
const CHOICE_ROLES = new Set(['button', 'link', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'option', 'tab', 'radio', 'checkbox', 'switch', 'treeitem', 'combobox']);

/** Whether a control is one a person moves to and uses, not words, a rule or a box that only holds others. */
export function isChoice(control: HTMLElement): boolean {
  return CONTROL_TAGS.has(control.localName) || CHOICE_ROLES.has(control.getAttribute('role') ?? '');
}

/** A stack of menu rows placed straight among a menu's items: a submenu open in line (0215). */
const isInlineMenu = (element: Element): boolean => element.localName === 'ir-stack' && element.getAttribute('look') === 'menu';

/** The controls of an inline submenu, in order. A hidden one has none unless `hidden` asks for them too. */
function inlineChoices(context: Pick<BehaviourContext, 'controlOf'>, stack: HTMLElement, key: string, hidden: boolean): Item[] {
  if (stack.hidden && !hidden) return [];
  return [...stack.children].flatMap((one, index): Item[] => {
    if (!(one instanceof HTMLElement) || !one.localName.startsWith('ir-')) return [];
    if (isInlineMenu(one)) return inlineChoices(context, one, `${key}.${index + 1}`, hidden);
    const control = context.controlOf(one);
    return control !== undefined && isChoice(control) ? [{ element: one, control, key: `${key}.${index + 1}` }] : [];
  });
}

/**
 * The items of an atom a person moves between, in page order. A named group among them, an `option-group`, is seen through: its
 * own blocks count, each keyed by the group's key and its place in it. Words, rules and boxes that only hold others are left out,
 * so the arrow keys pass over a group's title or a divider in a menu (#227).
 */
export function choicesOf(context: Pick<BehaviourContext, 'items' | 'controlOf'>, hidden = false): Item[] {
  return context.items().flatMap((item): Item[] => {
    if (isInlineMenu(item.element)) return inlineChoices(context, item.element, item.key, hidden);
    if (item.element.localName !== 'ir-option-group') {
      if (isChoice(item.control)) return [item];
      // A disclosure's choice is its header, whether it is drawn as a summary or as a button in a heading.
      if (item.element.localName === 'ir-disclosure') {
        const header = item.element.querySelector<HTMLElement>(':scope > * > summary, :scope > * > * > button');
        return header === null ? [] : [{ element: item.element, control: header, key: item.key }];
      }
      // A button or link with a tooltip stands in a row drawn to fit it: the one control in that row is the choice (0199).
      if (item.element.localName !== 'ir-row' || !item.element.hasAttribute('fit')) return [];
      const [one, more] = [...item.element.querySelectorAll<HTMLElement>('ir-button, ir-link')];
      const control = one === undefined || more !== undefined ? undefined : context.controlOf(one);
      return control !== undefined && isChoice(control) ? [{ element: item.element, control, key: item.key }] : [];
    }
    return [...item.element.children].flatMap((one, index): Item[] => {
      if (!(one instanceof HTMLElement) || !one.localName.startsWith('ir-')) return [];
      const control = context.controlOf(one);
      return isChoice(control) ? [{ element: one, control, key: `${item.key}.${index + 1}` }] : [];
    });
  });
}

/**
 * The product's named waits of a resting pointer, in milliseconds. Any other name is the brand's `--tip-wait`. What may be moved onto
 * never goes at once (WCAG 1.4.13), so no reader of how long it stays offers `none`.
 */
export const WAITS: Readonly<Record<string, number>> = { none: 0, short: 150, long: 800 };
