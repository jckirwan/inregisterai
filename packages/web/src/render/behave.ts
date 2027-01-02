/**
 * Where the live runtime meets behaviours (0053). A node that draws an atom may list behaviours; each is attached to the
 * atom's element once, when its piece is made, and kept for the piece's life. After every walk of the page the runtime
 * settles them: each one whose atom changed is handed the values it reads, as they are now, and told first when the atom's
 * items changed, so its ARIA stays true. They run in the order the node lists them, and the page's events wait until all
 * have run.
 */
import { openRuns, whenSettled } from '../blocks/runs.ts';
import { ownValue } from '../own.ts';
import type { BehaviourUse, CompositionNode } from '@inregister/definition';
import { registerBaseBehaviours } from '../behaviours/base.ts';
import { behaviourNamed, loadBehaviour } from '../behaviours/behaviour.ts';
import type { Attached, BehaviourContext, Item, ItemsChange } from '../behaviours/behaviour.ts';
import type { WebDefinition } from '../definition.ts';
import { isBind, isWordRef, resolveText, resolveValue } from './resolve.ts';
import type { Language, Scope } from './resolve.ts';

registerBaseBehaviours();

/** The behaviours of one drawn page: every host, the ones whose atom changed, and the parts each handle names. */
export interface Behaving {
  readonly hosts: Set<Host>;
  readonly pending: Set<Host>;
  /** The elements that hold each named part, by the copy of the card that names it and the handle. */
  readonly parts: Map<string, Set<Element>>;
  /** Events raised while the behaviours settle, sent once they all have. */
  readonly raised: (() => void)[];
  settling: boolean;
}

/** The behaviours on one atom. */
export interface Host {
  /** Brings the list of behaviours up to date with the node as written now, and marks the atom changed. */
  sync(node: CompositionNode, scope: Scope): void;
  /** Hands each behaviour what it reads now. */
  settle(): void;
  /** Whether the atom is still on the page. */
  alive(): boolean;
  /** The atom left the page while the page stays. */
  leaving(): void;
  detach(): void;
}

export function behaving(): Behaving {
  return { hosts: new Set(), pending: new Set(), parts: new Map(), raised: [], settling: false };
}

/** The copy of the card a scope is in, so the same handle in two copies names two sets of parts. */
const copyOf = (scope: Scope): string => {
  const handles = scope.handles;
  return handles === undefined ? '' : JSON.stringify([handles.registry, handles.composition, handles.place]);
};

/** Notes that an element holds the part a handle names, so a read of type `parts` finds every copy of it. */
export function notePart(state: Behaving, scope: Scope, handle: string, element: Element): void {
  const key = `${copyOf(scope)}|${handle}`;
  const held = state.parts.get(key) ?? new Set<Element>();
  state.parts.set(key, held);
  held.add(element);
}

/** The elements that hold a handle's part in this copy of the card, still on the page, in page order. */
function partsNamed(state: Behaving, scope: Scope, handle: string, still: (element: Element) => boolean): HTMLElement[] {
  const held = state.parts.get(`${copyOf(scope)}|${handle}`);
  if (held === undefined) return [];
  for (const one of held) if (!still(one)) held.delete(one);
  return [...held].filter((one): one is HTMLElement => one instanceof HTMLElement).sort((one, two) => (one.compareDocumentPosition(two) & 4 ? -1 : 1));
}

/** The key each item of a repeated list was given, by the element it drew (0053). */
export const itemKeys = new WeakMap<Node, string>();

/** The control a block's card names (0053): its own element for `self`, else the first element of that tag inside it. */
export function controlIn(element: HTMLElement, source: WebDefinition): HTMLElement {
  const name = element.localName.startsWith('ir-') ? element.localName.slice(3) : '';
  const tag = ownValue(source.entries, name)?.control;
  if (tag === undefined || tag === 'self') return element;
  return element.querySelector<HTMLElement>(tag) ?? element;
}

