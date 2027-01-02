/**
 * The one live, keyed runtime (0053, answers 5 and 8). A page is the top-level composition, and every node of it, a page's,
 * a composite's or one inside a slot, is drawn once as a **piece**: what the node has on the page now, and how to bring it up
 * to date in place. Nothing is drawn twice. When anything a page reads changes (shared state, data, a call's status, its
 * content, its language or its definition), the whole tree of pieces is walked again, and each piece touches only what is
 * now different: one attribute, one setting, one item of a list. So focus, what a person typed and what they opened stay.
 *
 * - A setting or a word is set again only when its value changed.
 * - A part shown by `when` keeps its elements while it stays shown. It is swapped for its `otherwise` only when `when` turns.
 * - A list keeps each item by its `key`. An item that stays keeps its elements, an item that moves is moved, and as few
 *   elements are moved as can be (the longest run already in order stays), so the focused one is rarely touched at all.
 * - A slot's content is drawn in the scope it was written in, and is brought up to date with it.
 *
 * No framework, no signals: a walk over a small tree is cheaper than the bookkeeping, and the same code draws on a server.
 */
import { constraintMessage } from '../contract/messages.ts';
import type { MessageFor } from '../contract/judge.ts';
import { keepScheme } from './part-scheme.ts';
import { ownValue } from '../own.ts';
import type { ActionRef, CompositionNode, MotionStep, OnRef, OnSteps } from '@inregister/definition';
import { drawEarly, holdDraws, type Turn } from '../blocks/early.ts';
import { FIRST_ROWS, held as longRows, loadWindowed } from '../blocks/windowed-load.ts';
import type { Rows, Strip } from '../blocks/windowed.ts';
import { arrange } from './arrange.ts';
import { AFLOAT } from '../blocks/floats.ts';
import { noteMade } from './adopt.ts';
import { tookAtom, tookElement, tookPlace, wrote, wroteBehaved } from './as-drawn.ts';
import type { Adoption } from './adopt.ts';
import { blockTag } from '../blocks/register.ts';
import { worked } from '../contract/outcome.ts';
import type { OverlayStack } from '../contract/overlays.ts';
import { raisedIn } from '@inregister/definition/raised';
import { answerOwn, localFrame, onStack, raisedBy, rootOverlay, stackKey } from './local.ts';
import { claimId } from '../handles.ts';
import { trackRun } from '../blocks/runs.ts';
import type { WebDefinition } from '../definition.ts';
import { CONTAINER_ATTRIBUTE } from '../responsive.ts';
import { adoptInstalled, stylesheetReady } from '../stylesheet.ts';
import { livePaths, pathsIn, reads } from './bindings.ts';
import { helpersIn, loadHelpers } from '../helpers.ts';
import { behaving, host, itemKeys, notePart } from './behave.ts';
import type { Behaving, Host } from './behave.ts';
import { followPress, followSaid } from './put-back.ts';
import type { TurnsOver } from './put-back.ts';
import { handleDepths, handleIdIn, isBind, reachOf, resolveText, resolveValue, settingsOf, withVariant } from './resolve.ts';
import { holdsHanded } from '../blocks/base.ts';
import { pagePlace } from './places.ts';
import { timings } from './timing.ts';
import { addresses } from './keep-focus.ts';
import type { Way } from './keep-focus.ts';
import { leaveOut, within } from './steps.ts';
import type { Steps } from './steps.ts';
import type { Language, LocalFrame, Scope, SlotFill } from './resolve.ts';

/** A block raised an event, and the page asks for a named action. */
export interface ActionRequest {
  readonly action: string;
  readonly args: Readonly<Record<string, unknown>>;
  /** The element that raised the event. The contract layer reads nearby fields from here. */
  readonly origin: Element;
  /** Works `args` out again from the page as it is now. See `RunRequest.again`. */
  readonly again?: () => Readonly<Record<string, unknown>> | undefined;
  /** The words for a constraint that is not met, in the page's language and region (0125). */
  readonly messageFor?: MessageFor;
}

/** What every piece of one drawn page reads as it is now. The page drawer changes it, and walks the tree again. */
export interface Drawing {
  /** Replacements that took focus away, so going back returns it (issue 375). */
  ways?: Way[];
  /** The element the page is drawn into. */
  readonly root: HTMLElement;
  /** The name of the page drawn. */
  readonly page: string;
  /** Where the place of every part starts: the id of a block that shares its page with others (0149), or nothing. */
  readonly at: string;
  /** The id each named part of this page holds (0053), with the element that holds it. */
  readonly claims: Map<string, Node>;
  source: WebDefinition;
  language: Language;
  onAction: ((request: ActionRequest) => void | Promise<unknown>) | undefined;
  /** The behaviours on this page's atoms (0053), made when the first one is attached. */
  behaving?: Behaving;
  /** The overlay stack (0053): the one owner of which overlays are open. */
  overlays?: OverlayStack;
  /** The page was taken off: nothing more of an event begun on it is carried out. */
  gone?: boolean;
  /** The drawing failed before its page was there. The next one may take over the same elements, so this one answers nothing on them. */
  failed?: boolean;
  /** Walks the whole page again, as a change to shared state does. A local value that changes asks for it (0053). */
  refresh?: () => void;
  /**
   * While the page is first drawn, its behaviours and fields each say where they stand, and each may set a local value. The walks
   * they ask for wait and are made as one (issue 445): `held` while they wait, `asked` once one has been asked for.
   */
  walks?: 'held' | 'asked' | undefined;
  /** The helpers' code it waits for, to be walked again with (0284). */
  helpers?: Promise<boolean> | undefined;
  /** Makes a walk that waits, now. */
  catchUp?: () => void;
  /** How many elements this drawing has made, in order. A server writes each one's place in the HTML (issue 184). */
  made: number;
  /** While the page is first made over HTML a server drew: the server's elements, taken in the order they were made (issue 184). */
  adoption?: Adoption | undefined;
  /** While a long page is drawn in steps: how far this step goes (0121). */
  steps?: Steps | undefined;
  /** While a page a server drew wakes: the draws of its slow blocks, each for a turn of its own once the page is taken over. */
  turns?: Turn[] | undefined;
  /** Some list on this page mounts only the rows near what is seen (0213), so what atoms hold is told where it stands. */
  windowed?: boolean;
  /** While a block that places what it holds is brought up to date: the nodes that went, taken out once it has (issue 362). */
  leaving?: Node[] | undefined;
  /** Told what each node drew and the scope it was drawn in, once, as it is made. A server marks the page with it (issue 410). */
  readonly drew?: Drew | undefined;
}

export type Drew = (drawn: readonly Node[], node: CompositionNode, scope: Scope) => void;

/** Takes off the overlay stack every overlay a piece took off the page. */
export function pruneOverlays(drawing: Drawing): void {
  drawing.overlays?.prune(element => !stillOn(element));
}

/** One drawn node: the nodes it has on the page now, in order, and how to bring them up to date. */
export interface Piece {
  nodes(): Node[];
  /** Brings it up to date with the node as written now, in the scope it sits in now. False when it has become another kind of thing. */
  update(node: CompositionNode, scope: Scope): boolean;
}

