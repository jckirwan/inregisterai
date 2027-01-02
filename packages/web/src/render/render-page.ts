import { SECRET_MARK } from '../contract/controls.ts';
import { constraintDays } from '../contract/days.ts';
import { constraintMessage } from '../contract/messages.ts';
import { drawRest, startsAtTop, steps } from './steps.ts';
import { ownValue } from '../own.ts';
import { validate } from '@inregister/definition/schema';
import { blockTag, defineRegistered, registeredBlocks } from '../blocks/register.ts';
import { redrawMoved } from '../blocks/early.ts';
import { nextTurn, wakeInTurns } from './wake.ts';
import { defaultDefinition, drawingWith } from '../defaults.ts';
import type { WebDefinition, WebPageCard } from '../definition.ts';
import { findPage, isRightToLeft } from '../lookup.ts';
import { initialState } from '../contract/store.ts';
import { departuresIn } from '../contract/visitor.ts';
import { addressLinks, stateForAddress } from '../contract/address-bar.ts';
import type { ContractState } from '../contract/store.ts';
import { handleDepths, isBind } from './resolve.ts';
import type { Language, Scope } from './resolve.ts';
import type { CallStatus, Live } from './bindings.ts';
import { arrange } from './arrange.ts';
import { paintBehind } from './behind.ts';
import { keepFocus } from './keep-focus.ts';
import { followMove } from './page-focus.ts';
import { group, letGo, pruneOverlays } from './live.ts';
import { adoption } from './adopt.ts';
import { asDrawn, dropLook, takeLook, whileTaking } from './as-drawn.ts';
import { overlayStack } from '../contract/overlays.ts';
import type { OverlayStack } from '../contract/overlays.ts';
import { detachBehaviours, settleBehaviours } from './behave.ts';
import type { ActionRequest, Drawing, Drew, Group } from './live.ts';
import { earlyPresses, endEarly } from '../early-press.ts';
import { helpersComing } from '../helpers.ts';
import { focusedIn } from '../blocks/root.ts';
import { localeOf } from '../format.ts';

export type { ActionRequest } from './live.ts';

export interface RenderPageOptions {
  /** The page's name, such as `pricing-page`. Give this or `route`. */
  readonly page?: string;
  /** The page's route, such as `/pricing`. */
  readonly route?: string;
  /** Defaults to the definition's default language. */
  readonly language?: string;
  /**
   * The reader's region, such as `NZ`, so money, numbers and dates are written as they are there (0067). Left out, the
   * language alone decides. A region is the reader's or the page's, never a brand's (0054).
   */
  readonly region?: string;
  /**
   * The page's content, handed in by the app, for a page whose content comes from a real content system.
   * It is checked against the shape on the page's card. What does not fit is said on the console, and the page is still drawn.
   * Left out, the content is read from the definition, by language.
   */
  readonly content?: unknown;
  /** The page's data, by the names on its card. It comes from the contract layer. */
  readonly data?: Readonly<Record<string, unknown>>;
  /**
   * Where each of the page's calls is, by the names on its card: `pending`, `ready` or `error`. The page reads it as
   * `status.<name>`. Left out, a name with data is `ready` and one without is `pending`. `ir-page` sets it as each call answers.
   */
  readonly status?: Readonly<Record<string, CallStatus>>;
  /** Shared state, by the names in `contract/state.json`. Defaults to the starting state the contract describes. */
  readonly state?: Readonly<Record<string, unknown>>;
  /**
   * The query of the address the page is drawn for, such as `?q=sea` (0073), for a server: the fields the page's `address`
   * slices keep there are read into the state before anything is drawn. In a browser the contract layer does this.
   */
  readonly address?: string;
  /**
   * Called when a block raises an event that the page ties to a named action. Hand back what `layer.run(request)` answers: the
   * button waits for it, and the steps after the action run only when it worked (0093).
   */
  readonly onAction?: (request: ActionRequest) => void | Promise<unknown>;
  /** Defaults to the definition set with `useDefinition`. */
  readonly definition?: WebDefinition;
  /** The overlay stack the page's overlays register into (0053). Defaults to the document's one stack, shared by every page on it. */
  readonly overlays?: OverlayStack;
  /**
   * Draws what fills the screen first, and the rest of a long page in steps after the browser has painted (0121). While parts
   * are still to come the element has `data-ir-drawing`. A page opened at a place on it, such as by Back, is drawn whole.
   *
   * Over a page a server drew, its atoms wake a few at a time first, and the page is then drawn in one go (0147). The element has
   * the same mark until it is. The handle works meanwhile: what it is told is what the page is drawn with.
   */
  readonly inSteps?: boolean;
  /**
   * The id of the block this drawing is, among others on one page (0149). `drawBlock` sets it. The ids of the parts are made from it,
   * so the same composition drawn twice shares none.
   */
  readonly at?: string;
}

/** The page root's own look: the brand's text colour and body type, and the brand's colours for selected words. */
const PAGE_CLASSES = ['ir:block', 'ir:font-ir-body', 'ir:text-ir-size-body', 'ir:text-ir-ink', 'ir:ir-selection'] as const;

