import type { ActionRef, CompositionNode, MotionStep } from '@inregister/definition';
import { validate } from '@inregister/definition/schema';
import { blockTag, defineRegistered } from '../blocks/register.ts';
import { trackRun } from '../blocks/runs.ts';
import { defaultDefinition, drawingWith } from '../defaults.ts';
import type { WebCard, WebDefinition, WebPageCard } from '../definition.ts';
import { findPage, isRightToLeft } from '../lookup.ts';
import { initialState } from '../contract/store.ts';
import type { ContractState } from '../contract/store.ts';
import { CONTAINER_ATTRIBUTE } from '../responsive.ts';
import { bind, collect, dispatch, statePaths } from './bindings.ts';
import type { Binding } from './bindings.ts';
import { isBind, resolveText, resolveValue } from './resolve.ts';
import type { Language, Scope, SlotFill } from './resolve.ts';

/** A block raised an event, and the page asks for a named action. */
export interface ActionRequest {
  readonly action: string;
  readonly args: Readonly<Record<string, unknown>>;
  /** The element that raised the event. The contract layer reads nearby fields from here. */
  readonly origin: Element;
}

export interface RenderPageOptions {
  /** The page's name, such as `pricing-page`. Give this or `route`. */
  readonly page?: string;
  /** The page's route, such as `/pricing`. */
  readonly route?: string;
  /** Defaults to the definition's default language. */
  readonly language?: string;
  /**
   * The page's content, handed in by the app, for a page whose content comes from a real content system.
   * It is checked against the shape on the page's card. What does not fit is said on the console, and the page is still drawn.
   * Left out, the content is read from the definition, by language.
   */
  readonly content?: unknown;
  /** The page's data, by the names on its card. It comes from the contract layer. */
  readonly data?: Readonly<Record<string, unknown>>;
  /** Shared state, by the names in `contract/state.json`. Defaults to the starting state the contract describes. */
  readonly state?: Readonly<Record<string, unknown>>;
  /** Called when a block raises an event that the page ties to a named action. */
  readonly onAction?: (request: ActionRequest) => void | Promise<unknown>;
  /** Defaults to the definition set with `useDefinition`. */
  readonly definition?: WebDefinition;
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
  target.classList.remove(...FRAME_CLASSES, ...BACKDROP_CLASSES);
  if (full) target.classList.add(...FRAME_CLASSES);
  if (backdrop) target.classList.add(...BACKDROP_CLASSES);
  // A framed page, or one with its backdrop, paints the document behind it in its surface too, so nothing of another colour
  // shows past its edge or when the page is pulled past its end. The brand stylesheet reads this mark.
  if (full || backdrop) target.dataset.irCanvas = '';
  else delete target.dataset.irCanvas;
}

interface Drawing {
  /** The element the page is drawn into. */
  readonly root: HTMLElement;
  readonly source: WebDefinition;
  readonly language: Language;
  readonly onAction: ((request: ActionRequest) => void | Promise<unknown>) | undefined;
  /** Shared state as it is now. It changes after the page is drawn. */
  readonly state: () => ContractState;
}

function listen(nodes: readonly Node[], on: Readonly<Record<string, ActionRef>>, scope: Scope, drawing: Drawing, own: boolean): void {
  for (const [eventName, ref] of Object.entries(on)) {
    for (const node of nodes) {
      if (!(node instanceof Element)) continue;
      node.addEventListener(eventName, event => {
        // A coded block answers only its own event, not one that bubbled up from a block inside it.
        if (own && event.target !== node) return;
        const carried = event instanceof CustomEvent ? (event.detail as unknown) : undefined;
        // The page is not drawn again when state changes, so the state is read as it is now, not as it was when drawn.
        const withEvent: Scope = { ...scope, state: drawing.state(), event: carried };
        const args: Record<string, unknown> = {};
        for (const [name, value] of Object.entries(ref.args ?? {})) args[name] = resolveValue(value, withEvent);
        const origin = event.target instanceof Element ? event.target : node;
        rememberAsker(drawing.root, origin);
        // An action that runs for a while hands back its run, so a button can show that it is working until it ends.
        const run = drawing.onAction?.({ action: ref.action, args, origin });
        if (run instanceof Promise) trackRun(event, run);
      });
    }
  }
}

/**
 * Where keyboard focus goes back to after the page is drawn again.
 *
 * An action often changes shared state, and then the page is drawn again with new elements.
 * The control that asked for the action is gone, and focus with it. So the place of that control
 * is kept, as steps down from the page's root, and focus is put on whatever stands there afterwards.
 * This is also how focus returns to the button that opened a dialog once the dialog has closed:
 * a control inside a dialog is never remembered, so the opener stays remembered while the dialog is open.
 */
