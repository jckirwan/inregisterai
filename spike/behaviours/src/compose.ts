/**
 * SPIKE. Draws a composition that has its own `local` values and `behaviours` on its atoms, as a custom element, with no
 * framework. Every bound setting is one effect on one element: when a value changes, only the settings that read it are set
 * again. Nothing is drawn twice, so focus and what a person typed stay where they are.
 *
 * The shape is the definition's composition shape, with four additions (see `docs/spikes/behaviours.md`):
 * - `local` on the card: values the composition owns, each starting from (and following) a prop.
 * - `"on": { event: { "set": { "local.x": value } } }`: an event sets a local value. `raise` hands an event to the page.
 * - `"behaviours": [{ "use": name, "with": { ... } }]` on a node: behaviours attached to that atom.
 * - `"ref": name` on a node, read as `@ref.name` (the element), `@refs.name` (every element of that name, for `each`) and
 *   `@id.name` (its id, made when it has none). The page sets a setting on a ref'd atom as `<ref>.<setting>` ("close.tap").
 */
import { blockTag } from '../../../packages/web/src/blocks/register.ts';
import { nextId } from '../../../packages/web/src/blocks/ids.ts';
import type { Behaviour, Attached } from './behaviour.ts';
import { effect, signal, untracked, type Signal } from './signal.ts';
import { dismiss } from './behaviours/dismiss.ts';
import { trapFocus } from './behaviours/trap-focus.ts';
import { rovingFocus } from './behaviours/roving-focus.ts';
import { selectOne } from './behaviours/select-one.ts';

export const BEHAVIOURS: Readonly<Record<string, Behaviour>> = { dismiss, 'trap-focus': trapFocus, 'roving-focus': rovingFocus, 'select-one': selectOne };

type Value = unknown;

export interface Handler {
  readonly set?: Readonly<Record<string, Value>>;
  readonly raise?: string;
  readonly detail?: Readonly<Record<string, Value>>;
}

export interface BehaviourUse {
  readonly use: string;
  readonly with?: Readonly<Record<string, Value>>;
}

export interface Node {
  readonly use?: string;
  readonly ref?: string;
  readonly props?: Readonly<Record<string, Value>>;
  readonly text?: Readonly<Record<string, Value>>;
  readonly on?: Readonly<Record<string, Handler | readonly Handler[]>>;
  readonly behaviours?: readonly BehaviourUse[];
  readonly children?: readonly Node[];
  /** The slot of the parent block this node goes in, when the parent has more than one. */
  readonly slot?: string;
  /** Puts what the page gave for a slot here: a slot name, or `@var` for one item of an `each` over a slot. */
  readonly outlet?: string;
  /** `@slots.<name> as <var>`: one copy per element the page put in that slot. `index` counts from 1. */
  readonly each?: string;
}

export interface CompositionCard {
  readonly name: string;
  readonly level: 'molecule' | 'organism';
  readonly kind: 'composition';
  readonly purpose: string;
  readonly props?: Readonly<Record<string, string>>;
  readonly text?: Readonly<Record<string, unknown>>;
  readonly local?: Readonly<Record<string, { readonly follows?: Value; readonly start?: Value }>>;
  readonly slots?: readonly string[];
  readonly events?: Readonly<Record<string, string>>;
  readonly composition: readonly Node[];
}

/** What the generated definition says about an atom: the settings a page may set on a ref'd one. */
export type AtomSettings = (name: string) => readonly string[];

interface Scope {
  readonly props: Readonly<Record<string, Signal<unknown>>>;
  readonly text: Readonly<Record<string, Signal<unknown>>>;
  readonly local: Readonly<Record<string, Signal<unknown>>>;
  readonly vars: Readonly<Record<string, unknown>>;
  readonly event?: unknown;
  readonly refs: Map<string, HTMLElement[]>;
  readonly slots: Readonly<Record<string, readonly Element[]>>;
  readonly parts: (ref: string, setting: string) => Signal<unknown>;
}

function step(from: unknown, key: string): unknown {
  if (from === null || from === undefined) return undefined;
  if (Array.isArray(from)) return key === 'length' ? from.length : from[Number(key)];
  if (from instanceof Element) return key === 'label' ? from.getAttribute('label') : (from as unknown as Record<string, unknown>)[key];
  if (typeof from === 'object') return (from as Record<string, unknown>)[key];
  return undefined;
}