/**
 * The frame of a page set to `full`, the default: the brand's surface, the brand's page padding (`--page-padding`), and at
 * least the screen's height, so the surface runs to the bottom however short the page is. A page set to `plain` draws none of
 * them, for a site with its own layout.
 */
const FRAME_CLASSES = ['ir:min-h-dvh', 'ir:bg-ir-surface', 'ir:ir-page-padding'] as const;

/**
 * The backdrop (issue 146): the brand's glows and grain over the surface. A `full` page has it unless it says `"backdrop": false`,
 * and a `plain` page may ask for it with `"backdrop": true`, with no padding and no least height. Apart from the frame, so a
 * page can have glows without the frame's padding.
 */
const BACKDROP_CLASSES = ['ir:bg-ir-surface', 'ir:ir-backdrop'] as const;

/** Frames the page: the frame and the backdrop it asks for, taken off again when the page drawn next does not. */
function frame(target: HTMLElement, page: { readonly frame?: string; readonly backdrop?: boolean }): void {
  const full = page.frame !== 'plain';
  const backdrop = page.backdrop ?? full;
  const wanted = new Set<string>([...(full ? FRAME_CLASSES : []), ...(backdrop ? BACKDROP_CLASSES : [])]);
  for (const name of [...FRAME_CLASSES, ...BACKDROP_CLASSES]) if (!wanted.has(name) && target.classList.contains(name)) target.classList.remove(name);
  for (const name of wanted) if (!target.classList.contains(name)) target.classList.add(name);
  // A framed page, or one with its backdrop, paints the document behind it in its surface too, so nothing of another colour
  // shows past its edge or when the page is pulled past its end. The mark is what the stylesheet reads where scripts are off.
  if (full || backdrop) setMark(target, 'data-ir-canvas', '');
  else setMark(target, 'data-ir-canvas', undefined);
  paintBehind(target, full || backdrop);
}

/** Sets or takes off one attribute of the page's root, only when that changes it, so drawing the same page again changes nothing. */
function setMark(target: HTMLElement, name: string, value: string | undefined): void {
  if (value === undefined) {
    if (target.hasAttribute(name)) target.removeAttribute(name);
  } else if (target.getAttribute(name) !== value) target.setAttribute(name, value);
}

/** Every `state.` path a page reads, without the `state.` start. An empty list means the page does not follow shared state. */
export function stateReads(page: WebPageCard): string[] {
  const found = new Set<string>();
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (typeof value !== 'object' || value === null) return;
    if (isBind(value) && value.$bind.startsWith('state.')) found.add(value.$bind.slice('state.'.length));
    Object.values(value).forEach(visit);
  };
  visit(page.composition ?? []);
  return [...found];
}

/**
 * What is wrong with content an app handed in, in plain words. An empty list means it fits the shape on the page's card.
 * Each line names the field, so the person reading the console knows what to fix in the content system or in the mapping.
 */
export function contentProblems(page: WebPageCard, content: unknown): string[] {
  if (content === undefined || page.content === undefined) return [];
  const handed = `InRegisterAi: the content handed to "${page.name}"`;
  return [
    ...validate(content, page.content.shape, 'content').map(problem => `${handed} does not fit the shape on its card: ${problem}.`),
    ...leftOutIn(content, 'content').map(({ at, what }) => `${handed} has rich text that rich-text does not draw: ${at} holds ${what}. It is left out.`),
  ];
}

/**
 * Every `leftOut` note in content, with where it is. An adapter such as `fromContentfulRichText` leaves one wherever the
 * source had something rich text cannot draw, so a loss is reported, never silent.
 */
function leftOutIn(value: unknown, at: string): { at: string; what: string }[] {
  if (Array.isArray(value)) return value.flatMap((item, index) => leftOutIn(item, `${at}[${index}]`));
  if (typeof value !== 'object' || value === null) return [];
  const record = value as Readonly<Record<string, unknown>>;
  const own = typeof record['leftOut'] === 'string' ? [{ at, what: record['leftOut'] }] : [];
  return [...own, ...Object.entries(record).flatMap(([key, inner]) => (key === 'leftOut' ? [] : leftOutIn(inner, `${at}.${key}`)))];
}

/**
 * What a person typed into a page the runtime did not draw, such as the HTML a server sent first (0016), and where the cursor is.
 * The runtime adopts such a page's elements (issue 184); when it cannot, it draws the page once, and this puts back what the
 * person did on it meanwhile.
 */
export interface Typed {
  readonly values: ReadonlyMap<string, { readonly value: string; readonly checked: boolean | undefined; readonly picked?: readonly string[] }>;
  readonly focused: string | undefined;
}

/** A field is known by its name and its place among the fields with that name, in the order of the page. */
type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** The named controls under `root`, in the page's order. Those in a part's own shadow root (0051) come where the part is (issue 440). */
function controlsIn(root: ParentNode): Control[] {
  const found = root.querySelectorAll<HTMLElement>('input[name], select[name], textarea[name], [data-ir-part]');
  return [...found].flatMap(one => (one.hasAttribute('data-ir-part') ? (one.shadowRoot === null ? [] : controlsIn(one.shadowRoot)) : [one as Control]));
}

