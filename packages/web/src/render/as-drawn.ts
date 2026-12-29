/**
 * What a page a server drew holds that the drawer would not have put there. Saved HTML can be old, or changed on its way, so
 * once the runtime has taken a page over (issue 184), what it did not draw is taken off: a setting, a class or a handler on an
 * atom's own tag, and an element or words beside what the page put in a slot. The page is then as one drawn here would be.
 *
 * Nothing is drawn a second time to find out. While a page is taken over, the drawer says what it wrote on each atom, and the
 * lists below say what an atom writes on its own tag and on what it holds. So an atom that is as it should be costs one look at
 * the names on it, and nothing is written.
 *
 * What is left alone:
 * - The site's own content. It is in a place the page keeps for it (0106), and nothing is taken off a place or out of one.
 * - The inside of an atom, which the atom draws. Only a handler written in the HTML, such as `onclick`, is taken off there.
 * - What a company's own atom may write on its own tag, which no list here knows. It loses handlers, and settings no page gave it.
 * - A mark that starts with `data-ir-`, and a style that starts with `--ir-`. The runtime writes those, and they say nothing by themselves.
 */
import { OWN_ELEMENTS } from '../atoms.ts';
import { PAINTED } from '../blocks/early.ts';
import { PLACE, inPlace } from './places.ts';

/** What the drawer wrote on one element from outside it. */
interface Said {
  readonly names: Set<string>;
  readonly classes: Set<string>;
  readonly styles: Set<string>;
  /** Behaviours may write on it (0053): it has one, it is inside an atom whose behaviour works over what is in it, or it is a named part. */
  behaved: boolean;
}

/** An atom taken over, and whether the page gave it a setting or words of a name. */
interface TakenAtom {
  readonly element: HTMLElement;
  readonly given: (name: string) => boolean;
}

export interface Taken {
  readonly atoms: TakenAtom[];
  /** Each part's element (0051), with where it holds what it drew. */
  readonly parts: Map<HTMLElement, ParentNode>;
  /** Every element taken over, atoms and others. */
  readonly kept: Set<Node>;
  readonly said: Map<Node, Said>;
  /** How many atoms whose behaviour works over what is in them the drawing is inside now. */
  within: number;
}

/** The page being taken over now. Drawing is one turn's work, so there is only ever one. */
let taking: Taken | undefined;

/** Runs the drawing that takes a page over, and gives what it took with what it drew. */
export function whileTaking<T>(draw: () => T): { readonly drawn: T; readonly taken: Taken } {
  const taken: Taken = { atoms: [], parts: new Map(), kept: new Set(), said: new Map(), within: 0 };
  const before = taking;
  taking = taken;
  try {
    return { drawn: draw(), taken };
  } finally {
    taking = before;
  }
}

function saidOf(page: Taken, node: Node): Said {
  let said = page.said.get(node);
  if (said === undefined) page.said.set(node, (said = { names: new Set(), classes: new Set(), styles: new Set(), behaved: false }));
  return said;
}

/** Notes what the drawer wrote on an element from outside it. Free unless a page is being taken over. */
export function wrote(node: Node, what: 'names' | 'classes' | 'styles', ...names: readonly string[]): void {
  if (taking === undefined) return;
  const said = saidOf(taking, node)[what];
  for (const name of names) said.add(name);
}

/** Notes an element that behaviours may write on: a named part, or an atom that has one. */
export function wroteBehaved(node: Node): void {
  if (taking !== undefined) saidOf(taking, node).behaved = true;
}

/** Notes an element taken over that is not an atom: a place, or a part's element with where it holds what it drew. */
export function tookElement(element: HTMLElement, holder?: ParentNode): void {
  taking?.kept.add(element);
  if (holder !== undefined) taking?.parts.set(element, holder);
}