/** What a piece is made of, without the check of its kind. */
interface Body {
  nodes(): Node[];
  update(node: CompositionNode, scope: Scope): void;
}

/**
 * The order a node is read in, as the page has always read it: a part boundary, then a wait for the page's calls, then
 * `each`, then `when`, then what it draws. A piece is made at one stage, and makes its inside at the next.
 */
type Stage = 0 | 1 | 2 | 3 | 4;

/** What a node is at a stage. Two nodes of the same kind at the same place are the same piece, brought up to date. */
function kindAt(node: CompositionNode, scope: Scope, drawing: Drawing, stage: Stage): string {
  if (stage <= 0 && node.part === true) return 'part';
  if (stage <= 1 && scope.status !== undefined && readsData(node)) return 'wait';
  if (stage <= 2 && node.each !== undefined) return 'each';
  if (stage <= 3 && node.when !== undefined) return 'when';
  if (node.outlet !== undefined) return 'outlet';
  if (node.use === undefined) return 'none';
  const card = ownValue(drawing.source.entries, node.use);
  if (card === undefined) throw new Error(`The shared list has no entry named "${node.use}".`);
  return `${card.kind}:${node.use}`;
}

/** Makes the piece for a node, from a stage on. */
export function make(node: CompositionNode, scope: Scope, drawing: Drawing, stage: Stage = 0): Piece {
  const kind = kindAt(node, scope, drawing, stage);
  const body = bodyFor(kind, node, scope, drawing);
  return {
    nodes: () => body.nodes(),
    update(next, at) {
      if (kindAt(next, at, drawing, stage) !== kind) return false;
      body.update(next, at);
      return true;
    },
  };
}

function bodyFor(kind: string, node: CompositionNode, scope: Scope, drawing: Drawing): Body {
  if (kind === 'part') return part(node, scope, drawing);
  if (kind === 'wait') return gate(node, scope, drawing, (at, where) => (waitsFor(at, where).length > 0 ? 'wait' : 'go'), (shown, at, where) => (shown === 'wait' ? NOTHING : held(at, where, drawing, 2)));
  if (kind === 'each') return each(node, scope, drawing);
  if (kind === 'when' && node.keepmounted === true) return kept(node, scope, drawing);
  if (kind === 'when') {
    // While `when` is false, what the node says to draw otherwise is drawn in its place, in the same scope.
    return gate(node, scope, drawing, (at, where) => (resolveValue(at.when, where) ? 'yes' : 'no'), (shown, at, where) => (shown === 'yes' ? held(at, where, drawing, 4) : otherwise(at, where, drawing)));
  }
  if (kind === 'outlet') return outlet(node, scope, drawing);
  if (kind === 'none') return NOTHING;
  return kind.startsWith('coded:') ? coded(node, scope, drawing) : composite(node, scope, drawing);
}

/** The piece already there when it is still the same kind of thing, brought up to date. Otherwise a new one in its place. */
function reuse(old: Piece | undefined, node: CompositionNode, scope: Scope, drawing: Drawing, stage: Stage = 0): Piece {
  if (old?.update(node, scope) === true) return old;
  if (old !== undefined) drop(drawing, old.nodes());
  return stage === 0 ? makeOrLeave(node, scope, drawing) : make(node, scope, drawing, stage);
}

/** A part left for a later step of a long page (0121): it draws nothing, and the next walk makes it in its place. */
const LATER: Piece = { nodes: () => [], update: () => false };

const makeOrLeave = (node: CompositionNode, scope: Scope, drawing: Drawing): Piece => (leaveOut(drawing.steps, drawing.made) ? LATER : make(node, scope, drawing));

/** A list of nodes as written, such as a slot or a composite's composition. Each keeps its place, and its piece. */
export interface Group {
  nodes(): Node[];
  update(nodes: readonly CompositionNode[], scope: Scope): void;
}

export function group(nodes: readonly CompositionNode[], scope: Scope, drawing: Drawing): Group {
  // Each node's place in the page tree is the list's place and its index (0053).
  const placed = (at: Scope, index: number): Scope => ({ ...at, place: `${at.place ?? ''}.${index}` });
  let pieces = nodes.map((node, index) => makeOrLeave(node, placed(scope, index), drawing));
  const update = (next: readonly CompositionNode[], at: Scope): void => {
    const kept = next.map((node, index) => reuse(pieces[index], node, placed(at, index), drawing));
    for (const gone of pieces.slice(next.length)) drop(drawing, gone.nodes());
    pieces = kept;
  };
  return { nodes: () => pieces.flatMap(piece => piece.nodes()), update };
}

/**
 * A node shown one of two ways: while it waits for a call or not, or as itself or its `otherwise`. The way it is shown keeps its
 * piece while it stays the same; when it turns, the old one plays the node's `leave` and the new one is made.
 */
function gate(node: CompositionNode, scope: Scope, drawing: Drawing, test: (node: CompositionNode, scope: Scope) => string, branch: (name: string, node: CompositionNode, scope: Scope) => Body): Body {
  let shown = test(node, scope);
  let inside = branch(shown, node, scope);
  return {
    nodes: () => inside.nodes(),
    update(next, at) {
      const now = test(next, at);
      if (now === shown) {
        inside.update(next, at);
        return;
      }
      drop(drawing, inside.nodes(), next.leave);
      shown = now;
      inside = branch(now, next, at);
    },
  };
}

/**
 * A node with `when` and `keepmounted` (0201): drawn once and kept. While `when` is false its elements are marked away, so they
 * are neither seen nor reached, and what was typed in them stays. It plays `leave` as it goes, and `enter` again as it comes
 * back, since an element the browser shows again starts its animation over.
 */
function kept(node: CompositionNode, scope: Scope, drawing: Drawing): Body {
  const inside = held(node, scope, drawing, 4);
  let shown = Boolean(resolveValue(node.when, scope));
  const away = (next: CompositionNode, now: boolean, moving: boolean): void => {
    for (const one of inside.nodes()) {
      if (!(one instanceof Element)) continue;
      if (now) {
        for (const name of ['data-ir-away', 'data-ir-leave', 'data-ir-leaving', 'inert', 'aria-hidden']) one.removeAttribute(name);
        continue;
      }
      const gone = (): void => {
        if (shown) return;
        one.removeAttribute('data-ir-leave');
        one.removeAttribute('data-ir-leaving');
        one.setAttribute('data-ir-away', '');
      };
      one.setAttribute('inert', '');
      wrote(one, 'inert', 'data-ir-away');
      if (!moving || next.leave === undefined || next.leave === 'none' || lessMotion()) {
        gone();
        continue;
      }
      one.setAttribute('aria-hidden', 'true');
      one.setAttribute('data-ir-leaving', '');
      one.setAttribute('data-ir-leave', next.leave);
      one.addEventListener('animationend', gone, { once: true });
      // One that never plays the animation still goes.
      setTimeout(gone, LEAVE_AT_MOST);
    }
  };
  if (!shown) away(node, false, false);
  return {
    nodes: () => inside.nodes(),
    update(next, at) {
      inside.update(next, at);
      const now = Boolean(resolveValue(next.when, at));
      const turned = now !== shown;
      shown = now;
      // Told again while hidden, since what is inside may have drawn new elements.
      if (turned) away(next, now, true);
      else if (!now) away(next, false, false);
    },
  };
}

