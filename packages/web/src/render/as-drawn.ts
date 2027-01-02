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
 * - The inside of an atom, which the atom draws. What it holds twice is taken out, and so is what an element it keeps says that the
 *   atom never writes there (`INSIDE`), such as a name on a button that has words. A handler written in the HTML is taken off everywhere.
 * - What a company's own atom may write on its own tag, which no list here knows. It loses handlers, and settings no page gave it.
 * - A mark that starts with `data-ir-`, and a style that starts with `--ir-`. The runtime writes those, and they say nothing by themselves.
 */
import { OWN_ELEMENTS } from '../atoms.ts';
import { PAINTED } from '../blocks/early.ts';
import { withNextPass } from '../blocks/whole-page.ts';
import { type Changes, followChanges } from './looked.ts';
import { PLACE, inPlace } from './places.ts';

/** What the drawer wrote on one element from outside it. */
interface Said {
  /** Attributes by name, `class:` with a class, and `style:` with a style property. */
  readonly wrote: string[];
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
  /** The places for the site's own content (0106) that the page has. */
  readonly places: HTMLElement[];
  /** Whether an element is one the drawer takes over, by its number in the page. */
  readonly made: (element: Element) => boolean;
  /** Every element taken over, atoms and others. */
  readonly kept: Set<Node>;
  readonly said: Map<Node, Said>;
  /** How many atoms whose behaviour works over what is in them the drawing is inside now. */
  within: number;
  /** What was read of the page while it woke, as far as nothing has changed since. */
  readonly look?: Look | undefined;
}

/** The page being taken over now. Drawing is one turn's work, so there is only ever one. */
let taking: Taken | undefined;

/** Runs the drawing that takes a page over, and gives what it took with what it drew. */
export function whileTaking<T>(draw: () => T, look?: Look, made: Taken['made'] = () => false): { readonly drawn: T; readonly taken: Taken } {
  const taken: Taken = { atoms: [], parts: new Map(), places: [], made, kept: new Set(), said: new Map(), within: 0, look };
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
  if (said === undefined) page.said.set(node, (said = { wrote: [], behaved: false }));
  return said;
}