const askers = new WeakMap<HTMLElement, readonly number[]>();

const CAN_FOCUS = 'button, a[href], input, select, textarea, summary, [tabindex]';

function rememberAsker(root: HTMLElement, origin: Element): void {
  // Neither a control inside a dialog nor the dialog itself (when it says it has closed) takes the opener's place.
  if (!root.contains(origin) || origin.closest('dialog') !== null || origin.querySelector('dialog') !== null) return;
  const steps: number[] = [];
  for (let at: Element = origin; at !== root; ) {
    const parent = at.parentElement;
    if (parent === null) return;
    steps.unshift([...parent.children].indexOf(at));
    at = parent;
  }
  askers.set(root, steps);
}

function restoreFocus(root: HTMLElement): void {
  const steps = askers.get(root);
  const active = root.ownerDocument.activeElement;
  // Focus is only put back when it was lost. If a person has moved it somewhere, it stays there.
  if (steps === undefined || (active !== null && active !== root.ownerDocument.body)) return;
  // While a dialog is open the browser keeps focus inside it.
  if ([...root.querySelectorAll('dialog')].some(dialog => dialog.open)) return;
  let at: Element | undefined = root;
  for (const step of steps) at = at?.children[step];
  const control = at === undefined ? undefined : at.matches(CAN_FOCUS) ? at : at.querySelector(CAN_FOCUS);
  if (control instanceof HTMLElement) control.focus();
}

/** How a `<details>` was left: open or shut, and how it was told to start, so a choice is only kept for the same start. */
interface Opened {
  readonly open: boolean;
  readonly started: string | null;
}

/** Every `<details>` in or among these nodes, known by its summary words and its place among those with the same words. */
function detailsKeys(nodes: readonly Node[]): Map<string, HTMLDetailsElement> {
  const seen = new Map<string, number>();
  const keyed = new Map<string, HTMLDetailsElement>();
  const add = (details: HTMLDetailsElement): void => {
    const words = details.querySelector('summary')?.textContent ?? '';
    const nth = seen.get(words) ?? 0;
    seen.set(words, nth + 1);
    keyed.set(`${words}#${nth}`, details);
  };
  for (const node of nodes) {
    if (!(node instanceof Element)) continue;
    if (node.localName === 'details') add(node as HTMLDetailsElement);
    for (const inner of node.querySelectorAll('details')) add(inner);
  }
  return keyed;
}

/** The `open` prop only says how a disclosure starts. What a person did with it is kept the way typed values are. */
function keepOpen(nodes: readonly Node[]): ReadonlyMap<string, Opened> {
  const kept = new Map<string, Opened>();
  for (const [key, details] of detailsKeys(nodes)) {
    const host = details.closest('ir-disclosure');
    // A disclosure keeps the start the page gave it in `data-ir-started` once a person has changed its `open` setting.
    const started = host?.getAttribute('data-ir-started') ?? host?.getAttribute('open') ?? null;
    kept.set(key, { open: details.open, started: started === '' ? null : started });
  }
  return kept;
}

function restoreOpen(nodes: readonly Node[], kept: ReadonlyMap<string, Opened>): void {
  for (const [key, details] of detailsKeys(nodes)) {
    const was = kept.get(key);
    // If the page now tells it to start another way, that is a new request and it wins.
    if (was !== undefined && was.started === (details.closest('ir-disclosure')?.getAttribute('open') ?? null)) details.open = was.open;
  }
}

function drawNodes(nodes: readonly CompositionNode[], scope: Scope, drawing: Drawing): Node[] {
  return nodes.flatMap(node => drawNode(node, scope, drawing));
}

/**
 * Draws one node. A node whose `each` or `when` reads shared state, or a composite given shared state, is a region:
 * it is drawn between two markers, and when that state changes it is drawn again on its own. The rest of the page stays.
 */
function drawNode(node: CompositionNode, scope: Scope, drawing: Drawing): Node[] {
  const eachPaths = statePaths(node.each);
  if (eachPaths.length > 0) return drawRegion(eachPaths, scope, drawing, at => drawEach(node, at, drawing), node.leave);
  if (node.each !== undefined) return drawEach(node, scope, drawing);

  const card = node.use === undefined ? undefined : drawing.source.entries[node.use];
  const regionPaths = [...statePaths(node.when), ...(card?.kind === 'composition' ? statePaths([node.props, node.text]) : [])];
  if (regionPaths.length > 0) return drawRegion(regionPaths, scope, drawing, at => drawOne(node, at, drawing), node.leave);
  return drawOne(node, scope, drawing);
}