/** The product's behaviours that write on their own atom and on named parts alone. Any other, a company's own too, may write on what is inside its atom. */
const ALONE: ReadonlySet<string> = new Set(
  'anchor-position copy-text count-left dialog-role disclose dismiss drop-files edit-keys focus-restore fold-when-narrow full-screen gather-errors hold-page hold-place hold-together hold-unsaved hover-tip keep-apart keep-awake live-region live-value mark-busy open-at-last open-context resize-parts scroll-to-top share-link shortcut skip-offscreen swipe-dismiss time-left timed-dismiss trap-focus within-count'.split(' '),
);

/** Notes an atom taken over, with the behaviours on it, and draws what its slots hold. */
export function tookAtom<T>(element: HTMLElement, given: (name: string) => boolean, behaviours: readonly string[], inside: () => T): T {
  const page = taking;
  if (page === undefined) return inside();
  page.kept.add(element);
  page.atoms.push({ element, given });
  if (behaviours.length > 0 || page.within > 0) wroteBehaved(element);
  if (behaviours.every(name => ALONE.has(name))) return inside();
  page.within += 1;
  try {
    return inside();
  } finally {
    page.within -= 1;
  }
}

/**
 * What each of the product's atoms writes on its own tag besides its classes: attributes, and `style:` with the name of a style
 * property. `style:--*` is any brand setting, for an atom that hands other colours to what it holds. An atom that writes one of these
 * writes it at every draw, or takes it away, so a wrong value is put right by the atom. An atom not here writes none.
 */
const WRITES: Readonly<Record<string, readonly string[]>> = {
  'ir-bar': ['style:inset-block-end', 'style:margin-inline-start', 'style:margin-inline-end'],
  'ir-brand-section': ['data-brand'],
  'ir-card': ['role', 'aria-label', 'aria-labelledby'],
  'ir-columns': ['style:grid-template-columns'],
  'ir-disclosure': ['open'],
  'ir-list': ['role', 'aria-labelledby'],
  'ir-masonry': ['style:grid-template-columns', 'style:grid-auto-rows', 'style:row-gap'],
  'ir-option': ['hidden'],
  'ir-option-group': ['role', 'aria-label'],
  'ir-scroll-box': ['role', 'aria-label', 'tabindex'],
  'ir-spacer': ['aria-hidden'],
  'ir-stack': ['style:--*'],
  'ir-text-field': ['value', 'style:--*'],
  'ir-toggle-button': ['pressed'],
};

/** What an atom writes on the tags of what it holds. `class` is any of the product's classes. */
const WRITES_ON_HELD: Readonly<Record<string, readonly string[]>> = {
  'ir-layer': ['class'],
  'ir-list': ['role'],
  'ir-masonry': ['style:grid-column-start', 'style:grid-column-end', 'style:grid-row-start', 'style:grid-row-end'],
  'ir-term-list': ['role', 'style:order'],
};

/** Marks that only the drawer writes, each when the page asks for it. A left-over one would hide an element, or play a motion. */
const DRAWERS_MARKS: readonly string[] = ['data-ir-enter', 'data-ir-enter-wait', 'data-ir-leave', 'data-ir-leaving', 'data-ir-print', 'data-ir-container'];

/** What a behaviour may write on an atom's tag, besides `aria-` and `data-` names. */
const BEHAVED: readonly string[] = ['role', 'id', 'hidden', 'inert', 'tabindex', 'popover', 'pressed'];
/** The style properties one may have there on a server: how it answers a finger, and a part's share of a split. What is written as something opens is not. */
const BEHAVED_STYLES: readonly string[] = ['touch-action', 'overflow-x', 'overflow-y', 'cursor', 'flex-grow', 'flex-shrink', 'flex-basis'].map(name => `style:${name}`);

/** What the drawer writes on a part's own element (0051), which is no atom. */
const PART: readonly string[] = ['data-color-scheme', 'style:display'];

/** What an atom puts of its own beside what a slot holds, whatever the atom. */
const OWN_PARTS = '[data-ir-wrap],[data-ir-reason],[data-ir-separator]';

/**
 * Where each atom keeps what the page put in its slots, and what of its own stands there too. The atoms that hold it straight in
 * themselves, with nothing of their own, are in `OPEN`.
 */