function fieldKeys(target: HTMLElement): Map<string, Control> {
  const seen = new Map<string, number>();
  const keyed = new Map<string, Control>();
  for (const input of controlsIn(target)) {
    const nth = seen.get(input.name) ?? 0;
    seen.set(input.name, nth + 1);
    keyed.set(`${input.name}#${nth}`, input);
  }
  return keyed;
}

/**
 * Autocomplete tokens that mark a secret: what was typed there is never kept, even for a moment.
 *
 * A server's HTML leaves out more (`SECRET_ASKS` in `server/render-html.ts` adds a payment card's fields), and the two lists differ
 * on purpose. That one is about what is written into HTML, which may be stored and passed on. This one is about what a reader
 * typed on their own device, kept over one redraw: a card number half typed is not thrown away under their fingers.
 */
const SECRET_AUTOCOMPLETE = ['current-password', 'new-password', 'one-time-code'];

/** Is this a field whose value is a secret, or not the visitor's to see: a password, a hidden value or a one-time code? */
export function isSecretField(input: Control): boolean {
  if (input.hasAttribute(SECRET_MARK) || (input instanceof HTMLInputElement && (input.type === 'password' || input.type === 'hidden'))) return true;
  const tokens = (input.getAttribute('autocomplete') ?? '').toLowerCase().split(/\s+/);
  return tokens.some(token => SECRET_AUTOCOMPLETE.includes(token));
}

/** Has the reader changed this control since its HTML arrived? A server writes what each was given into the HTML, as where it starts. */
function changedSince(input: Control): boolean {
  if (input instanceof HTMLSelectElement) {
    const options = Array.from(input.options);
    // With none marked, a browser picks the first that can be picked.
    const marked = options.some(option => option.defaultSelected);
    const first = marked || input.multiple ? undefined : options.find(option => !option.disabled);
    return options.some(option => option.selected !== (marked ? option.defaultSelected : option === first));
  }
  if (input instanceof HTMLTextAreaElement) return input.value !== input.defaultValue;
  if (input.checked !== input.defaultChecked) return true;
  // What it holds is what its HTML says, letter for letter.
  if (input.value === input.defaultValue) return false;
  // A slider or a colour with no value in its HTML starts at one of the browser's own, which a new control with the same limits shows.
  const start = document.createElement('input');
  for (const name of ['type', 'min', 'max', 'step', 'value']) if (input.hasAttribute(name)) start.setAttribute(name, input.getAttribute(name) ?? '');
  return input.value !== start.value;
}

/**
 * What is in the controls of `target`, to give back once it is drawn again. With `served`, `target` holds HTML a server sent, and
 * only what the reader changed there is kept: the rest is what the server gave, and the page may know better by now. `given` is what
 * its controls held as they woke, for one that woke while another page was drawn.
 */
export function keepTyped(target: HTMLElement, served = false, given?: Typed['values']): Typed {
  const values = new Map<string, { value: string; checked: boolean | undefined; picked?: readonly string[] }>();
  let focused: string | undefined;
  for (const [key, input] of fieldKeys(target)) {
    // A file control cannot be given its file back, so it is left alone.
    if (input instanceof HTMLInputElement && input.type === 'file') continue;
    // A password, a hidden value or a one-time code is never kept: the visitor types it again (security review 1).
    if (isSecretField(input)) continue;
    if (input === focusedIn(input)) focused = key;
    const checked = input instanceof HTMLInputElement ? input.checked : undefined;
    const woke = given?.get(key);
    if (served && (woke === undefined ? !changedSince(input) : woke.value === input.value && woke.checked === checked)) continue;
    values.set(key, { value: input.value, checked, ...(input instanceof HTMLSelectElement && input.multiple ? { picked: Array.from(input.selectedOptions, one => one.value) } : {}) });
  }
  return { values, focused };
}

/** Gives kept words back to their fields, except those in `newer`, which the person has changed since. */
export function restoreTyped(target: HTMLElement, typed: Typed, newer?: WeakSet<EventTarget>): void {
  for (const [key, input] of fieldKeys(target)) {
    const kept = typed.values.get(key);
    if (kept !== undefined && newer?.has(input) !== true) {
      if (kept.picked !== undefined && input instanceof HTMLSelectElement) for (const one of input.options) one.selected = kept.picked.includes(one.value);
      else input.value = kept.value;
      if (input instanceof HTMLInputElement && kept.checked !== undefined) input.checked = kept.checked;
    }
    if (key === typed.focused) input.focus();
  }
}

/** What the controls of a page a server drew held as they woke, when another page's drawing woke them (0149). */
const wokeWith = new WeakMap<HTMLElement, Typed['values']>();

/**
 * A browser defines an atom for the whole document, so the first page drawn wakes the fields of every other one a server drew there,
 * such as the next block of a post (0149), and a field draws its control again as it wakes. Call this before the atoms are defined, and
 * what it gives after: what a reader typed in the others goes back, and is still told apart from what the server gave.
 */