/** Whether a person asked for less motion. Then no behaviour moves anything. */
function lessMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** A brand timing, such as `140ms` or `0.2s`, in milliseconds. */
function milliseconds(value: string): number {
  const amount = Number.parseFloat(value);
  if (!Number.isFinite(amount)) return 0;
  return value.trim().endsWith('ms') ? amount : value.trim().endsWith('s') ? amount * 1000 : amount;
}

/** Two sets of reads are the same when each value is the same thing, or the same parts in the same order. */
function sameReads(one: Readonly<Record<string, unknown>> | undefined, two: Readonly<Record<string, unknown>>): boolean {
  if (one === undefined) return false;
  const names = new Set([...Object.keys(one), ...Object.keys(two)]);
  for (const name of names) {
    const a = ownValue(one, name);
    const b = ownValue(two, name);
    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length !== b.length || a.some((value, index) => !Object.is(value, b[index]))) return false;
    } else if (!Object.is(a, b)) return false;
  }
  return true;
}

/** How long a press waits for a behaviour, in milliseconds, before it goes on without it. */
const HELD_MOST = 4000;

/** What a host needs from the runtime. */
export interface HostOptions {
  readonly state: Behaving;
  readonly source: () => WebDefinition;
  /** The page's root, where a screen reader is told what a behaviour says. */
  readonly root: HTMLElement;
  /** The nodes the atom's slots hold now, in order. */
  readonly items: () => readonly Node[];
  /** Whether an element is still on the page, and not on its way out. */
  readonly still: (element: Element) => boolean;
  /** What the runtime has handed the atom, its settings and words, so a held press is not made on something else (0281). */
  readonly handed?: () => string;
  /** The page's language now, so a read given a shared word is handed its words (#227). */
  readonly language?: () => Language;
}