function path(at: string, scope: Scope): unknown {
  const [head = '', name = '', ...rest] = at.split('.');
  let value: unknown;
  if (head === 'props' || head === 'text' || head === 'local') {
    value = scope[head][name]?.get();
  } else if (head === 'ref') {
    value = scope.refs.get(name)?.[0];
  } else if (head === 'refs') {
    value = scope.refs.get(name) ?? [];
  } else if (head === 'id') {
    const element = scope.refs.get(name)?.[0];
    if (element !== undefined && element.id === '') element.id = nextId(`ir-x-${name}`);
    value = element?.id;
  } else if (head === 'slots') {
    value = scope.slots[name] ?? [];
  } else if (head === 'event') {
    value = step(scope.event, name);
  } else {
    value = step(scope.vars[head], name);
    if (name === '') value = scope.vars[head];
  }
  for (const key of rest) value = step(value, key);
  return value;
}

/** A value is a literal, `"@path"`, or `{ "$bind": path, "via": "is" | "not", "arg": value }` (named helpers, no inline expressions). */
export function resolve(value: Value, scope: Scope): unknown {
  if (typeof value === 'string' && value.startsWith('@')) return path(value.slice(1), scope);
  if (typeof value === 'object' && value !== null && '$bind' in value) {
    const bind = value as { $bind: string; via?: string; arg?: Value; then?: Value; else?: Value };
    const got = path(bind.$bind.replace(/^@/, ''), scope);
    if (bind.via === 'is') {
      const same = got === resolve(bind.arg, scope);
      if (same) return bind.then === undefined ? true : resolve(bind.then, scope);
      return bind.else === undefined ? false : resolve(bind.else, scope);
    }
    if (bind.via === 'not') return !got;
    return got === undefined && bind.else !== undefined ? resolve(bind.else, scope) : got;
  }
  return value;
}

function setOn(element: Element, name: string, value: unknown): void {
  if (value === undefined || value === null || value === false) element.removeAttribute(name);
  else element.setAttribute(name, value === true ? 'true' : String(value));
}

/** Everything one draw made: effects to start once the tree is whole, and behaviours to attach once it is on the page. */
interface Pending {
  readonly binds: (() => void)[];
  readonly attach: (() => Attached)[];
}

function build(nodes: readonly Node[], scope: Scope, pending: Pending, settings: AtomSettings): Node[] | globalThis.Node[] {
  const out: globalThis.Node[] = [];
  for (const node of nodes) {
    if (node.each !== undefined) {
      const [list = '', as = 'item'] = node.each.split(' as ').map(part => part.trim());
      const items = (resolve(list, scope) as readonly unknown[] | undefined) ?? [];
      const { each: _each, ...once } = node;
      items.forEach((item, index) => out.push(...(build([once], { ...scope, vars: { ...scope.vars, [as]: item, index: index + 1 } }, pending, settings) as globalThis.Node[])));
      continue;
    }
    if (node.outlet !== undefined) {
      if (node.outlet.startsWith('@')) {
        const item = resolve(node.outlet, scope);
        if (item instanceof Element) out.push(...item.childNodes);
      } else out.push(...(scope.slots[node.outlet] ?? []));
      continue;
    }
    if (node.use === undefined) continue;
    const element = document.createElement(blockTag(node.use));
    if (node.ref !== undefined) scope.refs.set(node.ref, [...(scope.refs.get(node.ref) ?? []), element]);
    const props: Record<string, Value> = { ...node.props };
    // A setting the page set on this part (`close.tap`) is bound like any other. The atom takes it as its own; no `passes`.
    if (node.ref !== undefined) for (const name of settings(node.use)) props[name] ??= { $bind: `@part.${node.ref}.${name}` };
    for (const [name, value] of [...Object.entries(props), ...Object.entries(node.text ?? {})]) {
      pending.binds.push(() => {
        effect(() => {
          const got = typeof value === 'object' && value !== null && '$bind' in value && String((value as { $bind: string }).$bind).startsWith('@part.') ? partValue(value as { $bind: string }, scope) : resolve(value, scope);
          setOn(element, name, got);
        });
      });
    }
    for (const [name, handlers] of Object.entries(node.on ?? {})) {
      element.addEventListener(name, event => {
        if (event.target !== element) return;
        const withEvent: Scope = { ...scope, event: event instanceof CustomEvent ? event.detail : undefined };
        untracked(() => {
          for (const handler of Array.isArray(handlers) ? (handlers as readonly Handler[]) : [handlers as Handler]) run(handler, withEvent, element);
        });
      });
    }
    for (const use of node.behaviours ?? []) {
      const behaviour = BEHAVIOURS[use.use];
      if (behaviour === undefined) throw new Error(`No behaviour named "${use.use}".`);
      pending.attach.push(() => {
        const attached = behaviour.attach({
          element,
          emit: (name, detail = {}) => element.dispatchEvent(new CustomEvent(name, { detail })),
        });
        // One effect per behaviour: it runs again only when a value in its `with` changes.
        effect(() => {
          const reads: Record<string, unknown> = {};
          for (const [name, value] of Object.entries(use.with ?? {})) reads[name] = resolve(value, scope);
          untracked(() => attached.update(reads));
        });
        return attached;
      });
    }
    const children = build(node.children ?? [], scope, pending, settings) as globalThis.Node[];
    for (const [index, child] of children.entries()) {
      const slot = (node.children ?? [])[index]?.slot;
      if (slot !== undefined && child instanceof HTMLElement) child.dataset.irSlot = slot;
    }
    element.append(...children);
    out.push(element);
  }
  return out;
}