function keepBeside(target: HTMLElement): () => void {
  const names = globalThis.customElements;
  if (names === undefined || [...registeredBlocks().keys()].every(name => names.get(blockTag(name)) !== undefined)) return () => undefined;
  const others = [...document.querySelectorAll<HTMLElement>('[data-ir-page]')].filter(one => !target.contains(one) && !mounted.has(one));
  const kept = others.map(one => [one, keepTyped(one, true)] as const);
  return () => {
    for (const [one, typed] of kept) {
      wokeWith.set(one, keepTyped(one).values);
      restoreTyped(one, typed);
    }
  };
}

/** A page that has been drawn, and keeps itself up to date with shared state and with its calls as they answer. */
export interface DrawnPage {
  readonly page: WebPageCard;
  /**
   * Brings the page up to date with new shared state. Only the places that read what changed are touched:
   * nothing is drawn again from the top, so nothing flickers, focus stays and what a person typed stays.
   */
  update(state: ContractState): void;
  /**
   * Brings the page up to date with its data and the status of its calls, as each call answers or fails. Only the parts
   * that read a call that changed are drawn again: a busy part ends, and the part that waited fills in or shows its failure.
   */
  loaded(data: Readonly<Record<string, unknown>>, status: Readonly<Record<string, CallStatus>>, state?: ContractState): void;
}

/** A page the runtime has drawn into an element, and keeps up to date in place. */
interface Mounted {
  readonly page: string;
  readonly drawing: Drawing;
  readonly root: Group;
  live: Live;
  content: unknown;
  composition: WebPageCard['composition'];
  /** How many visitors had left when it was drawn (0092). */
  readonly left: number;
  /** The page's card, and the query a server drew it for, which its `address.` reads are worked out from. */
  card: WebPageCard;
  search?: string | undefined;
  /** True while the tree is being walked, and whether something asked for another walk meanwhile. */
  walking?: boolean;
  again?: boolean;
}

const mounted = new WeakMap<HTMLElement, Mounted>();

/** What `constraint.<name>` gives a page, in the page's words (0125). Nothing for a definition with no constraints. */
function constraintsFor({ source, language }: Drawing): { constraints?: Readonly<Record<string, unknown>> } {
  const constraints = source.contract.constraints;
  if (constraints === undefined) return {};
  return { constraints: constraintDays(constraints, (name, constraint) => constraintMessage(name, constraint, { words: language.words, locale: language.locale ?? language.id })) };
}

/** The page's own scope: its content, its data, where each call is, and shared state. */
function pageScope(held: Mounted): Scope {
  // A page is the top-level composition: the parts it names have the page's name and no place above them (0053).
  const handles = { registry: held.drawing.source.manifest.name, composition: held.page, place: held.drawing.at, depth: handleDepths(held.composition ?? []) };
  const overlays = held.drawing.overlays;
  return { props: {}, text: {}, content: held.content, data: held.live.data, state: held.live.state, status: held.live.status, vars: {}, slots: {}, handles, place: held.drawing.at, repeat: [], language: held.drawing.language, ...constraintsFor(held.drawing), address: addressLinks(held.drawing.source, held.card, held.live.state, held.search ?? (typeof window === 'undefined' ? '' : window.location?.search ?? '')), ...(overlays === undefined ? {} : { overlays }) };
}

/** How many walks one change may ask for, one after another, before the page stops asking. */
const WALKS = 25;

/**
 * Walks the page's tree again. Each piece touches only what is now different. Taking a part off the page makes the browser
 * fire `blur` at once, and what hears it may set a value and ask for a walk. That walk waits for this one to end: started
 * inside it, it would take off the same part a second time.
 */
function refresh(target: HTMLElement, held: Mounted): void {
  if (held.walking === true) {
    held.again = true;
    return;
  }
  // This walk is the one that was asked for, if one was waiting.
  if (held.drawing.walks === 'asked') held.drawing.walks = 'held';
  const refocus = keepFocus(target, (held.drawing.ways ??= []));
  held.walking = true;
  try {
    let walks = 0;
    do {
      held.again = false;
      walk(target, held);
    } while ((held.again as boolean) && (walks += 1) < WALKS);
  } finally {
    held.walking = false;
  }
  // Behaviours run once the page is in place, so each one sees its atom, its items and its parts as they are now (0053).
  settleBehaviours(held.drawing.behaving);
  markWaiting(target, held.live.status);
  pruneOverlays(held.drawing);
  refocus();
  walkOnceHelped(target, held.drawing);
}

/** Walks the page again once the helpers it asked for are here (0284): until then it drew nothing in the place of each. */
function walkOnceHelped(target: HTMLElement, drawing: Drawing): void {
  const coming = helpersComing();
  if (coming === undefined || drawing.helpers === coming) return;
  drawing.helpers = coming;
  void coming.then(came => {
    const current = mounted.get(target);
    if (came && current?.drawing === drawing && drawing.gone !== true) refresh(target, current);
  });
}

function walk(target: HTMLElement, held: Mounted): void {
  drawingWith(held.drawing.source, () => {
    held.root.update(held.composition ?? [], pageScope(held));
    arrange(target, held.root.nodes());
  }, held.page);
}