/** The behaviours on one atom's element. */
export function host(element: HTMLElement, node: CompositionNode, scope: Scope, options: HostOptions): Host {
  const { state } = options;
  let now = { node, scope };
  let attached: { use: BehaviourUse; one: Attached; last?: Readonly<Record<string, unknown>> }[] = [];
  let names = '';
  /** Set once the atom is let go, so a behaviour that arrives late is not attached. */
  let gone = false;
  let keys: string[] | undefined;
  /** What stands in the named groups among the items, so an option that comes or goes inside a group is told too. */
  let grouped = '';

  const items = (): Item[] =>
    options.items().flatMap((one, index): Item[] => {
      if (!(one instanceof HTMLElement)) return [];
      return [{ element: one, control: controlIn(one, options.source()), key: itemKeys.get(one) ?? String(index + 1) }];
    });

  const context: BehaviourContext = {
    element,
    control: () => controlIn(element, options.source()),
    controlOf: one => controlIn(one, options.source()),
    items,
    keyed: key => [...element.querySelectorAll<HTMLElement>('*')].find(one => itemKeys.get(one) === key),
    cells() {
      const table = controlIn(element, options.source());
      // By its name, not its class, so it works wherever the page is drawn.
      if (table.localName !== 'table') return [];
      return [...(table as HTMLTableElement).rows].filter(row => !row.hasAttribute('data-ir-gap')).map(row => [...row.cells]);
    },
    raise(event, detail = {}) {
      const send = (): Promise<boolean> | undefined => {
        const made = new CustomEvent(event, { bubbles: true, composed: true, detail });
        openRuns(made);
        element.dispatchEvent(made);
        return whenSettled(made);
      };
      if (!state.settling) return send();
      state.raised.push(() => void send());
      return undefined;
    },
    motion(setting) {
      if (lessMotion() || typeof getComputedStyle !== 'function') return 0;
      return milliseconds(getComputedStyle(element).getPropertyValue(`--${setting}`));
    },
    lessMotion,
    time(setting, fallback) {
      // A time is not motion: a person who asked for less motion still gets the whole time to read.
      if (typeof getComputedStyle !== 'function') return fallback;
      const value = getComputedStyle(element).getPropertyValue(`--${setting}`).trim();
      return value === '' || !Number.isFinite(Number.parseFloat(value)) ? fallback : milliseconds(value);
    },
    announce(words) {
      announce(options.root, words);
    },
    rightToLeft: () => (element.closest('[dir]')?.getAttribute('dir') ?? element.ownerDocument.documentElement.dir) === 'rtl',
  };

  /** What one use reads now: each bind resolved in the node's scope, a shared word as its words in the page's language, and a `parts` read as the elements that hold the part. */
  const readsOf = (use: BehaviourUse): Record<string, unknown> => {
    const card = ownValue(options.source().behaviours, use.use);
    const reads: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(use.with ?? {})) {
      if (ownValue(card?.reads, name)?.type === 'parts' && isBind(value) && value.$bind.startsWith('handle.')) reads[name] = partsNamed(state, now.scope, value.$bind.slice('handle.'.length), options.still);
      else if (isWordRef(value) && options.language !== undefined) reads[name] = resolveText(value, now.scope, options.language());
      else reads[name] = resolveValue(value, now.scope);
    }
    return reads;
  };

  // Presses made before a behaviour has arrived. Nothing hears one then; each is made again once all are attached, so
  // neither the behaviour nor the page loses it (0281). A press the browser gives a second meaning, as with Ctrl, goes by.
  // One is kept for each target, with what it acted on, and holding ends after a few seconds however the loading goes.
  const presses = new Map<EventTarget, { readonly event: MouseEvent; readonly on: string }>();
  let waited: ReturnType<typeof setTimeout> | undefined;
  /** What a press acts on: what the atom was handed, and the words of what was pressed. */
  const actsOn = (target: EventTarget): string => JSON.stringify([options.handed?.(), (target as Node).textContent]);
  /** Whether a person could still make this press: the part is on the page, shown, in use, and behind no open window. */
  const pressable = (target: Element): boolean =>
    target.isConnected &&
    target.closest('[inert], [hidden], [disabled], [aria-disabled="true"]') === null &&
    ![...target.ownerDocument.querySelectorAll('dialog[open]')].some(one => one.matches(':modal') && !one.contains(target));
  const hold = (event: MouseEvent): void => {
    const [target] = event.composedPath();
    if (target === undefined || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!presses.has(target)) presses.set(target, { event, on: actsOn(target) });
    waited ??= setTimeout(letGo, HELD_MOST);
  };
  const stopHolding = (): [EventTarget, { readonly event: MouseEvent; readonly on: string }][] => {
    element.removeEventListener('click', hold, true);
    clearTimeout(waited);
    waited = undefined;
    const held = [...presses];
    presses.clear();
    return held;
  };
  const letGo = (): void => {
    const held = stopHolding();
    // After the behaviours have been handed what they read.
    if (held.length === 0) return;
    queueMicrotask(() => {
      for (const [target, { event, on }] of held) if (pressable(target as Element) && actsOn(target) === on) target.dispatchEvent(new MouseEvent('click', event));
    });
  };

  const detachAll = (): void => {
    for (const { one } of attached) one.detach();
    attached = [];
  };

  const attachAll = (uses: readonly BehaviourUse[]): void => {
    detachAll();
    keys = undefined;
    // One not here yet is loaded first (0225). None is attached before then, so they still run in the order written.
    const coming = uses.flatMap(use => loadBehaviour(use.use) ?? []);
    if (coming.length > 0) {
      element.addEventListener('click', hold, true);
      const asked = names;
      Promise.all(coming).then(
        () => {
          if (gone || asked !== names) return;
          names = '';
          result.sync(now.node, now.scope);
          settleBehaviours(state);
        },
        (error: unknown) => {
          console.error('InRegisterAi: a behaviour did not load, so it does nothing.', error);
          // The page's own answer to a press still runs.
          if (!gone && asked === names) letGo();
        },
      );
      return;
    }
    attached = uses.flatMap(use => {
      const behaviour = behaviourNamed(use.use);
      // The check refuses a behaviour that is not registered (IR151); this holds if one slips by.
      if (behaviour === undefined) {
        console.error(`InRegisterAi: the behaviour "${use.use}" is not registered, so it does nothing on "${now.node.use ?? ''}".`);
        return [];
      }
      return [{ use, one: behaviour.attach(context) }];
    });
    letGo();
  };

  const result: Host = {
    sync(next, at) {
      now = { node: next, scope: at };
      const uses = next.behaviours ?? [];
      const written = JSON.stringify(uses.map(use => use.use));
      if (written !== names) {
        names = written;
        attachAll(uses);
      } else attached = attached.map((held, index) => ({ ...held, use: uses[index] ?? held.use }));
      state.pending.add(result);
    },
    settle() {
      const list = items();
      const order = list.map(item => item.key);
      let change: ItemsChange | undefined;
      if (keys !== undefined && (keys.length !== order.length || keys.some((key, index) => key !== order[index]))) {
        const before = keys;
        change = { removed: before.flatMap((key, index) => (order.includes(key) ? [] : [{ key, index }])), added: order.filter(key => !before.includes(key)) };
      }
      const first = keys === undefined;
      keys = order;
      const within = list.map(item => (item.element.localName === 'ir-option-group' ? [...item.element.children].map(one => itemKeys.get(one as HTMLElement) ?? one.getAttribute('value') ?? one.localName).join() : '')).join(';');
      const regrouped = !first && within !== grouped;
      grouped = within;
      for (const held of attached) {
        if (change !== undefined) held.one.itemsChanged?.(change);
        else if (regrouped) held.one.itemsChanged?.({ removed: [], added: [] });
        const reads = readsOf(held.use);
        if (!first && change === undefined && !regrouped && sameReads(held.last, reads)) continue;
        held.last = reads;
        held.one.update(reads);
      }
    },
    alive: () => element.isConnected && options.still(element),
    leaving() {
      for (const { one } of attached) one.release?.();
      for (const { one } of attached) one.leaving?.();
    },
    detach() {
      gone = true;
      stopHolding();
      detachAll();
    },
  };
  state.hosts.add(result);
  result.sync(node, scope);
  return result;
}