const OPEN: ReadonlySet<string> = new Set('bar brand-section card columns container layer list masonry option-group ratio-box row scroll-box stack term-list'.split(' ').map(name => `ir-${name}`));
const WRAP = ':scope > [data-ir-wrap]';
const HOLDERS: Readonly<Record<string, readonly { readonly at?: string; readonly own?: string }[]>> = {
  'ir-disclosure': [{ own: 'details' }, { at: ':scope > details > div' }],
  'ir-field-group': [{}, { at: WRAP, own: 'legend' }],
  'ir-figure': [{}, { at: WRAP, own: 'figcaption' }],
  'ir-form': [{}, { at: WRAP }],
  'ir-option': [{ own: 'span' }],
  'ir-overlay': [{}, { at: ':scope > dialog', own: '[data-ir-part]' }, { at: ':scope > dialog > [data-ir-part]' }],
  'ir-region': [{}, { at: WRAP }],
  'ir-select': [{ own: 'select,label,[data-ir-icon]' }],
  'ir-spacer': [{}],
  'ir-suggestions': [{ own: 'datalist' }],
  'ir-table': [{ own: 'div' }, { at: ':scope > div > table > * > tr > *' }],
};

const isElement = (node: Node): node is HTMLElement => node.nodeType === 1;

/** Takes out of `holder` each element, and each run of words, that is not the drawer's and not the atom's own. */
function clear(page: Taken, holder: ParentNode, own?: string): void {
  for (let node = holder.firstChild; node !== null; ) {
    const at: ChildNode = node;
    node = node.nextSibling;
    if (page.kept.has(at)) continue;
    if (!isElement(at)) {
      // Comments, and the room a formatter left between two tags, show nothing.
      if (at.nodeType === 3 && (at.textContent ?? '').trim() !== '') at.remove();
      continue;
    }
    if (at.matches(OWN_PARTS) || (own !== undefined && at.matches(own))) continue;
    // Something wrapped round what the drawer made goes, and what it was put round stays.
    for (const one of at.querySelectorAll('*')) if (page.kept.has(one) && !page.kept.has(one.parentElement as Node) && closestKept(page, one, at) === undefined) at.before(one);
    at.remove();
  }
}

/** The nearest element taken over that `element` is in, no further out than `top`. */
function closestKept(page: Taken, element: Element, top: Element): Element | undefined {
  for (let at = element.parentElement; at !== null && at !== top; at = at.parentElement) if (page.kept.has(at)) return at;
  return undefined;
}

/** Whether an atom's list has a style property. */
const styles = (list: readonly string[] | undefined, property: string): boolean => list !== undefined && (list.includes(`style:${property}`) || (property.startsWith('--') && list.includes('style:--*')));

/** Takes off one element's own tag each attribute, class and style that neither the atom nor the drawer wrote. */
function clearTag(page: Taken, { element, given }: TakenAtom, own = WRITES[element.localName]): void {
  const said = page.said.get(element);
  const ours = own !== undefined || OWN_ELEMENTS.has(element.localName);
  const holder = element.parentElement;
  const held = holder === null ? undefined : WRITES_ON_HELD[holder.localName];
  for (const attribute of element.getAttributeNames()) {
    if (given(attribute)) continue;
    if (attribute.startsWith('data-ir-')) {
      if (DRAWERS_MARKS.includes(attribute) && said?.names.has(attribute) !== true && (attribute !== 'data-ir-enter-wait' || !element.hasAttribute('data-ir-enter'))) element.removeAttribute(attribute);
      continue;
    }
    if (attribute === 'class') {
      if (ours) clearClasses(element, said, held?.includes('class') === true);
      continue;
    }
    if (said?.names.has(attribute) === true || own?.includes(attribute) === true || held?.includes(attribute) === true) continue;
    if (said?.behaved === true && (BEHAVED.includes(attribute) || attribute.startsWith('aria-') || attribute.startsWith('data-'))) continue;
    if (attribute === 'style') {
      if (ours) clearStyles(element, said, own, held);
      continue;
    }
    // What a company's own atom wrote on its tag is not known, so only what is surely not its own goes.
    if (ours || attribute.startsWith('on') || watched(element, attribute)) element.removeAttribute(attribute);
  }
}