/** How each drawing stops following the overlay stack, once another page is drawn in its place. */
const following = new WeakMap<Drawing, () => void>();

/**
 * A drawing follows the overlay stack (0053), and a local value that changes walks it again. Either way the whole page is
 * walked, as for shared state, and only what now reads differently changes.
 */
function follow(target: HTMLElement, drawing: Drawing): void {
  const walkNow = (): void => {
    const current = mounted.get(target);
    if (current?.drawing === drawing) refresh(target, current);
  };
  drawing.catchUp = walkNow;
  drawing.refresh = () => {
    if (drawing.walks === undefined) walkNow();
    else drawing.walks = 'asked';
  };
  const stack = drawing.overlays;
  if (stack === undefined) return;
  const stop = stack.subscribe(() => {
    // A page whose element has left the document stops following, so a stack outlives no page.
    if (!target.isConnected) stop();
    // A window opens and closes at once, whatever else waits.
    else walkNow();
  });
  following.set(drawing, stop);
}

/** Lets go of a drawing that failed before its page was there, so the next one on the same elements is the only one that answers. */
function giveUp(drawing: Drawing): void {
  drawing.failed = true;
  following.get(drawing)?.();
  detachBehaviours(drawing.behaving);
}

/**
 * Takes a drawn page off its element, with all it held: local values, typed words, open overlays and what was waiting to
 * happen. The next drawing there starts from nothing.
 */
export function forgetPage(target: HTMLElement): void {
  dropLook(target);
  if (waking.delete(target)) {
    setMark(target, 'data-ir-drawing', undefined);
    target.replaceChildren();
  }
  const held = mounted.get(target);
  if (held === undefined) return;
  held.drawing.gone = true;
  following.get(held.drawing)?.();
  detachBehaviours(held.drawing.behaving);
  const within = (node: Node | null): boolean => node !== null && (node === target || within(node.parentNode ?? (node as Partial<ShadowRoot>).host ?? null));
  // Its overlays leave the stack, so none opens again in the next drawing.
  held.drawing.overlays?.prune(within);
  letGo(held.root.nodes());
  // A handle to this drawing may still be held: it keeps nothing of what was shown.
  held.live = { state: {}, data: {}, status: {} };
  held.content = undefined;
  mounted.delete(target);
  paintBehind(target, false);
  setMark(target, 'data-ir-drawing', undefined);
  target.replaceChildren();
}

/** A page a server drew whose atoms are waking, for `drawPage` with `inSteps` (0147). */
interface Waking {
  readonly page: string;
  /** What it will be drawn with: what was handed over, brought up to date by its handles. */
  options: RenderPageOptions;
  /** The page once it is drawn. */
  drawn?: DrawnPage;
}

const waking = new WeakMap<HTMLElement, Waking>();

const visitorsLeft = (options: RenderPageOptions): number => departuresIn(options.state ?? {});

/** Makes the draws that were put off as the page was taken over, letting the browser in between them (issue 445). */
async function inTurns(drawing: Drawing): Promise<void> {
  const { turns = [] } = drawing;
  drawing.turns = undefined;
  // Those that wait for something do not hold up the others.
  const waiting: Promise<unknown>[] = [];
  for (const draw of turns) {
    await nextTurn();
    if (drawing.gone === true) return;
    try {
      const wait = drawingWith(drawing.source, draw, drawing.page);
      if (wait !== undefined) waiting.push(wait.catch((error: unknown) => reportError(error)));
    } catch (error) {
      // One that fails leaves what the server drew, and the others still draw.
      reportError(error);
    }
  }
  await Promise.all(waiting);
}

/** Draws a page that was waking, now, with what is known by then. */
function endWaking(target: HTMLElement, held: Waking): void {
  if (waking.get(target) !== held) return;
  waking.delete(target);
  held.drawn = drawNow(target, held.options, undefined, true);
}

/**
 * Hands a waking page something newer to be drawn with. A visitor who was shown has left when the counts differ: then what the
 * server drew goes at once, with what was typed on it, and the page is drawn from nothing.
 */
function renew(target: HTMLElement, held: Waking, options: RenderPageOptions): void {
  const left = visitorsLeft(held.options) !== visitorsLeft(options);
  held.options = options;
  if (!left) return;
  target.replaceChildren();
  delete target.dataset.irPage;
  endWaking(target, held);
}

/** The handle to a page that is waking. Once the page is drawn, it is the drawn page's own. */
function wakingHandle(target: HTMLElement, held: Waking, page: WebPageCard): DrawnPage {
  const waits = (): boolean => held.drawn === undefined && waking.get(target) === held;
  /** A state from before a visitor left, handed in late: nothing is taken from it. */
  const late = (state: ContractState): boolean => departuresIn(state) < visitorsLeft(held.options);
  return {
    page,
    update(state) {
      if (!waits()) held.drawn?.update(state);
      else if (!late(state)) {
        // The address was read into the first state. This one is newer.
        const { address: _address, data, status, ...rest } = held.options;
        // With new state alone there is no telling whose the data is, so none is carried past a visitor who left.
        const same = departuresIn(state) === visitorsLeft(held.options);
        renew(target, held, { ...rest, ...(same && data !== undefined ? { data } : {}), ...(same && status !== undefined ? { status } : {}), state });
      }
    },
    loaded(data, status, state) {
      if (!waits()) held.drawn?.loaded(data, status, state);
      else if (state === undefined) held.options = { ...held.options, data, status };
      else if (!late(state)) {
        const { address: _address, ...rest } = held.options;
        renew(target, held, { ...rest, data, status, state });
      }
    },
  };
}