function drawEach(node: CompositionNode, scope: Scope, drawing: Drawing): Node[] {
  const list = node.each === undefined ? undefined : resolveValue(node.each, scope);
  if (!Array.isArray(list)) return [];
  const { each: _each, as: name = 'item', stagger, ...once } = node;
  return list.flatMap((item: unknown, index: number) => {
    const drawn = drawNode(once, { ...scope, vars: { ...scope.vars, [name]: item } }, drawing);
    if (stagger !== undefined && STEP.test(stagger)) for (const one of drawn) if (one instanceof HTMLElement) staggerOne(one, stagger, index);
    return drawn;
  });
}

/** A step name, the only thing that may go into a class name. */
const STEP = /^[a-z0-9][a-z0-9-]*$/;

/**
 * One item of a staggered `each`: it waits its place in the list times the brand's stagger step before its `enter` plays.
 * The wait is in `styles.css`, which counts no further than the eighth item, so a long list never keeps a person waiting.
 */
function staggerOne(element: HTMLElement, step: string, index: number): void {
  element.classList.add(`ir-stagger-${step}`);
  element.style.setProperty('--ir-index', String(index));
}

/** A part of the page drawn between two markers, so it can be drawn again on its own when the state it reads changes. */
function drawRegion(paths: readonly string[], scope: Scope, drawing: Drawing, draw: (scope: Scope) => Node[], leave?: MotionStep): Node[] {
  const start = document.createComment('');
  const end = document.createComment('');
  let inside: Binding[] = [];
  const drawInside = (at: Scope): Node[] => {
    const fresh: Binding[] = [];
    const nodes = collect(fresh, () => draw(at));
    inside = fresh;
    return nodes;
  };
  const first = drawInside(scope);
  bind({
    paths,
    inside: () => inside,
    update: state => {
      const parent = end.parentNode;
      if (parent === null) return;
      const old: ChildNode[] = [];
      for (let at = start.nextSibling; at !== null && at !== end; at = at.nextSibling) {
        // A block that is already going out is left to finish.
        if (!(at instanceof Element && at.hasAttribute('data-ir-leaving'))) old.push(at);
      }
      // A disclosure a person has opened stays open when its part is drawn again.
      const opened = keepOpen(old);
      for (const node of old) {
        if (leave !== undefined && leave !== 'none' && node instanceof Element && !lessMotion()) goOut(node, leave);
        else node.remove();
      }
      const fresh = drawInside({ ...scope, state });
      end.before(...fresh);
      restoreOpen(fresh, opened);
    },
  });
  return [start, ...first, end];
}

function drawOne(node: CompositionNode, scope: Scope, drawing: Drawing): Node[] {
  // While `when` is false, what the node says to draw otherwise is drawn in its place, in the same scope.
  if (node.when !== undefined && !resolveValue(node.when, scope)) return node.otherwise === undefined ? [] : drawNodes(node.otherwise, scope, drawing);

  if (node.outlet !== undefined) return scope.slots[node.outlet]?.() ?? [];

  if (node.use === undefined) return [];
  const card = drawing.source.entries[node.use];
  if (card === undefined) throw new Error(`The shared list has no entry named "${node.use}".`);

  const props: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(node.props ?? {})) props[name] = resolveValue(value, scope);
  const text: Record<string, string> = {};
  for (const [name, value] of Object.entries(node.text ?? {})) text[name] = resolveText(value, scope, drawing.language);

  // Slot content belongs to the scope it was written in, so it is closed over here.
  const slots: Record<string, SlotFill> = {};
  for (const [name, children] of Object.entries(node.slots ?? {})) slots[name] = () => drawNodes(children, scope, drawing);

  const drawn = card.kind === 'coded' ? [drawBlock(card, props, text, slots)] : drawComposite(card, props, text, slots, drawing);
  if (card.kind === 'coded') bindBlock(node, drawn[0], scope, drawing);
  if (node.on !== undefined) listen(drawn, node.on, scope, drawing, card.kind === 'coded');
  if (node.container !== undefined) markContainer(drawn, node.container);
  if (node.enter !== undefined && node.enter !== 'none') {
    for (const one of drawn) {
      if (!(one instanceof Element)) continue;
      one.setAttribute('data-ir-enter', node.enter);
      if (node.enterOn === 'view') waitForView(one);
    }
  }
  return drawn;
}