/** The longest a leaving part is waited for: the longest wait, then the slowest pace, with room over (0201). */
const LEAVE_AT_MOST = 2500;

/** The node itself, from a stage on, kept as one piece while it stays the same kind of thing. */
function held(node: CompositionNode, scope: Scope, drawing: Drawing, stage: Stage): Body {
  let piece = make(node, scope, drawing, stage);
  return {
    nodes: () => piece.nodes(),
    update(next, at) {
      piece = reuse(piece, next, at, drawing, stage);
    },
  };
}

/** What a node draws while its `when` is false. */
function otherwise(node: CompositionNode, scope: Scope, drawing: Drawing): Body {
  const placed = (at: Scope): Scope => ({ ...at, place: `${at.place ?? ''}.otherwise` });
  const inside = group(node.otherwise ?? [], placed(scope), drawing);
  return { nodes: () => inside.nodes(), update: (next, at) => inside.update(next.otherwise ?? [], placed(at)) };
}

const NOTHING: Body = { nodes: () => [], update: () => undefined };

/**
 * A repeated node: one piece per item, kept by the item's key (IR144 asks every list for one). An item that stays is brought
 * up to date, a new one is made, and one that went plays the node's `leave`. Without a key, an item is known by its place.
 */
function each(node: CompositionNode, scope: Scope, drawing: Drawing): Body {
  let items = new Map<string, Piece>();
  // Long rows (0213): only the rows near what is seen are mounted. Nothing is made for a list that does not ask.
  const long = node.window !== undefined && node.window !== false;
  let strip: Strip | undefined;
  if (long) drawing.windowed = true;
  let known: { readonly list: unknown; readonly ids: readonly { base: string; id: string }[]; readonly at: ReadonlyMap<string, number> } | undefined;
  const draw = (at: CompositionNode, where: Scope): void => {
    const list = resolveValue(at.each, where);
    const { each: _each, as: name = 'item', key, stagger, window: asked, ...once } = at;
    const next = new Map<string, Piece>();
    const all: readonly unknown[] = Array.isArray(list) ? list : [];
    const scoped = (index: number): Scope => ({ ...where, vars: { ...where.vars, [name]: all[index] } });
    const counted = new Map<string, number>();
    const identify = (index: number, named: Scope): { base: string; id: string } => {
      const found = key === undefined ? undefined : resolveValue(key, named);
      const base = typeof found === 'string' || typeof found === 'number' ? String(found) : `#${index}`;
      // Two items with the same key are still two items: the second is known by its key and how many came before it.
      const seen = counted.get(base) ?? 0;
      counted.set(base, seen + 1);
      return { base, id: seen === 0 ? base : `${base}~${seen}` };
    };
    // Until the code for long rows is here, the first rows stand for them.
    if (long && strip === undefined) {
      if (longRows.windowed !== undefined) strip = new longRows.windowed.Strip(() => drawing.refresh?.());
      else loadWindowed(() => drawing.refresh?.());
    }
    let mounted: readonly number[] | undefined = long ? all.slice(0, FIRST_ROWS).map((_, index) => index) : undefined;
    if (strip !== undefined) {
      // Every key is read once for each list handed over, not on each drawing as a person scrolls.
      if (known?.list !== list) {
        const ids = all.map((_, index) => identify(index, scoped(index)));
        known = { list, ids, at: new Map(ids.map((one, index) => [one.id, index])) };
        strip.forget();
      }
      const current = typeof asked === 'object' && asked.current !== undefined ? resolveValue(asked.current, where) : undefined;
      const chosen = (Array.isArray(current) ? current : [current]).flatMap(one => {
        const found = typeof one === 'string' || typeof one === 'number' ? known!.at.get(String(one)) : undefined;
        return found === undefined ? [] : [found];
      });
      mounted = strip.pick(all.length, chosen);
    }
    (mounted ?? all.map((_, index) => index)).forEach(index => {
      const named = scoped(index);
      const { base, id } = known === undefined ? identify(index, named) : known.ids[index]!;
      // A part the list repeats is addressed by its item's key, so it keeps its ids when the list reorders (0053).
      const inner: Scope = { ...named, repeat: [...(where.repeat ?? []), base.startsWith('#') ? index : id] };
      const old = items.get(id);
      let piece = old?.update(once, inner) === true ? old : undefined;
      if (piece === undefined) {
        if (old !== undefined) drop(drawing, old.nodes());
        piece = make(once, inner, drawing);
        if (stagger !== undefined && STEP.test(stagger)) for (const one of piece.nodes()) if (one instanceof HTMLElement) staggerOne(one, stagger, index);
      }
      next.set(id, piece);
      // A behaviour over the list knows each item by its key, so it can keep its ARIA true when the list changes (0053).
      if (key !== undefined) for (const one of piece.nodes()) itemKeys.set(one, id);
    });
    for (const [id, piece] of items) if (!next.has(id)) drop(drawing, piece.nodes(), long ? undefined : at.leave);
    items = next;
    const picking = strip;
    if (picking !== undefined && mounted !== undefined) {
      const words = typeof asked === 'object' ? asked.words : undefined;
      const rows: Rows = {
        count: all.length,
        words: index => wordsOf(words === undefined ? all[index] : resolveValue(words, scoped(index))),
        reveal(index) {
          picking.asked = index;
          drawing.refresh?.();
          const found = items.get(known?.ids[index]?.id ?? '')?.nodes()[0];
          return found instanceof HTMLElement ? found : undefined;
        },
      };
      picking.hold(mounted.map(index => ({ index, nodes: items.get(known!.ids[index]!.id)?.nodes() ?? [] })), rows);
    }
  };
  draw(node, scope);
  return { nodes: () => [...items.values()].flatMap(piece => piece.nodes()), update: draw };
}

/** The words typing looks for in a row: what the node says, or the item's own words, label or name. */
function wordsOf(item: unknown): string {
  if (typeof item === 'string' || typeof item === 'number') return String(item);
  const named = item as { readonly label?: unknown; readonly name?: unknown } | null | undefined;
  const found = named?.label ?? named?.name;
  return typeof found === 'string' ? found : '';
}