/** Makes the walk that what a first draw set off asked for, if it asked, and has each later change walk the page at once again. */
function endHold(drawing: Drawing): void {
  const asked = drawing.walks === 'asked';
  drawing.walks = undefined;
  if (asked) drawing.refresh?.();
}

/**
 * Draws a page from the definition into `target`, and gives a handle to keep it up to date.
 *
 * The page is the top-level composition, drawn through the one live runtime (0053). Drawn again into the same element, as the
 * same page, nothing is drawn from the top: a new language, content, definition, data or shared state reaches only the places
 * that read what changed, so focus and what a person typed stay. A different page, or an element the runtime did not draw
 * (the HTML a server sent first), is drawn fresh, and the runtime takes over from there.
 * Use `update` for new shared state and `loaded` as calls answer. `drew` is the server's own, for the marks it writes (issue 410).
 *
 * With `inSteps`, over a page a server drew, the atoms wake a few at a time and the page is drawn after that (0147).
 */
export function drawPage(target: HTMLElement, options: RenderPageOptions, drew?: Drew): DrawnPage {
  const source = options.definition ?? defaultDefinition();
  const page = findPage(source, options);
  const before = waking.get(target);
  // Atoms wake only on the page, so one drawn off it is drawn at once.
  if (options.inSteps === true && drew === undefined && page !== undefined && target.isConnected && target.dataset.irPage === page.name && !mounted.has(target)) {
    if (before?.page === page.name) {
      renew(target, before, options);
      return wakingHandle(target, before, page);
    }
    const held: Waking = { page: page.name, options };
    const woken = wakeInTurns(target, source, () => target.isConnected && waking.get(target) === held);
    if (woken !== undefined) {
      waking.set(target, held);
      setMark(target, 'data-ir-drawing', '');
      // Whatever goes wrong as they wake, such as a second stylesheet, is said, and the page is drawn.
      void woken
        .catch((error: unknown) => reportError(error))
        .then(() => endWaking(target, held))
        .catch((error: unknown) => reportError(error));
      return wakingHandle(target, held, page);
    }
  }
  waking.delete(target);
  // A visitor who was shown left while it woke: what the server drew for them goes, with what was typed on it, as in `renew`.
  const left = before !== undefined && visitorsLeft(before.options) !== visitorsLeft(options);
  if (left) {
    target.replaceChildren();
    delete target.dataset.irPage;
  }
  const drawn = drawNow(target, options, drew);
  // A handle from while it was waking follows the page now drawn. Not past a visitor who left: data handed to it late may be theirs.
  if (before !== undefined && !left && before.page === drawn.page.name) before.drawn = drawn;
  return drawn;
}

/**
 * `drawPage` in this turn. `ir-page` uses it, since it wakes a server's page itself, before it asks for the page's data. With
 * `woke`, the page's atoms have just woken a few at a time (0147), and the walk that the draw sets off has the next turn to itself.
 */