function partValue(bind: { $bind: string }, scope: Scope): unknown {
  const [, ref = "", setting = ""] = bind.$bind.split(".");
  return scope.parts(ref, setting).get();
}

function run(handler: Handler, scope: Scope, origin: Element): void {
  for (const [target, value] of Object.entries(handler.set ?? {})) {
    const [head, name = ''] = target.split('.');
    if (head !== 'local') throw new Error(`An event may set only a local value, not "${target}".`);
    scope.local[name]?.set(resolve(value, scope));
  }
  if (handler.raise !== undefined) {
    const detail: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(handler.detail ?? {})) detail[name] = resolve(value, scope);
    origin.closest('[data-ir-composition]')?.dispatchEvent(new CustomEvent(handler.raise, { bubbles: true, composed: true, detail }));
  }
}

/** Reads a prop from the host's attribute, by the type on the card. */
function readProp(type: string | undefined, raw: string | null): unknown {
  if (raw === null) return undefined;
  if (type === 'boolean') return raw !== 'false';
  if (type === 'number') return Number(raw);
  return raw;
}

/** Makes a custom element for a composition card. Its attributes are its props, its words, and `<ref>.<setting>` for each part. */
export function defineComposition(card: CompositionCard, tag: string, settings: AtomSettings): CustomElementConstructor {
  const propNames = Object.keys(card.props ?? {}).map(name => name.replace(/\?$/, ''));
  const textNames = Object.keys(card.text ?? {});
  const parts: string[] = [];
  const walk = (nodes: readonly Node[]): void => {
    for (const node of nodes) {
      if (node.ref !== undefined && node.use !== undefined) for (const setting of settings(node.use)) parts.push(`${node.ref}.${setting}`);
      walk(node.children ?? []);
    }
  };
  walk(card.composition);
  const types = Object.fromEntries(Object.entries(card.props ?? {}).map(([name, type]) => [name.replace(/\?$/, ''), type]));

  class Composed extends HTMLElement {
    static readonly observedAttributes = [...propNames, ...textNames.map(name => name.toLowerCase()), ...parts];
    readonly #signals = new Map<string, Signal<unknown>>();
    #drawn = false;
    /** The behaviours attached, kept so a test can see them. A host that moves the element keeps them (no detach on disconnect). */
    attached: Attached[] = [];

    #signal(name: string): Signal<unknown> {
      let one = this.#signals.get(name);
      if (one === undefined) {
        one = signal(readProp(types[name], this.getAttribute(name)));
        this.#signals.set(name, one);
      }
      return one;
    }

    attributeChangedCallback(name: string): void {
      this.#signal(name).set(readProp(types[name], this.getAttribute(name)));
    }

    connectedCallback(): void {
      if (this.#drawn) return;
      this.#drawn = true;
      this.dataset.irComposition = card.name;
      this.style.display = 'contents';
      const slots: Record<string, Element[]> = {};
      for (const child of [...this.children]) {
        const name = child.getAttribute('data-ir-slot') ?? card.slots?.[0] ?? 'body';
        (slots[name] ??= []).push(child);
        child.remove();
      }
      const props = Object.fromEntries(propNames.map(name => [name, this.#signal(name)]));
      const text = Object.fromEntries(textNames.map(name => [name, this.#signal(name.toLowerCase())]));
      const local: Record<string, Signal<unknown>> = {};
      const scope: Scope = { props, text, local, vars: {}, refs: new Map(), slots, parts: (ref, setting) => this.#signal(`${ref}.${setting}`) };
      for (const [name, rule] of Object.entries(card.local ?? {})) {
        local[name] = signal(resolve(rule.start, scope));
        // A local value that follows a prop takes the prop's value each time the prop changes, and is the composition's own between.
        if (rule.follows !== undefined) {
          const follows = rule.follows;
          effect(() => {
            const got = resolve(follows, scope);
            untracked(() => local[name]?.set(got ?? resolve(rule.start, scope)));
          });
        }
      }
      const pending: Pending = { binds: [], attach: [] };
      const nodes = build(card.composition, scope, pending, settings) as globalThis.Node[];
      for (const bind of pending.binds) bind();
      this.append(...nodes);
      this.attached = pending.attach.map(attach => attach());
    }
  }
  customElements.define(tag, Composed);
  return Composed;
}