/** Where the enclosing composite's slot content goes. It is drawn, and kept up to date, in the scope it was written in. */
function outlet(node: CompositionNode, scope: Scope, drawing: Drawing): Body {
  const fill = (where: Scope): SlotFill => {
    const slot = ownValue(where.slots, node.outlet ?? '');
    // An outlet that picks draws only the blocks the page keyed to this item (0057).
    const picked = node.pick === undefined ? undefined : resolveValue(node.pick, where);
    const given = slot === undefined || node.pick === undefined ? slot : { ...slot, nodes: slot.nodes.filter(one => typeof one.key === 'string' && one.key === String(picked)) };
    if (given === undefined) return { nodes: [], scope: where };
    // An outlet a list of the composition repeats draws the slot once for each item. Each copy is its own part, so the
    // parts it names take the keys of those items into their address: one set of ids per item, kept when the list reorders.
    const handles = given.scope.handles;
    const copy = (where.repeat ?? []).map(step => `[${step}]`).join('');
    return copy === '' || handles === undefined ? given : { ...given, scope: { ...given.scope, handles: { ...handles, place: `${handles.place}@${where.place ?? ''}${copy}` } } };
  };
  // An outlet the page itself writes, with nothing handed to it, is a place for the site's own content (0106).
  if (scope.handles?.composition === drawing.page && ownValue(scope.slots, node.outlet ?? '') === undefined) return place(node.outlet ?? '', drawing);
  const first = fill(scope);
  const inside = group(first.nodes, first.scope, drawing);
  return {
    nodes: () => inside.nodes(),
    update(_, at) {
      const now = fill(at);
      inside.update(now.nodes, now.scope);
    },
  };
}

/** The place a page keeps for the site's own content (0106). It is drawn once and left alone. */
function place(name: string, drawing: Drawing): Body {
  const element = pagePlace(drawing.root, name, drawing.adoption?.take('div'));
  tookPlace(element);
  noteMade(drawing, element);
  return { nodes: () => [element], update: () => undefined };
}

/**
 * A node marked `"part": true` (0051): what it draws goes inside a shadow root on an element of its own, which adopts the
 * page's one shared blocks and brand stylesheets, so the part is kept apart from the page's CSS. The element takes no room of
 * its own (`display: contents`), so the part sits in the layout as the node would. Where no shared sheet is installed and the
 * page links none, as on a server, what it draws stays in the light DOM inside the element: the fallback 0051 names.
 */
function part(node: CompositionNode, scope: Scope, drawing: Drawing): Body {
  const strip = ({ part: _part, ...inner }: CompositionNode): CompositionNode => inner;
  // Over a server's page, its part is adopted with what it holds: in its shadow root when the server wrote one (issue 184).
  const adopted = drawing.adoption?.take('div');
  const host = adopted ?? document.createElement('div');
  noteMade(drawing, host);
  if (adopted === undefined) {
    host.setAttribute('data-ir-part', '');
    host.style.display = 'contents';
  }
  keepScheme(host);
  let inside = make(strip(node), scope, drawing, 1);
  const holder: ParentNode = adopted !== undefined ? (host.shadowRoot ?? host) : typeof host.attachShadow === 'function' && stylesheetReady() ? host.attachShadow({ mode: 'open' }) : host;
  if (holder !== host && (adopted === undefined || stylesheetReady())) adoptInstalled(holder as ShadowRoot);
  if (adopted !== undefined) tookElement(host, holder);
  if (adopted === undefined) holder.append(...inside.nodes());
  else arrange(holder, inside.nodes());
  return {
    nodes: () => [host],
    update(next, at) {
      inside = reuse(inside, strip(next), at, drawing, 1);
      arrange(holder, inside.nodes());
    },
  };
}

/**
 * Hears the node's `on` events on these elements, once each. The handler reads the node and its scope as they are now.
 * `self` is the composition copy a composite's node draws: of the events compositions raise (0053), it hears only that copy's.
 */
function hearer(current: () => { node: CompositionNode; scope: Scope }, drawing: Drawing, own: boolean, self?: () => LocalFrame, raises?: () => ReadonlySet<string>): (elements: readonly Node[]) => void {
  const heard = new WeakMap<Node, Set<string>>();
  const time = timings();
  return elements => {
    for (const eventName of Object.keys(current().node.on ?? {})) {
      for (const element of elements) {
        if (!(element instanceof Element)) continue;
        const names = heard.get(element) ?? new Set<string>();
        heard.set(element, names);
        if (names.has(eventName)) continue;
        names.add(eventName);
        element.addEventListener(eventName, event => {
          if (drawing.failed === true) return;
          // What the page last handed this node may be out of date while a walk waits, so what reads it has the walk made first.
          if (drawing.walks === 'asked' && readsHanded(ownValue(current().node.on, eventName), current().scope.vars)) drawing.catchUp?.();
          const { node, scope } = current();
          const written = ownValue(node.on, eventName);
          // A coded block answers only its own event, not one that bubbled up from a block inside it.
          if (written === undefined || (own && event.target !== element)) return;
          // A page hears what a block or a behaviour raised, never the browser's own event of the same name, such as the
          // `search` or `change` of a field inside: every raised event is a CustomEvent, and none of the browser's is.
          if (!(event instanceof CustomEvent)) return;
          // An event a composition raised is heard only by the page that placed that copy of it. A name the composition
          // raises is heard from that raise alone, not also from a block inside it that names an event the same (0092).
          const raiser = raisedBy.get(event);
          if (raiser !== undefined ? own || raiser !== self?.() : raises?.().has(eventName) === true) return;
          const withEvent: Scope = { ...scope, event: event.detail as unknown };
          const origin = event.target instanceof Element ? event.target : element;
          // An action that runs for a while hands back its run, so a button can show that it is working until it ends.
          // For a press that has to wait (0075): the same event, read against the page as it is by then.
          const shown = JSON.stringify(settingsOf(node, scope));
          const later = (): Scope | undefined => {
            const fresh = current();
            if (!origin.isConnected) return undefined;
            // A list or group the event hands on was built from what the control showed. If that changed, it is not used.
            if (carriesMany(withEvent.event) && JSON.stringify(settingsOf(fresh.node, fresh.scope)) !== shown) return undefined;
            return { ...fresh.scope, event: withEvent.event, ...(scope.local === undefined ? {} : { local: scope.local }) };
          };
          const steps = stepsOf(written);
          /** The page as it is when a step that waited acts, or nothing once the block or its page has gone (0134). */
          const byThen = (): Scope | undefined => {
            if (drawing.gone === true || !origin.isConnected || !stillOn(origin)) return undefined;
            if (drawing.walks === 'asked' && readsHanded(written, scope.vars)) drawing.catchUp?.();
            return { ...current().scope, event: withEvent.event, ...(scope.local === undefined ? {} : { local: scope.local }) };
          };
          const now = (ref: OnRef): boolean =>
            time(`${eventName} ${steps.indexOf(ref)}`, ref, () => {
              const from = byThen();
              if (from !== undefined) void runSteps([ref], from, origin, drawing, byThen);
            });
          const run = runSteps(steps, withEvent, origin, drawing, later, now);
          if (run === undefined) return;
          // First, so a control shows the right state before it stops being held.
          if (raiser === undefined) followPress(event, run, () => drawing.gone === true);
          trackRun(event, run);
        });
      }
    }
  };
}

/** Whether the steps of an event read anything but the event itself and the composition's own values, which are always as they are now. */
const readsHanded = (written: OnSteps | undefined, vars: Scope['vars']): boolean =>
  written !== undefined && pathsIn(written, path => Object.hasOwn(vars, path.split('.')[0] ?? '') || (!path.startsWith('event.') && !path.startsWith('local.'))).length > 0;

/** Does an event carry a list, such as everything ticked in a group? */
const carriesMany = (event: unknown): boolean => typeof event === 'object' && event !== null && Object.values(event).some(Array.isArray);