export function drawNow(target: HTMLElement, options: RenderPageOptions, drew?: Drew, woke = false): DrawnPage {
  const source = options.definition ?? defaultDefinition();
  const page = findPage(source, options);
  if (page === undefined) throw new Error(`No page matches ${JSON.stringify({ page: options.page, route: options.route })}.`);
  // Another page was shown here: focus follows a person who moves (0134).
  const moved = target.dataset.irPage === undefined || target.dataset.irPage === page.name ? undefined : followMove(target);
  // Read before the blocks wake: a field draws its control again as it does, and what was typed in the old one would be lost (issue 410).
  const served = target.dataset.irPage === page.name && !mounted.has(target);
  const typed = served ? keepTyped(target, true, wokeWith.get(target)) : undefined;
  wokeWith.delete(target);
  const early = served ? earlyPresses(target) : undefined;
  // The blocks of a page a server drew wake here, and look up their pictures and icons as they do: in this page's definition (issue 421).
  const giveBack = keepBeside(target);
  drawingWith(source, defineRegistered, page.name);
  giveBack();

  const id = options.language ?? source.manifest.defaultLanguage;
  // The reader's region, or else the one the definition writes for when a page is given none (0164).
  const locale = localeOf(id, options.region || source.manifest.defaultRegion);
  const language: Language = { id, words: ownValue(source.words, id) ?? {}, locale, formatters: source.formatters ?? {}, helpers: source.helpers ?? {} };
  const content = options.content !== undefined ? options.content : page.content === undefined ? undefined : ownValue(ownValue(source.content, page.content.key), id);
  for (const problem of contentProblems(page, options.content)) console.error(problem);
  const given = options.state ?? initialState(source.contract.state);
  const state = options.address === undefined ? given : stateForAddress(source, page.address, options.address, given);
  const data = options.data ?? {};
  const live: Live = { state, data, status: options.status ?? statusOf(page, data) };

  let held = mounted.get(target);
  // A visitor who was shown has left since this was drawn: all it held goes with them, typed words included, whatever
  // draws the page. Nothing of their data is carried into the new drawing.
  const left = departuresIn(state);
  if (held !== undefined && held.left !== left) {
    forgetPage(target);
    held = undefined;
  }
  const ours = held !== undefined && held.page === page.name && held.root.nodes().every(node => node.parentNode !== null && target.contains(node));
  // A page drawn into this element by someone else, such as a server, is known by its name, so what was typed on it is kept.
  const foreign = !ours && target.dataset.irPage === page.name ? (typed ?? keepTyped(target)) : undefined;

  const spoke = { language: target.getAttribute('lang'), locale: target.getAttribute('data-ir-locale') };
  setMark(target, 'lang', id);
  // The atoms that write a value on their own read it here, beside the language.
  setMark(target, 'data-ir-locale', locale === id ? undefined : locale);
  const regionMoved = spoke.locale !== target.getAttribute('data-ir-locale');
  setMark(target, 'dir', isRightToLeft(source, id) ? 'rtl' : 'ltr');
  setMark(target, 'data-ir-page', page.name);
  for (const name of PAGE_CLASSES) if (!target.classList.contains(name)) target.classList.add(name);
  // Drawn again as another page, the frame follows the page now shown.
  frame(target, page);

  if (ours && held !== undefined) {
    held.drawing.source = source;
    held.drawing.language = language;
    held.drawing.onAction = options.onAction;
    held.live = live;
    held.content = content;
    held.composition = page.composition;
    held.card = page;
    held.search = options.address;
    refresh(target, held);
    // No setting of an amount or a date changes with the language or the region, so the atoms that wrote one are asked.
    if (regionMoved || spoke.language !== id) redrawMoved(target);
  } else {
    // The behaviours of a page drawn here before let go of the page they were on.
    if (held !== undefined) {
      detachBehaviours(held.drawing.behaving);
      following.get(held.drawing)?.();
      // Taking its nodes off fires `blur`, and the old page must not be walked for it.
      mounted.delete(target);
      // Nothing of it is shown again, so what it had still to draw is left.
      held.drawing.gone = true;
    }
    // What a server drew is all there already, and what was typed on it goes back into fields that must be there.
    const inSteps = options.inSteps === true && foreign === undefined && startsAtTop();
    const mount = (adopt: ReturnType<typeof adoption>): Mounted => {
      const drawing: Drawing = { root: target, page: page.name, at: options.at ?? '', claims: new Map(), source, language, onAction: options.onAction, overlays: options.overlays ?? overlayStack(), made: 0, adoption: adopt, steps: inSteps ? steps() : undefined, drew };
      if (woke && adopt !== undefined) drawing.turns = [];
      follow(target, drawing);
      const fresh: Mounted = { left, page: page.name, drawing, root: { nodes: () => [], update: () => undefined }, live, content, composition: page.composition, card: page, search: options.address };
      try {
        return { ...fresh, root: drawingWith(source, () => group(page.composition ?? [], pageScope(fresh), drawing), page.name) };
      } catch (error) {
        giveUp(drawing);
        throw error;
      } finally {
        drawing.adoption = undefined;
      }
    };
    // A page a server drew is adopted: each piece takes the element the server made for it, so nothing is drawn again (issue 184).
    const adopt = foreign === undefined ? undefined : adoption(target);
    const look = adopt === undefined ? undefined : takeLook(target);
    if (adopt === undefined) dropLook(target);
    const first = whileTaking(() => mount(adopt), look, adopt?.holds);
    held = first.drawn;
    if (adopt?.done() === true) {
      // The server's columns, written as CSS until the browser could measure them, give way to the blocks' own.
      for (const block of target.querySelectorAll('[data-ir-server]')) block.removeAttribute('data-ir-server');
      // Saved HTML can be old, or changed on its way: what the drawer would not have put there goes.
      try {
        asDrawn(target, first.taken);
        arrange(target, held.root.nodes());
        // Drawn by a server that wrote for another region than this page is given.
        if (regionMoved) redrawMoved(target);
      } catch (error) {
        giveUp(held.drawing);
        throw error;
      }
    } else {
      look?.changes.end();
      if (adopt !== undefined) {
        // The server drew something else, such as an older definition: the page is drawn fresh, as before.
        detachBehaviours(held.drawing.behaving);
        following.get(held.drawing)?.();
        letGo(held.root.nodes());
        held = mount(undefined);
      }
      target.replaceChildren(...held.root.nodes());
    }
    mounted.set(target, held);
    if (foreign !== undefined) restoreTyped(target, foreign);
    const drawing = held.drawing;
    markWaiting(target, live.status);
    // Each behaviour says where it stands as it is first settled, and a walk for each one was most of a long page's first draw
    // (issue 445). So they are made as one: here, or in the next turn for a page a server drew, which shows it all already.
    drawing.walks = 'held';
    const later = woke && foreign !== undefined;
    try {
      settleBehaviours(drawing.behaving);
    } catch (error) {
      // Nothing would end the wait, and no local value would reach the page again.
      drawing.walks = undefined;
      throw error;
    }
    if (!later) endHold(drawing);
    pruneOverlays(drawing);
    // A window the reader opened before now becomes the stack's, and a press that was remembered is made (issue 410).
    const taken = (page: Element): boolean => mounted.has(page as HTMLElement);
    if (early === undefined) endEarly(taken);
    else early.handOver((id, opener) => drawing.overlays?.open(id, opener) === 'opened', taken);
    const started = drawing.steps;
    if (started?.waiting === true) {
      setMark(target, 'data-ir-drawing', '');
      const current = (): Mounted | undefined => (mounted.get(target)?.drawing === drawing && drawing.gone !== true ? mounted.get(target) : undefined);
      drawRest(started, () => drawing.made, () => {
        const there = current();
        if (there !== undefined) refresh(target, there);
        return there !== undefined;
      }, () => {
        drawing.steps = undefined;
        setMark(target, 'data-ir-drawing', undefined);
      });
    } else {
      drawing.steps = undefined;
      if (later) {
        setMark(target, 'data-ir-drawing', '');
        void nextTurn()
          .then(() => endHold(drawing))
          .finally(() => inTurns(drawing))
          .finally(() => void (mounted.get(target)?.drawing === drawing && setMark(target, 'data-ir-drawing', undefined)))
          .catch((error: unknown) => reportError(error));
      } else setMark(target, 'data-ir-drawing', undefined);
    }
  }

  moved?.(() => mounted.get(target)?.page === page.name);
  walkOnceHelped(target, held.drawing);

  let now = held;
  /** How many visitors had left when this handle was made, or last drew again: what it is told is about those since. */
  let mine = held.left;
  /** What a later drawing is made with: never what was handed to this one, which a handle would otherwise hold on to. */
  const { address: _address, data: _data, status: _status, state: _state, content: _content, ...again } = options;
  const ownContent = options.content === undefined ? {} : { content: options.content };
  /** Only a drawing that is on the page is brought up to date: the current one of the same page, or none. */
  const drawnNow = (): boolean => {
    const there = mounted.get(target);
    if (there !== undefined && there.page === page.name && there.left === mine) now = there;
    return there === now && now.left === mine;
  };
  /** Drawn from nothing when the visitor who was shown has left, with what is given now. */
  const redrawn = (next: ContractState, nextData: Readonly<Record<string, unknown>>, status: Readonly<Record<string, CallStatus>>): boolean => {
    const departures = departuresIn(next);
    if (departures === now.left) return false;
    // A state from before a visitor left, handed in late: nothing is taken from it.
    if (departures < now.left) return true;
    drawNow(target, { ...again, ...ownContent, state: next, data: nextData, status });
    now = mounted.get(target) ?? now;
    mine = now.left;
    return true;
  };
  return {
    page,
    update(next) {
      // With new state alone there is no telling whose the data is, so none is carried.
      if (!drawnNow() || Object.is(now.live.state, next) || redrawn(next, {}, statusOf(page, {}))) return;
      now.live = { ...now.live, state: next };
      refresh(target, now);
    },
    loaded(nextData, status, handed) {
      if (!drawnNow()) return;
      const state = handed ?? now.live.state;
      if (Object.is(now.live.data, nextData) && Object.is(now.live.status, status) && Object.is(now.live.state, state)) return;
      if (redrawn(state, nextData, status)) return;
      now.live = { state, data: nextData, status };
      refresh(target, now);
    },
  };
}