let viewWatch: IntersectionObserver | undefined;

/**
 * A node whose `enter` plays when it first comes into view waits, unseen, until it does (0040). Nothing waits for a person who
 * asked for less motion, or where the browser cannot tell what is in view (a server drawing the page): it is simply there.
 * `styles.css` holds the waiting look, and only while motion is allowed, so a page printed or seen without motion shows it.
 */
function waitForView(element: Element): void {
  if (typeof IntersectionObserver !== 'function' || lessMotion()) return;
  element.setAttribute('data-ir-enter-wait', '');
  viewWatch ??= new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.removeAttribute('data-ir-enter-wait');
      viewWatch?.unobserve(entry.target);
    }
  });
  viewWatch.observe(element);
}

/** Whether the person asked for less motion. Then a block arrives and goes at once. */
function lessMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * A block shown by `when` that is going away plays its `leave` step, and is taken out when it ends. It is out of reach
 * for the keyboard and for a screen reader while it goes, so nothing can be pressed on it.
 */
function goOut(element: Element, step: MotionStep): void {
  element.setAttribute('data-ir-leave', step);
  element.setAttribute('data-ir-leaving', '');
  element.setAttribute('inert', '');
  element.setAttribute('aria-hidden', 'true');
  const done = (): void => element.remove();
  element.addEventListener('animationend', done, { once: true });
  // A block that never plays the animation is still taken out.
  setTimeout(done, 800);
}

/** Sets one setting on a coded block's element, as the first drawing did. */
function setProp(element: Element, name: string, value: unknown): void {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') element.setAttribute(name, String(value));
  else if (value === undefined || value === null) element.removeAttribute(name);
  else Reflect.set(element, name, value);
}

/** Each setting and text slot of a coded block that reads shared state is kept up to date in place. The block stays. */
function bindBlock(node: CompositionNode, element: Node | undefined, scope: Scope, drawing: Drawing): void {
  if (!(element instanceof Element)) return;
  for (const [name, value] of Object.entries(node.props ?? {})) {
    const paths = statePaths(value);
    if (paths.length > 0) bind({ paths, update: state => setProp(element, name, resolveValue(value, { ...scope, state })) });
  }
  for (const [name, value] of Object.entries(node.text ?? {})) {
    const paths = statePaths(value);
    if (paths.length > 0) bind({ paths, update: state => element.setAttribute(name, resolveText(value, { ...scope, state }, drawing.language)) });
  }
}

/**
 * Makes what a node drew a size container, the way Tailwind's `@container` and `@container/name` do.
 * Blocks inside find it by its name, and any stylesheet can query it with `@container name (...)`.
 */
function markContainer(nodes: readonly Node[], container: string | true): void {
  for (const node of nodes) {
    if (!(node instanceof HTMLElement)) continue;
    node.setAttribute(CONTAINER_ATTRIBUTE, container === true ? '' : container);
    node.style.containerType = 'inline-size';
    node.style.containerName = container === true ? '' : container;
  }
}

function drawBlock(card: WebCard, props: Readonly<Record<string, unknown>>, text: Readonly<Record<string, string>>, slots: Readonly<Record<string, SlotFill>>): HTMLElement {
  const element = document.createElement(blockTag(card.name));
  for (const [name, value] of Object.entries(props)) setProp(element, name, value);
  // Words go in as attribute values. The block shows them with textContent, never as HTML.
  for (const [name, words] of Object.entries(text)) element.setAttribute(name, words);
  // A block with more than one slot needs to know which slot each block came from, so each is marked.
  const marked = (card.slots ?? []).length > 1;
  for (const name of card.slots ?? []) {
    const filled = slots[name]?.() ?? [];
    if (marked) for (const node of filled) if (node instanceof HTMLElement) node.dataset.irSlot = name;
    element.append(...filled);
  }
  return element;
}