/** The steps of one event, in order. Written here, not imported, so the page drawer pulls in nothing that reads files. */
const stepsOf = (written: OnSteps): readonly OnRef[] => (Array.isArray(written) ? written : [written as OnRef]);

const isAction = (ref: OnRef): ref is ActionRef => typeof (ref as Partial<ActionRef>).action === 'string';

/**
 * Runs the steps of one event in the order written. Setting a local value, raising the composition's event and asking the
 * overlay stack stay in the page (0053) and happen at once. An action that hands back a run is waited for: the steps after it
 * run once it has worked, and not at all if it did not, so `["team.save", { "close": "edit" }]` closes only what was saved.
 * The contract layer answers a failure and does not throw it, so what the run came to is read (`worked`, 0093).
 * Each step reads the page as it is when it runs, so a raise after a set carries the new value. The whole run is handed back,
 * with what the page started for each raise (issue 368), and says whether every action in it worked. An event no one ties to
 * an action has nothing to hand back. `now` says of each step whether it acts now (0134): one that waits, or has had its one
 * time, is passed over here, and the steps after it do not wait for it.
 */
function runSteps(steps: readonly OnRef[], scope: Scope, origin: Element, drawing: Drawing, later?: () => Scope | undefined, now?: (ref: OnRef) => boolean): Promise<boolean> | undefined {
  // A raise does not hold up the steps after it, but the press that asked for it waits for what it started.
  const raised: Promise<boolean>[] = [];
  const whole = (run?: Promise<boolean>): Promise<boolean> | undefined => (raised.length === 0 ? run : Promise.all(run === undefined ? raised : [...raised, run]).then(ends => ends.every(Boolean)));
  for (const [index, ref] of steps.entries()) {
    if (now?.(ref) === false) continue;
    // A step is never taken with nothing in the place of a helper: it waits for the helper's code (0284).
    const coming = loadHelpers(helpersIn(ref, drawing.language.helpers));
    if (coming !== undefined) return whole(coming.then(() => drawing.gone !== true && (runSteps(steps.slice(index), scope, origin, drawing, later, now) ?? true)));
    if (!isAction(ref)) {
      const run = answerOwn(ref, scope, drawing.overlays);
      if (run !== undefined) raised.push(run);
      continue;
    }
    const work = (from: Scope): Record<string, unknown> => Object.fromEntries(Object.entries(ref.args ?? {}).map(([name, value]) => [name, resolveValue(value, from)]));
    const again = later === undefined ? undefined : (): Record<string, unknown> | undefined => {
      const from = later();
      return from === undefined ? undefined : work(from);
    };
    const run = drawing.onAction?.({ action: ref.action, args: work(scope), origin, ...(again === undefined ? {} : { again }), messageFor: (name, constraint) => constraintMessage(name, constraint, { words: drawing.language.words, locale: drawing.language.locale ?? drawing.language.id }) });
    if (!(run instanceof Promise)) continue;
    const rest = steps.slice(index + 1);
    // A failed action already says so where it runs; the steps after it are simply not taken.
    return whole(run.then(outcome => worked(outcome) && (rest.length === 0 || (drawing.gone !== true && (runSteps(rest, scope, origin, drawing, later, now) ?? true)))).catch((error: unknown) => {
      // The contract layer answers a failure as an outcome. What reaches here is a host's own `onAction`, or a later step.
      console.warn(`InRegisterAi: the action "${ref.action}" failed:`, error);
      return false;
    }));
  }
  return whole();
}

/** A node's place in the page tree, with the key of each list that repeats it (0053). */
const addressOf = (scope: Scope): string => `${scope.place ?? ''}|${(scope.repeat ?? []).join('/')}`;