/**
 * The page's root says which of its calls are still on their way, as `data-ir-waiting="people notes"`, and drops it when
 * none is. Nothing is drawn from it: it is there so a test, a tool or a site's own code can wait for a page to fill in.
 */
function markWaiting(target: HTMLElement, status: Readonly<Record<string, CallStatus>>): void {
  const waiting = Object.keys(status).filter(name => ownValue(status, name) === 'pending');
  setMark(target, 'data-ir-waiting', waiting.length > 0 ? waiting.join(' ') : undefined);
}

/** Where each call on a page's card is, when no one said: `ready` once its data is there, `pending` until then. */
function statusOf(page: WebPageCard, data: Readonly<Record<string, unknown>>): Record<string, CallStatus> {
  return Object.fromEntries(Object.keys(page.data ?? {}).map(name => [name, Object.hasOwn(data, name) ? 'ready' : 'pending']));
}

/**
 * Draws a page from the definition into `target`, replacing what was there.
 *
 * It sets `lang` and `dir` on `target`, expands composites into coded blocks, fills every text
 * slot in the chosen language, and ties block events to named actions through `onAction`.
 * To follow shared state without drawing the page again, use `drawPage` and its `update`.
 */
export function renderPage(target: HTMLElement, options: RenderPageOptions): WebPageCard {
  return drawPage(target, options).page;
}