/** Whether an attribute is one of the atom's settings or words. */
const watched = (element: Element, name: string): boolean => (element.constructor as { observedAttributes?: readonly string[] }).observedAttributes?.includes(name) === true;

function clearClasses(element: Element, said: Said | undefined, placed: boolean): void {
  const painted = (element as { [PAINTED]?: () => readonly string[] })[PAINTED]?.() ?? [];
  const kept: string[] = [];
  let at = 0;
  for (const name of element.classList) {
    // A server wrote them in the order they are painted, so nearly every one is found at once.
    if (painted[at] === name) at += 1;
    else if (!painted.includes(name) && said?.classes.has(name) !== true && !(placed && name.startsWith('ir:'))) continue;
    kept.push(name);
  }
  if (kept.length === element.classList.length) return;
  // Written at once: taken off one by one, a very long list of classes would hold the page up.
  if (kept.length === 0) element.removeAttribute('class');
  else element.setAttribute('class', kept.join(' '));
}

function clearStyles(element: HTMLElement, said: Said | undefined, own: readonly string[] | undefined, held: readonly string[] | undefined): void {
  const style = element.style;
  const extra: string[] = [];
  for (let index = 0; index < style.length; index += 1) {
    const property = style.item(index);
    if (property.startsWith('--ir-') || said?.styles.has(property) === true || styles(own, property) || styles(held, property) || (said?.behaved === true && styles(BEHAVED_STYLES, property))) continue;
    extra.push(property);
  }
  if (extra.length === style.length) element.removeAttribute('style');
  else for (const property of extra) style.removeProperty(property);
}

/** Every handler written in the HTML of the page, inside its atoms too. The runtime never writes one: it listens. */
function clearHandlers(root: ParentNode & Node): void {
  // A shadow root cannot be asked, only what it holds.
  if (root.nodeType !== 1) {
    for (const child of root.children) clearHandlers(child);
    return;
  }
  const document = root.ownerDocument;
  // The browser looks through a whole page's attributes by itself, far faster than a script can ask each element for its own.
  if (document === null || typeof document.evaluate !== 'function') return;
  const found = document.evaluate('.//@*[starts-with(name(), "on")]', root, null, 6, null);
  for (let index = 0; index < found.snapshotLength; index += 1) {
    const { name, ownerElement } = found.snapshotItem(index) as Attr;
    // An atom's own tag has been looked at, and may have a setting that starts so.
    if (ownerElement !== null && !ownerElement.localName.includes('-') && !inPlace(ownerElement, root) && !ownerElement.hasAttribute(PLACE)) ownerElement.removeAttribute(name);
  }
}

/** Leaves a page just taken over as the drawer would have made it. `target` is the page's own element. */
export function asDrawn(target: HTMLElement, page: Taken): void {
  for (const atom of page.atoms) {
    clearTag(page, atom);
    const { element } = atom;
    if (OPEN.has(element.localName)) clear(page, element);
    else for (const { at, own } of HOLDERS[element.localName] ?? []) for (const holder of at === undefined ? [element] : element.querySelectorAll(at)) clear(page, holder, own);
  }
  for (const [part, holder] of page.parts) {
    clearTag(page, { element: part, given: () => false }, PART);
    if (part.style.display !== 'contents') part.style.display = 'contents';
    if (holder !== part) {
      clearHandlers(holder);
      for (const block of holder.querySelectorAll('[data-ir-server]')) block.removeAttribute('data-ir-server');
    }
    clear(page, holder, 'link[rel="stylesheet"],style[data-ir-installed]');
  }
  clearHandlers(target);
  // The server's own stylesheet goes too, whatever it says: its rules are for the marks that `drawPage` has just taken off.
  clear(page, target, '[data-ir-announce]');
}