/** A coded block: one element, made once. Its settings and words are set again when they change, and its slots kept up to date. */
function coded(node: CompositionNode, scope: Scope, drawing: Drawing): Body {
  let now = { node, scope };
  // Over a server's page, the block the server drew here is adopted, with what it holds (issue 184).
  const tag = blockTag(node.use ?? '');
  const adopted = drawing.adoption?.take(tag);
  const element = adopted ?? document.createElement(tag);
  noteMade(drawing, element);
  const settings = new Map<string, unknown>();
  const words = new Map<string, string>();
  const slots = new Map<string, Group>();
  const cardSlots = (): readonly string[] => ownValue(drawing.source.entries, now.node.use ?? '')?.slots ?? [];
  /** An overlay with a handle is on the overlay stack, which says whether it is open (0053). */
  let stacked: ReturnType<typeof onStack> | undefined;
  // A control that turns itself over holds what was pressed, not what was last written to it. Bound to a local value, whose
  // owner is here to be asked at once, it is shown the value again on the next walk (0053). Data is left to 0093, since a
  // save may still be out.
  const written = ownValue(node.props, (element as Partial<TurnsOver>).turns ?? '');
  const owned = reads(written, 'local.') ? (element as unknown as TurnsOver).turns : undefined;
  let turned = false;
  if (owned !== undefined) {
    element.addEventListener('change', event => {
      if (event.target !== element) return;
      turned = true;
      // Setting a local value to what it already holds then walks the page too.
      if (now.scope.local !== undefined) now.scope.local.stale = true;
    });
  }
  const sync = (): void => {
    const props = settingsOf(now.node, now.scope);
    withVariant(props, now.node.use, drawing.source.variants);
    // A part placed beside another floats over the page, so a table gives it no cell of its own (issue 375).
    if (now.node.behaviours?.some(one => one.use === 'anchor-position')) Reflect.set(element, AFLOAT, true);
    // An overlay with a handle is on the overlay stack, which alone says whether it is open (0053).
    const key = stackKey(now.node, now.scope, ownValue(drawing.source.entries, now.node.use ?? ''));
    if (key !== undefined && drawing.overlays !== undefined) {
      (stacked ??= onStack(element, drawing.overlays)).sync(key, props['stacking'] === true);
      props['open'] = drawing.overlays.isOpen(key);
    }
    for (const [name, resolved] of Object.entries(props)) {
      // A behaviour may have told it something else (press-one), which its attribute then says.
      const moved = name === owned && (turned || (typeof resolved === 'boolean' && element.getAttribute(name) !== String(resolved)));
      if (!moved && settings.has(name) && same(settings.get(name), resolved)) continue;
      setProp(element, name, resolved, settings.get(name));
      // A tick a person changed shows it without a change of its attribute.
      if (moved) (element as unknown as TurnsOver).putBack(resolved);
      settings.set(name, resolved);
    }
    turned = false;
    for (const name of [...settings.keys()]) {
      if (Object.hasOwn(props, name)) continue;
      setProp(element, name, undefined, settings.get(name));
      settings.delete(name);
    }
    const text = now.node.text ?? {};
    // Words go in as attribute values. The block shows them with textContent, never as HTML.
    for (const [name, value] of Object.entries(text)) {
      const resolved = resolveText(value, now.scope, drawing.language);
      if (words.get(name) === resolved) continue;
      setAttribute(element, name, resolved);
      words.set(name, resolved);
    }
    for (const name of [...words.keys()]) {
      if (Object.hasOwn(text, name)) continue;
      element.removeAttribute(name);
      words.delete(name);
    }
  };
  /** Each slot's content, in the order the card lists them. A block with more than one slot is told which slot each came from. */
  // A behaviour works over all its atom's items at once, so what one is on is drawn whole (0121).
  const filled = (): Node[] => within(drawing.steps, now.node.use, (now.node.behaviours ?? []).length > 0, () => {
    const names = cardSlots();
    for (const [name, gone] of slots) if (!names.includes(name)) (drop(drawing, gone.nodes()), slots.delete(name));
    return names.flatMap(name => {
      const written = ownValue(now.node.slots, name) ?? [];
      const at: Scope = { ...now.scope, place: `${now.scope.place ?? ''}.${name}` };
      const held = slots.get(name);
      if (held === undefined) slots.set(name, group(written, at, drawing));
      else held.update(written, at);
      const nodes = slots.get(name)?.nodes() ?? [];
      if (names.length > 1) for (const one of nodes) if (one instanceof HTMLElement && one.dataset.irSlot !== name) one.dataset.irSlot = name;
      return nodes;
    });
  });
  followSaid(element, setting => ({ written: ownValue(now.node.props, setting), value: settings.get(setting) }));
  const hear = hearer(() => now, drawing, true);
  /** What the atom's slots hold now, for a behaviour that works over its items. */
  let held: readonly Node[] = [];
  /** The behaviours on the atom (0053), made when the node first lists one, and kept for the piece's life. */
  let behaviours: Host | undefined;
  const behave = (): void => {
    if (behaviours === undefined && (now.node.behaviours ?? []).length === 0) return;
    const state = (drawing.behaving ??= behaving());
    behaviours ??= host(element, now.node, now.scope, { state, source: () => drawing.source, root: drawing.root, items: () => held, still: stillOn, handed: () => JSON.stringify([...settings, ...words]), language: () => drawing.language });
    behaviours.sync(now.node, now.scope);
  };
  // One taken over is given everything before it draws again.
  if (adopted !== undefined) holdDraws(element, true);
  sync();
  if (adopted === undefined) held = filled();
  else held = tookAtom(element, name => settings.has(name) || words.has(name), node.behaviours, filled);
  if (adopted === undefined) element.append(...held);
  else arrange(element, held);
  handHeld(element, held);
  if (adopted !== undefined) holdDraws(element, false, drawing.turns);
  const placeRows = (): void => {
    if (drawing.windowed === true) for (const one of held) longRows.windowed?.placeRow(one);
  };
  placeHandle(node, [element], scope, drawing);
  addresses.set(element, addressOf(scope));
  // The block draws now, off the page, with its settings, words and children (issue 184). Going on the page changes nothing.
  // A block adopted from a server's page is on the page and drawn already.
  if (adopted === undefined) drawEarly(element, drawing.language.id, drawing.language.locale);
  placeRows();
  hear([element]);
  // An adopted block arrived with the page: it does not arrive again.
  mark([element], now.node, adopted === undefined);
  if (adopted !== undefined && now.node.enter !== undefined && now.node.enter !== 'none') wrote(element, 'data-ir-enter');
  // What a server drew to arrive in view is watched from here on: its HTML waits for nothing, since no server knows the view.
  if (adopted !== undefined && now.node.enterOn === 'view' && element.hasAttribute('data-ir-enter')) waitOnceOutOfView(element);
  markPrint([element], now.node.print);
  if (now.node.screens !== undefined) markScreens([element], now.node.screens);
  behave();
  drawing.drew?.([element], node, scope);
  return {
    nodes: () => [element],
    update(next, at) {
      const screened = now.node.screens !== undefined || next.screens !== undefined;
      now = { node: next, scope: at };
      addresses.set(element, addressOf(at));
      sync();
      // A block that places what it holds, such as a table, takes a whole row away at once. So what went is taken out after
      // it has, not one by one out of every cell of a row that goes anyway (issue 362).
      const outer = drawing.leaving;
      const leaving: Node[] | undefined = Reflect.get(element, 'takesHeld') === true ? [] : undefined;
      drawing.leaving = leaving;
      try {
        held = filled();
        if (!handHeld(element, held)) arrange(element, held);
      } finally {
        drawing.leaving = outer;
        if (leaving !== undefined) takeOut(element, leaving);
      }
      placeRows();
      hear([element]);
      mark([element], next, false);
      markPrint([element], next.print);
      if (screened) markScreens([element], next.screens);
      behave();
    },
  };
}

/**
 * Takes out what went while a block placed what it holds. Every node is taken out, wherever it is by now, in a cell, a
 * part's shadow root or somewhere it was moved to, and even after an error. The one exception is a node inside something the
 * block says it has just taken off the page whole, such as a table's row.
 */
function takeOut(element: Element, nodes: readonly Node[]): void {
  const taken = (element as { takenWhole?: () => ReadonlySet<Node> }).takenWhole?.call(element);
  const inTaken = (node: Node | null | undefined): boolean => node !== null && node !== undefined && (taken?.has(node) === true || inTaken(node.parentNode ?? (node as Partial<ShadowRoot>).host));
  for (const node of nodes) if (!inTaken(node)) node.parentNode?.removeChild(node);
}

/**
 * Tells a block what its slots hold now, in order, for a block that moves them into elements of its own (#229). Once a node is
 * in the block's own element the drawer leaves it there, so the order is told, not shown by where the nodes are.
 */
function handHeld(element: Element, held: readonly Node[]): boolean {
  const take = (element as { takeHeld?: unknown }).takeHeld;
  return typeof take === 'function' && (take as (nodes: readonly Node[]) => boolean).call(element, held);
}