/** Notes what the drawer wrote on an element from outside it. Free unless a page is being taken over. */
export function wrote(node: Node, ...names: readonly string[]): void {
  if (taking !== undefined) saidOf(taking, node).wrote.push(...names);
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

/** Notes a place for the site's own content: nothing is taken off it or out of it. */
export function tookPlace(element: HTMLElement): void {
  taking?.kept.add(element);
  taking?.places.push(element);
}

/** The product's behaviours that write on their own atom and on named parts alone. Any other, a company's own too, may write on what is inside its atom. */
const ALONE: ReadonlySet<string> = new Set(
  'anchor-position check-on-leave copy-text count-left dialog-role disclose dismiss double-press drop-files edit-keys field-helper focus-restore fold-when-narrow full-screen gather-errors hold-page hold-place hold-together hold-unsaved hover-tip keep-apart keep-awake live-region live-value mark-busy open-at-last open-context resize-parts scroll-to-top send-on-enter share-link shortcut skip-offscreen swipe-dismiss time-left timed-dismiss trap-focus within-count'.split(' '),
);

/** Notes an atom taken over, with the behaviours on it, and draws what its slots hold. */
export function tookAtom<T>(element: HTMLElement, given: (name: string) => boolean, behaviours: readonly { readonly use: string }[] | undefined, inside: () => T): T {
  const page = taking;
  if (page === undefined) return inside();
  page.kept.add(element);
  page.atoms.push({ element, given });
  const has = behaviours !== undefined && behaviours.length > 0;
  if (has || page.within > 0) wroteBehaved(element);
  // Before its handle and its behaviours are put on it, so what they write on its control is written after.
  if (page.look?.inside.has(element) !== true) clearInside(page, element, has);
  if (!has || behaviours.every(one => ALONE.has(one.use))) return inside();
  page.within += 1;
  try {
    return inside();
  } finally {
    page.within -= 1;
  }
}

/**
 * What each of the product's atoms writes on its own tag besides its classes: attributes, and `style:` with the name of a style
 * property. An atom that writes one of these writes it at every draw, or takes it away, so a wrong value is put right by the atom.
 * An atom not here writes none.
 */
export const WRITES: Readonly<Record<string, readonly string[]>> = {
  'ir-bar': ['style:margin-inline-start', 'style:margin-inline-end', 'style:inset-block-start', 'style:inset-block-end', 'style:inset-inline-start', 'style:inset-inline-end'],
  'ir-container': ['style:inline-size'],
  'ir-image': ['style:inline-size', 'style:max-inline-size', 'style:container-type', 'style:contain-intrinsic-width'],
  'ir-embed': ['style:inline-size', 'style:max-inline-size'],
  'ir-placeholder': ['style:inline-size', 'style:max-inline-size'],
  'ir-stack': ['style:top', 'style:bottom', 'style:inset-inline-start', 'style:inset-inline-end', 'style:margin-inline-start', 'style:margin-inline-end', 'style:translate', 'style:inline-size', 'style:max-inline-size', 'style:block-size', 'style:min-block-size', 'tabindex'],
  'ir-row': ['style:inline-size', 'style:max-inline-size', 'style:block-size', 'style:min-block-size'],
  'ir-brand-section': ['data-brand'],
  'ir-card': ['role', 'aria-label', 'aria-labelledby', 'style:inline-size', 'style:min-inline-size', 'style:min-block-size', 'style:max-inline-size'],
  'ir-button': ['style:inline-size', 'style:max-inline-size'],
  'ir-select': ['style:inline-size', 'style:max-inline-size'],
  'ir-colour-area': ['style:inline-size', 'style:max-inline-size'],
  'ir-columns': ['style:grid-template-columns'],
  'ir-disclosure': ['open'],
  'ir-list': ['role', 'aria-labelledby', 'style:counter-reset'],
  'ir-meter': ['style:inline-size'],
  'ir-progress': ['style:inline-size'],
  'ir-masonry': ['style:grid-template-columns', 'style:grid-auto-rows', 'style:row-gap'],
  'ir-option': ['hidden'],
  'ir-option-group': ['role', 'aria-label', 'hidden'],
  'ir-qr-code': ['style:inline-size', 'style:max-inline-size'],
  'ir-scroll-box': ['role', 'aria-label', 'tabindex', 'style:inline-size', 'style:max-inline-size', 'style:block-size', 'style:mask-image'],
  'ir-spacer': ['aria-hidden'],
  'ir-text-field': ['value'],
  'ir-toggle-button': ['pressed'],
};

/**
 * For each atom that keeps the elements a server drew inside it: where one is, and what the atom writes on it at every draw, or takes off
 * again. Anything else there but its class, its style and a `data-` mark is not the atom's. A name with settings after it is the atom's
 * only while it has one of them. The other atoms make their insides again as they wake, or write all that may be there.
 */
const INSIDE: Readonly<Record<string, readonly { readonly at?: string; readonly names: Readonly<Record<string, readonly string[] | true>> }[]>> = {
  'ir-badge': [{ names: {} }],
  'ir-button': [{ names: { type: true, id: ['field'], 'aria-label': true, 'aria-labelledby': ['field'], 'aria-describedby': ['field'], value: ['value'], name: ['submits'], 'aria-invalid': ['field'], 'aria-disabled': ['disabled', 'waiting'], 'aria-busy': ['waiting'], 'aria-controls': ['controls'] } }],
  'ir-disclosure': [{ names: { name: true, open: true } }],
  'ir-field-group': [{ names: { id: ['field'], 'aria-describedby': ['field'] } }],
  'ir-figure': [{ names: {} }],
  'ir-form': [{ names: { id: ['name'], 'aria-label': ['label'] } }],
  'ir-icon': [{ names: { role: true, 'aria-label': true } }],
  'ir-link': [{ names: { role: ['disabled'], tabindex: ['disabled'], href: true, target: true, rel: true, 'aria-current': true, 'aria-label': ['spokenlabel', 'description'] } }],
  'ir-overlay': [
    { names: { open: true, tabindex: true, 'aria-label': true, 'aria-labelledby': ['labelledby'], 'aria-describedby': ['describedby'], role: true } },
    { at: ':scope > dialog > [data-ir-part="top"]', names: { hidden: true } },
    { at: ':scope > dialog > [data-ir-part="body"]', names: { role: true, tabindex: true, 'aria-label': true, 'aria-labelledby': true } },
    { at: ':scope > dialog > [data-ir-part="footer"]', names: {} },
    { at: ':scope > dialog > [data-ir-part="corner"]', names: {} },
  ],
  'ir-tag': [{ names: {} }],
  'ir-text': [{ names: { 'aria-hidden': true } }],
  'ir-toggle-button': [{ names: { type: true, 'aria-pressed': true, 'aria-disabled': ['disabled'], 'aria-label': ['spokenlabel', 'description'] } }],
};

/** Takes off the elements an atom keeps what it does not write there. One look at the names of one element, for nearly every atom. */
function clearInside(page: Taken, atom: HTMLElement, behaves: boolean): void {
  // A behaviour that makes a table a grid says it on every cell itself. With none, no cell has a part to play.
  if (atom.localName === 'ir-table' && !behaves) {
    // Its box need not be the first thing in it: tools for its head stand before it.
    const box = atom.querySelector(':scope > div > table')?.parentElement;
    for (const one of box?.querySelectorAll(':scope > table[role],:scope > table > * > tr > [role],:scope > table > * > tr > [tabindex],:scope > table > tbody > tr > [aria-sort]') ?? []) for (const name of ['role', 'tabindex', ...(one.closest('thead') === null ? ['aria-sort'] : [])]) one.removeAttribute(name);
  }
  // The size a person's choice gave a window is written again by what sizes it, after this.
  const sized = atom.localName === 'ir-overlay' ? (atom.firstElementChild as HTMLElement | null)?.style : undefined;
  if (sized !== undefined && sized.length > 0) for (const name of ['height', 'max-height', 'width', 'max-width']) sized.removeProperty(name);
  for (const { at, names } of INSIDE[atom.localName] ?? []) {
    const element = at === undefined ? atom.firstElementChild : atom.querySelector(at);
    if (element === null) continue;
    for (const name of element.getAttributeNames()) {
      if (name === 'class' || name === 'style') continue;
      const settings = names[name];
      if (settings === true || name.startsWith('data-') || settings?.some(one => atom.hasAttribute(one)) === true) continue;
      // What the page put there has a number, and is not the atom's.
      if (element.localName.includes('-') || page.made(element)) break;
      // A tab pressed before the runtime came says so here, and the set of tabs reads it, then writes it anew (0145).
      if (name === 'aria-selected' && atom.closest('[data-ir-early-tab]') !== null) continue;
      // Words only heard are no paragraph, which the atom says here (0321), whatever role the page's HTML had.
      if (name === 'role' && atom.localName === 'ir-text' && atom.hasAttribute('unseen') && atom.getAttribute('unseen') !== 'false') {
        if (element.getAttribute(name) !== 'none') element.setAttribute(name, 'none');
        continue;
      }
      // Its second line and why it is off are tied to it by the atom, each with an id of its own.
      const ties = name === 'aria-describedby' ? [atom.hasAttribute('description') ? element.querySelector('[data-ir-description]')?.id : undefined, atom.querySelector(':scope > [data-ir-reason]')?.id].filter(Boolean).join(' ') : '';
      if (ties === '') element.removeAttribute(name);
      else if (element.getAttribute(name) !== ties) element.setAttribute(name, ties);
    }
  }
}

/** What an atom writes on the tags of what it holds. `class` is any of the product's classes. */
const WRITES_ON_HELD: Readonly<Record<string, readonly string[]>> = {
  'ir-columns': ['role'],
  'ir-layer': ['class'],
  'ir-list': ['role', 'style:counter-increment'],
  'ir-meter': ['style:inline-size'],
  'ir-progress': ['style:inline-size'],
  'ir-masonry': ['role', 'style:grid-column-start', 'style:grid-column-end', 'style:grid-row-start', 'style:grid-row-end'],
  // A row the site draws is a picture of the option's words.
  'ir-option': ['class', 'inert', 'aria-hidden'],
  'ir-schedule': ['style:display'],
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
const OWN_PARTS = '[data-ir-wrap],[data-ir-separator]';

/**
 * Where each atom keeps what the page put in its slots, and what of its own stands there too. The atoms that hold it straight in
 * themselves, with nothing of their own, are in `OPEN`.
 */
const OPEN: ReadonlySet<string> = new Set('bar brand-section card columns container layer list masonry option-group ratio-box row scroll-box stack term-list'.split(' ').map(name => `ir-${name}`));
const WRAP = ':scope > [data-ir-wrap]';
const HOLDERS: Readonly<Record<string, readonly { readonly at?: string; readonly own?: string }[]>> = {
  'ir-disclosure': [{ own: 'details,div' }, { at: ':scope > details', own: 'summary,div' }, { at: ':scope > details > div' }, { at: ':scope > div', own: 'h2,h3,h4,div,span[hidden][id^="ir-disclosure-why-"]' }, { at: ':scope > div > div' }],
  'ir-field-group': [{}, { at: WRAP, own: 'legend' }],
  'ir-figure': [{}, { at: WRAP, own: 'figcaption' }],
  'ir-form': [{}, { at: WRAP }],
  'ir-option': [{ own: 'span' }],
  'ir-overlay': [{}, { at: ':scope > dialog', own: '[data-ir-part]' }, { at: ':scope > dialog > [data-ir-part]' }],
  'ir-region': [{}, { at: WRAP }],
  'ir-select': [{ own: 'select,label,[data-ir-icon],[data-ir-mid],[data-ir-field-box],span[data-ir-description]' }],
  'ir-spacer': [{}],
  'ir-suggestions': [{ own: 'datalist' }],
  'ir-table': [{ own: 'div' }, { at: ':scope > div', own: 'table' }, { at: ':scope > div > table > * > tr > *' }],
};

const steps = new Map<string, readonly string[]>();

/**
 * What `element.querySelectorAll(path)` finds, for a path of children alone, such as `:scope > details > div`. The browser looks through
 * all that is inside an element to answer that, and a form or a region can hold most of a page.
 */
function childrenAt(element: Element, path: string): Element[] {
  let names = steps.get(path);
  if (names === undefined) steps.set(path, (names = path.split(' > ').slice(1)));
  return names.reduce<Element[]>((found, name) => found.flatMap(one => [...one.children].filter(child => name === '*' || child.matches(name))), [element]);
}

const isElement = (node: Node): node is HTMLElement => node.nodeType === 1;

/** The marks that tell one part of an atom's own from another of the same kind, such as a row's words and its hint. */
const PART_MARKS = ['data-ir-hint', 'data-ir-lead', 'data-ir-icon'];
/** An option tells these apart, and takes out any of them that is not its own. Elsewhere only an icon is a part of its own kind. */
const marksIn = (holder: ParentNode): readonly string[] => (holder instanceof Element && holder.localName === 'ir-option' ? PART_MARKS : ['data-ir-icon']);

/** What an atom has one of in one place: its element, by its name and by the mark that says which one it is. */
const whichOf = (element: Element, holder: ParentNode): string => (element.hasAttribute('data-ir-wrap') ? 'wrap' : `${element.localName} ${element.getAttribute('data-ir-part') ?? ''} ${marksIn(holder).find(mark => element.hasAttribute(mark)) ?? ''}`);

/** Takes out of `holder` each element, and each run of words, that is not the drawer's and not the atom's own. */
function clear(page: Taken, holder: ParentNode, own?: string): void {
  const seen = new Set<string>();
  for (let node = holder.firstChild; node !== null; ) {
    const at: ChildNode = node;
    node = node.nextSibling;
    if (page.kept.has(at)) continue;
    if (!isElement(at)) {
      // Comments, and the room a formatter left between two tags, show nothing.
      if (at.nodeType === 3 && (at.textContent ?? '').trim() !== '') at.remove();
      continue;
    }
    // Why it is off stands in the atom itself while it is, and what it is built on does too.
    const inAtom = holder instanceof Element && holder.localName.startsWith('ir-');
    if (inAtom && !seen.has('reason') && at.localName === 'span' && at.hasAttribute('data-ir-reason') && holder.hasAttribute('reason') && (holder.getAttribute('disabled') ?? 'false') !== 'false') {
      seen.add('reason');
      continue;
    }
    // The lines between the items of a row or a stack (0208), which only one that names them has.
    const rule = inAtom && at.hasAttribute('data-ir-rule') && holder.hasAttribute('dividers');
    if (rule || ((inAtom || !at.hasAttribute('data-ir-wrap')) && at.matches(OWN_PARTS)) || (own !== undefined && at.matches(own) && (!at.hasAttribute('data-ir-description') || (holder instanceof Element && (holder.getAttribute('description') ?? '') !== '')))) {
      const which = whichOf(at, holder);
      // A separator stands between each two, and any other part of an atom's own is there once.
      if (rule || at.hasAttribute('data-ir-separator') || !seen.has(which)) {
        seen.add(which);
        continue;
      }
    }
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
const styles = (list: readonly string[] | undefined, property: string): boolean => list !== undefined && list.includes(`style:${property}`);

/** Takes off one element's own tag each attribute, class and style that neither the atom nor the drawer wrote. */
function clearTag(page: Taken, { element, given }: TakenAtom, name: string, names: readonly string[], own = WRITES[name]): void {
  let said: Said | undefined;
  let ours: boolean | undefined;
  let held: readonly string[] | undefined;
  for (const attribute of names) {
    // Nearly every attribute of nearly every atom ends here: the page gave it.
    if (given(attribute)) continue;
    if (ours === undefined) {
      said = page.said.get(element);
      ours = own !== undefined || OWN_ELEMENTS.has(name);
      held = WRITES_ON_HELD[element.parentElement?.localName ?? ''];
    }
    if (attribute.startsWith('data-ir-')) {
      if (DRAWERS_MARKS.includes(attribute) && said?.wrote.includes(attribute) !== true && (attribute !== 'data-ir-enter-wait' || !element.hasAttribute('data-ir-enter'))) element.removeAttribute(attribute);
      continue;
    }
    if (attribute === 'class') {
      if (ours) clearClasses(element, said, held?.includes('class') === true);
      continue;
    }
    // A field gives a unit or an icon in its box an id, and is described by it.
    if (attribute === 'id' && element.parentElement?.hasAttribute('data-ir-affix') === true) continue;
    if (said?.wrote.includes(attribute) === true || own?.includes(attribute) === true || held?.includes(attribute) === true) continue;
    // A wall of blocks read as a list says so itself (0228), and a choice that is off says so on its own tag.
    if ((attribute === 'role' && element.hasAttribute('list') && element.getAttribute(attribute) === 'list') || (attribute === 'aria-disabled' && element.hasAttribute('disabled') && name === 'ir-option')) continue;
    // What a layer that waits has put out of reach.
    if ((attribute === 'inert' || attribute === 'aria-busy') && element.parentElement?.localName === 'ir-layer' && element.parentElement.hasAttribute('waiting')) continue;
    if (said?.behaved === true && (BEHAVED.includes(attribute) || attribute.startsWith('aria-') || attribute.startsWith('data-'))) continue;
    if (attribute === 'style') {
      if (ours) clearStyles(element, said, own, held);
      continue;
    }
    // What a company's own atom wrote on its tag is not known, so only what is surely not its own goes.
    if (ours || attribute.startsWith('on') || watched(element, attribute)) element.removeAttribute(attribute);
  }
}

/** Whether an element's class says it reads this name. A browser takes any list there, such as a `Set`, so it is only gone through. */
function reads(made: unknown, name: string): boolean {
  const declared = (made as { observedAttributes?: Iterable<string> } | undefined)?.observedAttributes;
  return declared !== undefined && [...declared].includes(name);
}

/** Whether an attribute is one of the atom's settings or words. */
const watched = (element: Element, name: string): boolean => reads(element.constructor, name);

/** Whether an atom's classes are the ones it painted, in the order it did, as a server wrote them. */
function asPainted(element: Element): boolean {
  const painted = (element as { [PAINTED]?: () => readonly string[] })[PAINTED]?.();
  if (painted === undefined) return false;
  const classes = element.className;
  let at = 0;
  // Followed along the text, so that no text is made for each atom.
  for (const name of painted) {
    if (!classes.startsWith(name, at) || (at > 0 && classes[at - 1] !== ' ')) return false;
    at += name.length + 1;
  }
  return at === classes.length + 1;
}

/** The names on an atom's tag that something has to account for: not its two marks, nor its classes when they are the ones it painted. */
const toAccountFor = (element: Element): string[] => element.getAttributeNames().filter(name => name !== 'data-ir-atom' && name !== 'data-ir-made' && !(name === 'class' && asPainted(element)));

function clearClasses(element: Element, said: Said | undefined, placed: boolean): void {
  const painted = (element as { [PAINTED]?: () => readonly string[] })[PAINTED]?.() ?? [];
  const kept: string[] = [];
  let at = 0;
  for (const name of element.classList) {
    // A server wrote them in the order they are painted, so nearly every one is found at once.
    if (painted[at] === name) at += 1;
    else if (!painted.includes(name) && said?.wrote.includes(`class:${name}`) !== true && !(placed && name.startsWith('ir:'))) continue;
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
    if (property.startsWith('--ir-') || styles(said?.wrote, property) || styles(own, property) || styles(held, property) || (said?.behaved === true && styles(BEHAVED_STYLES, property))) continue;
    extra.push(property);
  }
  if (extra.length === style.length) element.removeAttribute('style');
  else for (const property of extra) style.removeProperty(property);
}

/** A handler written in HTML: the element it is on, and its name. */
type Handler = readonly [element: Element, name: string];

/** Every handler written in the HTML of the page, inside its atoms too. The runtime never writes one: it listens. */
function handlersIn(root: ParentNode & Node): Handler[] {
  // A shadow root cannot be asked, only what it holds.
  if (root.nodeType !== 1) return [...root.children].flatMap(handlersIn);
  const document = root.ownerDocument;
  // The browser looks through a whole page's attributes by itself, far faster than a script can ask each element for its own.
  if (document === null || typeof document.evaluate !== 'function') return [];
  const found = document.evaluate('.//@*[starts-with(name(), "on")]', root, null, 6, null);
  return Array.from({ length: found.snapshotLength }, (_, index) => found.snapshotItem(index) as Attr).flatMap(({ name, ownerElement }): Handler[] => (ownerElement === null ? [] : [[ownerElement, name]]));
}

/**
 * Takes handlers off a page the drawer has taken over. Which elements are its atoms and which are places for the site's own content is
 * what the drawer took them for, and never what the HTML says of itself. An atom's own tag is looked at by itself. A setting may start
 * as a handler does, on an atom inside another too. An element that has left the page is no longer the page's.
 */
function clearHandlers(root: Node, page: Taken, handlers: readonly Handler[]): void {
  for (const [element, name] of handlers) {
    if (!root.contains(element) || page.kept.has(element) || page.places.some(place => place.contains(element)) || isSetting(element, name)) continue;
    element.removeAttribute(name);
  }
}

/**
 * The handlers a browser runs with no property of that name on an element, such as `onfocusin`. Found by asking Chromium 136 and 159,
 * WebKit 27 and Firefox 159 for every word in them. They cannot be asked here: a page's own policy may refuse a handler, and report it. The names of a
 * browser's maker, such as `onmoz…`, are not listed: all of them count as run, those to come too.
 */
const RUN_UNSAID: ReadonlySet<string> = new Set(
  'autocomplete autocompleteerror beforefilter dismiss focusin focusout gesturechange gestureend gesturestart loadend location mouselongtap overscroll pointerlockchange pointerlockerror pointerrawupdate promptaction promptdismiss resolve stream touchcancel touchend touchforcechange touchmove touchstart validationstatuschange'.split(' ').map(name => `on${name}`),
);

/** Whether a browser runs what an attribute of this name says. */
const isRun = (name: string): boolean => name in HTMLElement.prototype || /^on(?:moz|ms|webkit)/.test(name) || RUN_UNSAID.has(name);

/** Whether a name that starts as a handler does is a setting: the element's own code is there and reads it, and no browser runs it. */
function isSetting(element: Element, name: string): boolean {
  const made = element.localName.includes('-') ? customElements.get(element.localName) : undefined;
  if (made === undefined || isRun(name)) return false;
  try {
    return element instanceof made && reads(made, name);
  } catch {
    // A class that cannot be read has no settings, and must not stop the page.
    return false;
  }
}

/** What was read of a page while it woke. Each entry goes when what it was read from changes. */
export interface Look {
  /** What is on each atom's tag that is still to be accounted for. */
  readonly tags: Map<Element, readonly string[]>;
  /** The atoms with nothing on what they keep inside but what they write there at every draw. */
  readonly inside: Set<Element>;
  /** The handlers that may be the site's own or an atom's, and those that came since. The drawer knows which, once it has taken the page over. */
  readonly handlers: Handler[];
  readonly changes: Changes;
}

const looks = new WeakMap<Node, Look>();

/**
 * Reads a page a server drew in a turn of its own, once its atoms are awake (0147), so that the turn that draws the page over them,
 * the longest there is, has only what is left to ask. The handlers go here, but for those the drawer has to say of whose they are,
 * and what changes from here on is followed.
 */
export function lookOver(target: ParentNode & Node): void {
  dropLook(target);
  const changes = followChanges(target);
  if (changes === undefined) return;
  const handlers = handlersIn(target).filter(([element, name]) => {
    if (element.localName.includes('-') || element.hasAttribute(PLACE) || inPlace(element, target)) return true;
    element.removeAttribute(name);
    return false;
  });
  const tags = new Map<Element, readonly string[]>();
  const inside = new Set<Element>();
  for (const atom of target.querySelectorAll('[data-ir-atom]')) {
    tags.set(atom, toAccountFor(atom));
    if (insideAsWritten(atom)) inside.add(atom);
  }
  looks.set(target, { tags, inside, handlers, changes });
}

/** Gives what was read of a page to the drawing that takes it over, without what has changed since. A look is used once. */
export function takeLook(target: ParentNode & Node): Look | undefined {
  const look = looks.get(target);
  looks.delete(target);
  if (look === undefined || catchUp(target, look)) return look;
  look.changes.end();
  return undefined;
}

/** Forgets what was read of a page that is not taken over after all. */
export function dropLook(target: Node): void {
  looks.get(target)?.changes.end();
  looks.delete(target);
}

/** Drops what was read of all that has changed since, and notes each handler that came. False when the page is to be read again whole. */
function catchUp(target: ParentNode & Node, { tags, inside, handlers, changes }: Look): boolean {
  const list = changes.since();
  if (list === undefined) return false;
  const drop = (element: Element): void => {
    tags.delete(element);
    // An atom keeps what it draws one or two levels down.
    for (let at: Element | null = element, up = 0; at !== null && up < 3; at = at.parentElement, up += 1) inside.delete(at);
  };
  const added: Element[] = [];
  let last: Element | undefined;
  for (const { type, target: changed, attributeName, addedNodes } of list) {
    if (!isElement(changed)) continue;
    // An atom writes all it has to on one element before the next.
    if (changed !== last) drop(changed);
    last = changed;
    if (type === 'attributes') {
      if (attributeName?.startsWith('on') === true) handlers.push([changed, attributeName]);
      continue;
    }
    for (const node of addedNodes) {
      if (!isElement(node) || !target.contains(node)) continue;
      added.push(node);
      if (node.firstElementChild !== null) for (const one of node.querySelectorAll('*')) added.push(one);
    }
  }
  for (const one of added) {
    drop(one);
    // The browser searches a whole page faster than a script looks at so many one by one.
    if (added.length < 1000) for (const name of one.getAttributeNames()) if (name.startsWith('on')) handlers.push([one, name]);
  }
  if (added.length >= 1000) handlers.push(...handlersIn(target));
  return true;
}

/** Whether nothing stands on what an atom keeps inside but what it writes there at every draw, whatever its settings. */
function insideAsWritten(atom: Element): boolean {
  // Its cells are looked at one by one.
  if (atom.localName === 'ir-table') return false;
  for (const { at, names } of INSIDE[atom.localName] ?? []) {
    const element = at === undefined ? atom.firstElementChild : atom.querySelector(at);
    if (element?.getAttributeNames().every(name => name === 'class' || name === 'style' || names[name] === true || name.startsWith('data-')) === false) return false;
  }
  return true;
}

/**
 * Takes out the server's own stylesheet while the page wakes, with the marks its rules are for. Taking a stylesheet out has the
 * browser style the whole page again, whatever it held, and so does a bar as it wakes, which says its room on the page's root. So
 * the sheet goes in that same moment. It stays while a block has no columns of its own yet, and on a page with no bar: `asDrawn`
 * takes it out then. What this gives back ends the wait.
 */
export function dropSheet(target: ParentNode): () => void {
  const sheets = [...target.children].filter(one => one.localName === 'style');
  if (sheets.length === 0) return () => undefined;
  const stop = withNextPass(() => {
    // What was woken has gone, and what stands there now needs its own.
    if (sheets.some(sheet => sheet.parentNode !== target)) return stop();
    const marked = [...target.querySelectorAll<HTMLElement>('[data-ir-server]')];
    if (marked.some(block => block.style.gridTemplateColumns === '')) return;
    stop();
    for (const block of marked) block.removeAttribute('data-ir-server');
    for (const sheet of sheets) sheet.remove();
  });
  return stop;
}

/** Takes the mark off what only says it is a place. It would be believed the next time the page is taken over. */
function clearMarks(root: ParentNode, page: Taken): void {
  for (const one of root.querySelectorAll(`[${PLACE}]`)) if (!page.places.some(place => place.contains(one))) one.removeAttribute(PLACE);
}

/** Leaves a page just taken over as the drawer would have made it. `target` is the page's own element. */
export function asDrawn(target: HTMLElement, page: Taken): void {
  try {
    putRight(target, page);
  } catch (error) {
    // Code of a site's own is asked on the way, and may fail. Whatever was left undone, nothing that starts as a handler
    // does stays, a setting or not. This asks no such code.
    for (const root of [target, ...page.parts.values()]) {
      for (const [element, name] of handlersIn(root)) if (!page.places.some(place => place.contains(element))) element.removeAttribute(name);
    }
    throw error;
  }
}

function putRight(target: HTMLElement, page: Taken): void {
  const look = page.look !== undefined && catchUp(target, page.look) ? page.look : undefined;
  page.look?.changes.end();
  for (const atom of page.atoms) {
    const { element } = atom;
    const name = element.localName;
    const names = look?.tags.get(element) ?? toAccountFor(element);
    if (names.length > 0) clearTag(page, atom, name, names);
    if (OPEN.has(name)) clear(page, element);
    else for (const { at, own } of HOLDERS[name] ?? []) for (const holder of at === undefined ? [element] : childrenAt(element, at)) clear(page, holder, own);
  }
  for (const [part, holder] of page.parts) {
    clearTag(page, { element: part, given: () => false }, 'div', part.getAttributeNames(), PART);
    if (part.style.display !== 'contents') part.style.display = 'contents';
    if (holder !== part) {
      clearHandlers(holder, page, handlersIn(holder));
      clearMarks(holder, page);
      for (const block of holder.querySelectorAll('[data-ir-server]')) block.removeAttribute('data-ir-server');
    }
    clear(page, holder, 'link[rel="stylesheet"],style[data-ir-installed]');
  }
  clearHandlers(target, page, look?.handlers ?? handlersIn(target));
  clearMarks(target, page);
  // The server's own stylesheet goes too, whatever it says, if it is still there: its rules are for marks that are off by now.
  clear(page, target, '[data-ir-announce]');
}