function drawComposite(card: WebCard, props: Readonly<Record<string, unknown>>, text: Readonly<Record<string, string>>, slots: Readonly<Record<string, SlotFill>>, drawing: Drawing): Node[] {
  // A composite starts a fresh scope: its own props and text, and nothing from the page around it.
  // Shared state is left out on purpose: only a page reads it, and passes what is needed down as props.
  const inside: Scope = { props, text, content: undefined, data: {}, state: undefined, vars: {}, slots };
  return drawNodes(card.composition ?? [], inside, drawing);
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

/** What a person has typed, and where the cursor is, so a redraw of the same page can put it back. */
interface Typed {
  readonly values: ReadonlyMap<string, { readonly value: string; readonly checked: boolean | undefined }>;
  readonly focused: string | undefined;
  readonly opened: ReadonlyMap<string, Opened>;
}

/** A field is known by its name and its place among the fields with that name. */
type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function fieldKeys(target: HTMLElement): Map<string, Control> {
  const seen = new Map<string, number>();
  const keyed = new Map<string, Control>();
  for (const input of target.querySelectorAll<Control>('input[name], select[name], textarea[name]')) {
    const nth = seen.get(input.name) ?? 0;
    seen.set(input.name, nth + 1);
    keyed.set(`${input.name}#${nth}`, input);
  }
  return keyed;
}

function keepTyped(target: HTMLElement): Typed {
  const values = new Map<string, { value: string; checked: boolean | undefined }>();
  let focused: string | undefined;
  for (const [key, input] of fieldKeys(target)) {
    // A file control cannot be given its file back, so it is left alone.
    if (input instanceof HTMLInputElement && input.type === 'file') continue;
    values.set(key, { value: input.value, checked: input instanceof HTMLInputElement ? input.checked : undefined });
    if (input === target.ownerDocument.activeElement) focused = key;
  }
  return { values, focused, opened: keepOpen([target]) };
}

function restoreTyped(target: HTMLElement, typed: Typed): void {
  restoreOpen([target], typed.opened);
  for (const [key, input] of fieldKeys(target)) {
    const kept = typed.values.get(key);
    if (kept !== undefined) {
      input.value = kept.value;
      if (input instanceof HTMLInputElement && kept.checked !== undefined) input.checked = kept.checked;
    }
    if (key === typed.focused) input.focus();
  }
}

/** A page that has been drawn, and keeps itself up to date with shared state. */
export interface DrawnPage {
  readonly page: WebPageCard;
  /**
   * Brings the page up to date with new shared state. Only the places that read what changed are touched:
   * nothing is drawn again from the top, so nothing flickers, focus stays and what a person typed stays.
   */
  update(state: ContractState): void;
}

/**
 * Draws a page from the definition into `target`, replacing what was there, and gives a handle to keep it up to date.
 * Use `update` for new shared state. Draw again only for a new page, language, content or data.
 */
export function drawPage(target: HTMLElement, options: RenderPageOptions): DrawnPage {
  const bindings: Binding[] = [];
  let state: ContractState = {};
  const page = collect(bindings, () =>
    renderInto(target, options, initial => {
      state = initial;
      return () => state;
    }),
  );
  return {
    page,
    update(next) {
      const before = state;
      if (Object.is(before, next)) return;
      state = next;
      dispatch(bindings, before, next);
    },
  };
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

function renderInto(target: HTMLElement, options: RenderPageOptions, follow: (initial: ContractState) => () => ContractState): WebPageCard {
  const source = options.definition ?? defaultDefinition();
  // Blocks drawn here (icons, for one) read this definition, so a page is drawn with its own icons.
  return drawingWith(source, () => renderWith(source, target, options, follow));
}

function renderWith(source: WebDefinition, target: HTMLElement, options: RenderPageOptions, follow: (initial: ContractState) => () => ContractState): WebPageCard {
  const page = findPage(source, options);
  if (page === undefined) throw new Error(`No page matches ${JSON.stringify({ page: options.page, route: options.route })}.`);

  defineRegistered();

  const id = options.language ?? source.manifest.defaultLanguage;
  const language: Language = { id, words: source.words[id] ?? {} };
  const content = options.content !== undefined ? options.content : page.content === undefined ? undefined : source.content[page.content.key]?.[id];
  for (const problem of contentProblems(page, options.content)) console.error(problem);
  const state = options.state ?? initialState(source.contract.state);
  const scope: Scope = { props: {}, text: {}, content, data: options.data ?? {}, state, vars: {}, slots: {} };

  // Drawing the same page again (new language, new shared state) must not lose what a person typed.
  const typed = target.dataset.irPage === page.name ? keepTyped(target) : undefined;

  target.lang = id;
  target.dir = isRightToLeft(source, id) ? 'rtl' : 'ltr';
  target.dataset.irPage = page.name;
  target.classList.add(...PAGE_CLASSES);
  // Drawn again as another page, the frame follows the page now shown.
  frame(target, page);
  target.replaceChildren(...drawNodes(page.composition ?? [], scope, { root: target, source, language, onAction: options.onAction, state: follow(state) }));
  if (typed !== undefined) {
    restoreTyped(target, typed);
    restoreFocus(target);
  } else {
    askers.delete(target);
  }
  return page;
}