/** A composite: no element of its own. Its composition is drawn in a fresh scope of its own settings, words and slots. */
function composite(node: CompositionNode, scope: Scope, drawing: Drawing): Body {
  let now = { node, scope };
  const card = (): NonNullable<WebDefinition['entries'][string]> => ownValue(drawing.source.entries, now.node.use ?? '') as NonNullable<WebDefinition['entries'][string]>;
  /** The composite's own scope: its own settings and words, and nothing from the page around it. Shared state is left out on purpose. */
  const inner = (): Scope => {
    const props: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(now.node.props ?? {})) props[name] = resolveValue(value, now.scope);
    // A variant on a composition (0063, issue 267) sets the composition's own settings, which its parts read by binding.
    withVariant(props, now.node.use, drawing.source.variants);
    const text: Record<string, string> = {};
    for (const [name, value] of Object.entries(now.node.text ?? {})) text[name] = resolveText(value, now.scope, drawing.language);
    // Slot content belongs to the scope it was written in, so that scope goes with it.
    const slots: Record<string, SlotFill> = {};
    for (const [name, children] of Object.entries(now.node.slots ?? {})) slots[name] = { nodes: children, scope: { ...now.scope, place: `${now.scope.place ?? ''}.${name}` } };
    // Its place in the page tree, with the key or place of each list outside it, makes the address of each part it names (0053).
    const outer = now.scope;
    const place = `${outer.place ?? ''}${(outer.repeat ?? []).map(step => `[${step}]`).join('')}>${card().name}`;
    const handles = { registry: drawing.source.manifest.name, composition: card().name, place, depth: handleDepths(card().composition ?? []) };
    // Placed with a handle, a composition whose root is one overlay is that overlay to the page, on the stack by the page's handle.
    // The root of a composition that is its overlay is on the stack by the id the composition was given, however deep.
    const given = outer.stackAs?.root === now.node ? outer.stackAs.id : undefined;
    const root = given === undefined && now.node.handle === undefined ? undefined : rootOverlay(card(), drawing.source.entries);
    const id = given ?? (root === undefined || now.node.handle === undefined ? undefined : handleIdIn(outer, now.node.handle));
    const own = { local: frame, ...(outer.overlays === undefined ? {} : { overlays: outer.overlays }), ...(root === undefined || id === undefined ? {} : { stackAs: { root, handle: root.handle ?? '', id } }) };
    return { props, text, content: undefined, data: {}, state: undefined, vars: {}, slots, handles, place, repeat: [], reach: reachOf(now.node, now.scope), language: drawing.language, ...own };
  };
  // This copy's own values (0053). Setting one walks the page again; each piece touches only what now reads differently.
  let drawn: Group | undefined;
  const frame = localFrame(card, () => (drawing.refresh === undefined ? drawn?.update(card().composition ?? [], inner()) : drawing.refresh()), () => drawn?.nodes() ?? []);
  // One with a handle gives its id to what it draws, so that is there from the start (0121).
  const inside = within(drawing.steps, undefined, node.handle !== undefined, () => group(card().composition ?? [], inner(), drawing));
  drawn = inside;
  placeHandle(node, inside.nodes(), scope, drawing);
  const hear = hearer(() => now, drawing, false, () => frame, () => raisedIn(card().composition));
  const print = (): string | undefined => now.node.print ?? (card().print === 'hidden' ? 'hide' : undefined);
  hear(inside.nodes());
  mark(inside.nodes(), now.node, true);
  markPrint(inside.nodes(), print());
  if (now.node.screens !== undefined) markScreens(inside.nodes(), now.node.screens);
  drawing.drew?.(inside.nodes(), node, scope);
  return {
    nodes: () => inside.nodes(),
    update(next, at) {
      const screened = now.node.screens !== undefined || next.screens !== undefined;
      now = { node: next, scope: at };
      within(drawing.steps, undefined, next.handle !== undefined, () => inside.update(card().composition ?? [], inner()));
      hear(inside.nodes());
      mark(inside.nodes(), next, false);
      markPrint(inside.nodes(), print());
      // A part inside may have been drawn anew, so a node with `screens` is marked each time. One without costs nothing.
      if (screened) markScreens(inside.nodes(), next.screens);
    },
  };
}

/**
 * A node with a `handle` (0053): its id is made from its address and checked free before it is used, once, when its piece is
 * made. The piece keeps it for its life. When the node hands its own id to one of its own settings, as a field's `field` is
 * given `@handle.size`, the atom puts the id on its control. Otherwise the id goes on the one element the node drew.
 */
function placeHandle(node: CompositionNode, drawn: readonly Node[], scope: Scope, drawing: Drawing): void {
  const handle = node.handle;
  if (handle === undefined) return;
  const id = handleIdIn(scope, handle);
  if (id === undefined) return;
  const elements = drawn.filter((one): one is Element => one instanceof Element);
  claimId(id, taken => stillOn(drawing.claims.get(taken)) || takenOutside(drawing.root, taken));
  drawing.claims.set(id, elements[0] ?? drawing.root);
  // A behaviour that reads every copy of a part, such as one panel per tab, finds them by their handle (0053).
  const first = elements[0];
  if (first !== undefined) wroteBehaved(first);
  if (first !== undefined) notePart((drawing.behaving ??= behaving()), scope, handle, first);
  const own = `handle.${handle}`;
  if (Object.values({ ...node.props, ...node.text }).some(value => isBind(value) && value.$bind === own)) return;
  if (elements.length === 1 && first !== undefined) {
    setAttribute(first, 'id', id);
    wrote(first, 'id');
  }
}

/** Nodes a piece took off the page, or is taking off. An id one of them held is free again. */
const gone = new WeakSet<Node>();

/** Whether the element that holds an id is still part of the page: not taken off, and inside nothing taken off. */
function stillOn(owner: Node | undefined): boolean {
  for (let at: Node | null | undefined = owner; at !== null && at !== undefined; at = at.parentNode) if (gone.has(at)) return false;
  return owner !== undefined;
}

/** Whether another element in the same document or shadow root already has the id, outside what this page draws. */
function takenOutside(root: HTMLElement, id: string): boolean {
  const tree = root.getRootNode();
  const found = 'getElementById' in tree && typeof tree.getElementById === 'function' ? (tree as Document | ShadowRoot).getElementById(id) : null;
  return found !== null && !root.contains(found);
}

/** True when two resolved values are the same: the same thing, or the same plain data. */
function same(one: unknown, two: unknown): boolean {
  if (Object.is(one, two)) return true;
  if (typeof one !== 'object' || typeof two !== 'object' || one === null || two === null) return false;
  try {
    return JSON.stringify(one) === JSON.stringify(two);
  } catch {
    return false;
  }
}

/**
 * Sets one setting on a coded block's element. An attribute is written only when it says something new (issue 184). A list
 * or object is a property, so when the value goes, or turns into text, the property is cleared too: taking the attribute off
 * would leave the block showing what it had, such as the rows of a visitor who signed out.
 */
function setProp(element: Element, name: string, value: unknown, before?: unknown): void {
  const wasHeld = (typeof before === 'object' && before !== null) || holdsHanded(element, name);
  if (wasHeld && (typeof value !== 'object' || value === null)) Reflect.set(element, name, null);
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') setAttribute(element, name, String(value));
  else if (value === undefined || value === null) {
    if (element.hasAttribute(name)) element.removeAttribute(name);
  } else Reflect.set(element, name, value);
}

/** Sets an attribute only when it says something new, so a block is not told of a change that is none. */
function setAttribute(element: Element, name: string, value: string): void {
  if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}

/**
 * Marks what a node drew: a size container, the way Tailwind's `@container` and `@container/name` do, and, when first drawn,
 * how it arrives (`enter`, and `enterOn: view`).
 */
function mark(drawn: readonly Node[], node: CompositionNode, first: boolean): void {
  for (const one of drawn) {
    if (!(one instanceof HTMLElement)) continue;
    if (node.container !== undefined) {
      const name = node.container === true ? '' : node.container;
      setAttribute(one, CONTAINER_ATTRIBUTE, name);
      containIn(one, name);
      wrote(one, CONTAINER_ATTRIBUTE);
      if (name !== '') wrote(one, 'style:container', 'style:container-type', 'style:container-name');
    }
    if (node.focusfirst === true) {
      setAttribute(one, 'data-ir-focus-first', '');
      wrote(one, 'data-ir-focus-first');
    }
    if (node.reveal !== undefined) {
      setAttribute(one, 'data-ir-reveal', node.reveal);
      wrote(one, 'data-ir-reveal');
    }
    if (first) {
      for (const [name, step] of [['data-ir-pace', node.pace], ['data-ir-ease', node.ease], ['data-ir-delay', node.delay]] as const) {
        if (step === undefined) continue;
        one.setAttribute(name, step);
        wrote(one, name);
      }
    }
    if (first && node.enter !== undefined && node.enter !== 'none') {
      one.setAttribute('data-ir-enter', node.enter);
      wrote(one, 'data-ir-enter');
      if (node.enterOn === 'view') waitForView(one);
    }
  }
}