/**
 * Hands every behaviour whose atom changed what it reads now, in the order the hosts were made, then sends the events they
 * raised on the way. A host whose atom left the page is let go. Called after each walk of the page, once it is in place.
 */
export function settleBehaviours(state: Behaving | undefined): void {
  if (state === undefined || state.settling) return;
  state.settling = true;
  try {
    for (const one of [...state.hosts]) {
      if (!one.alive()) {
        one.leaving();
        one.detach();
        state.hosts.delete(one);
        state.pending.delete(one);
        continue;
      }
      if (state.pending.has(one)) one.settle();
    }
  } finally {
    state.pending.clear();
    state.settling = false;
  }
  for (const send of state.raised.splice(0)) send();
}

/** Lets every behaviour of a drawn page go, as when another page is drawn in its place. */
export function detachBehaviours(state: Behaving | undefined): void {
  if (state === undefined) return;
  for (const one of state.hosts) one.detach();
  state.hosts.clear();
  state.pending.clear();
}

/**
 * Says words to a screen reader, politely: through the browser's own `ariaNotify` where there is one, else through one
 * status region the page's root keeps for it, hidden from sight. The words are the page's own, such as a tab's name.
 */
function announce(root: HTMLElement, words: string): void {
  const doc = root.ownerDocument;
  const notify = (doc as Document & { ariaNotify?: (text: string) => void }).ariaNotify;
  if (typeof notify === 'function') {
    notify.call(doc, words);
    return;
  }
  let region = [...root.children].find((one): one is HTMLElement => one instanceof HTMLElement && one.dataset.irAnnounce !== undefined);
  if (region === undefined) {
    region = doc.createElement('div');
    region.dataset.irAnnounce = '';
    region.setAttribute('role', 'status');
    region.className = 'ir:sr-only';
    // Hidden from sight on any page, whether or not the blocks' stylesheet reaches the page's root.
    region.style.cssText = 'position:absolute;inline-size:1px;block-size:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';
    root.append(region);
  }
  // Emptied first, so the same words said twice are said twice.
  region.textContent = '';
  const said = region;
  queueMicrotask(() => {
    said.textContent = words;
  });
}