/**
 * Makes an element a size container. The mark on it is enough, by a rule in `styles.css`; a name is a page's own word, so it is written
 * on the element, as `container`, since a browser writes the two longhands so in the page's HTML and the server's document does
 * not: a page is the same bytes wherever it is drawn.
 */
function containIn(element: HTMLElement, name: string): void {
  if (name === '') {
    if (element.hasAttribute('style')) for (const property of ['container', 'container-type', 'container-name']) element.style.removeProperty(property);
  } else if (element.style.getPropertyValue('container') !== `${name} / inline-size`) element.style.setProperty('container', `${name} / inline-size`);
}

/** What a use may say about paper (0032). The check refuses anything else (IR140); this holds if one slips by. */
const PRINT_USES: readonly string[] = ['show', 'hide', 'only'];

/**
 * The class that takes a node off the screen at the widths its `screens` leaves out (0100). `display: none`, so the keyboard
 * and a screen reader do not reach it there either. Each is written out in full, so Tailwind finds it.
 */
const SCREENS_CLASSES: Readonly<Record<string, string>> = {
  sm: 'ir:max-sm:hidden',
  md: 'ir:max-md:hidden',
  lg: 'ir:max-lg:hidden',
  xl: 'ir:max-xl:hidden',
  '2xl': 'ir:max-2xl:hidden',
  'max-sm': 'ir:sm:hidden',
  'max-md': 'ir:md:hidden',
  'max-lg': 'ir:lg:hidden',
  'max-xl': 'ir:xl:hidden',
  'max-2xl': 'ir:2xl:hidden',
};

/** Puts the class for a node's `screens` on what it drew, and takes off one it had before. The check refuses any other value (IR185). */
function markScreens(drawn: readonly Node[], screens: string | undefined): void {
  const wanted = screens === undefined ? undefined : ownValue(SCREENS_CLASSES, screens);
  for (const one of drawn) {
    if (!(one instanceof Element)) continue;
    for (const name of Object.values(SCREENS_CLASSES)) if (name !== wanted && one.classList.contains(name)) one.classList.remove(name);
    if (wanted === undefined) continue;
    if (!one.classList.contains(wanted)) one.classList.add(wanted);
    wrote(one, `class:${wanted}`);
  }
}

/**
 * Marks what a node drew with its `print` (0032): `show`, `hide` or `only`. The brand stylesheet's print rules read the mark, so
 * the same page prints the same way in the browser and from a server. A coded block whose card says `hidden` needs no mark: its
 * element is hidden by its name. A composition has no element of its own, so its card's `hidden` is written here on what it drew.
 */
function markPrint(drawn: readonly Node[], print: string | undefined): void {
  if (print === undefined || !PRINT_USES.includes(print)) return;
  for (const one of drawn) {
    if (!(one instanceof Element)) continue;
    setAttribute(one, 'data-ir-print', print);
    wrote(one, 'data-ir-print');
  }
}

/**
 * The page's calls a node reads in its own values (`each`, `when`, its settings, words and handle settings) that have not answered yet.
 * Until they have, the node is not drawn, so a part is never drawn half filled, such as a count with no number in it.
 * Its slots and `otherwise` wait with it; a node inside a slot waits only for what it reads itself. A failed call keeps its part empty: the page reads
 * `status.<name>` to draw a message in its place, and a busy part while it waits.
 *
 * Two nodes do not wait (0088): one whose data is already there, as while the next page of a list is on its way, and one that
 * reads `status.<name>` too, because it says itself what it shows while there is no answer.
 */
function waitsFor(node: CompositionNode, scope: Scope): string[] {
  const status = scope.status;
  if (status === undefined) return [];
  const names = new Set<string>();
  const paths = livePaths([node.each, node.when, node.props, node.text, node.reach]);
  for (const path of paths) {
    const [start, name = ''] = path.split('.');
    if (start === 'data' && Object.hasOwn(status, name) && status[name] !== 'ready' && !Object.hasOwn(scope.data, name) && !paths.includes(`status.${name}`)) names.add(name);
  }
  return [...names];
}

/** Whether a node reads the page's data in its own values, so it may have to wait for a call. */
function readsData(node: CompositionNode): boolean {
  return reads(node.each, 'data.') || reads(node.when, 'data.') || reads(node.props, 'data.') || reads(node.text, 'data.') || reads(node.reach, 'data.');
}

/** A step name, the only thing that may go into a class name. */
const STEP = /^[a-z0-9][a-z0-9-]*$/;

/**
 * One item of a staggered `each`: it waits its place in the list times the brand's stagger step before its `enter` plays.
 * The wait is in `styles.css`, which counts no further than the eighth item, so a long list never keeps a person waiting.
 */
function staggerOne(element: HTMLElement, step: string, index: number): void {
  if (!element.classList.contains(`ir-stagger-${step}`)) element.classList.add(`ir-stagger-${step}`);
  wrote(element, `class:ir-stagger-${step}`);
  if (element.style.getPropertyValue('--ir-index') !== String(index)) element.style.setProperty('--ir-index', String(index));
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

let servedWatch: IntersectionObserver | undefined;

/**
 * An element a server drew, whose `enter` plays when it comes into view. It is in front of the reader already, so it is left
 * alone where it can be seen. Where the browser says it is out of view, it waits unseen from then on, and arrives as it
 * comes into view. The browser tells us where it is, so nothing is measured, and no layout is asked for as the page wakes.
 */
function waitOnceOutOfView(element: Element): void {
  if (typeof IntersectionObserver !== 'function' || lessMotion()) return;
  servedWatch ??= new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) {
        entry.target.setAttribute('data-ir-enter-wait', '');
        continue;
      }
      entry.target.removeAttribute('data-ir-enter-wait');
      servedWatch?.unobserve(entry.target);
    }
  });
  servedWatch.observe(element);
}

/** Whether the person asked for less motion. Then a block arrives and goes at once. */
function lessMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Marks nodes as off the page without taking them out, for a drawing given up: the ids they held are free again. */
export function letGo(nodes: readonly Node[]): void {
  for (const node of nodes) gone.add(node);
}

/** Takes a piece's nodes off the page. With a `leave` step, an element plays it first. */
function drop(drawing: Drawing, nodes: readonly Node[], leave?: MotionStep): void {
  for (const node of nodes) {
    gone.add(node);
    if (leave !== undefined && leave !== 'none' && node instanceof Element && !lessMotion()) goOut(node, leave);
    else if (drawing.leaving !== undefined) drawing.leaving.push(node);
    else node.parentNode?.removeChild(node);
  }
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
  setTimeout(done, LEAVE_AT_MOST);
}
