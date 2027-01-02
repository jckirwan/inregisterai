import { bindProblem, childLists, isBind, isPage, provides, schemaAt, sliceOfPath, validate, ownValue, hasSlot } from '@inregister/definition';
import type { Bind, BlockCard, CompositionNode, Constraint, Definition, PageCard, Schema } from '@inregister/definition';
import { addressFields } from '@inregister/definition/address';
import { error, plainIssues, quoteList, quoteNames } from './problem.ts';
import type { Problem } from './problem.ts';
import { formattedShape } from './formatters.ts';
import { closestIn } from './lookup.ts';

export type Card = BlockCard | PageCard;

/** What a `$bind` path can see at one spot in a card. */
export interface Scope {
  readonly definition: Definition;
  readonly card: Card;
  /** Loop variables from `each`/`as`. `undefined` means the shape could not be worked out. */
  readonly loops: Readonly<Record<string, Schema | undefined>>;
  /** Set only inside `on` args: what the event carries. */
  readonly event?: Schema;
}

export type Resolved =
  | { readonly ok: true; readonly schema: Schema | undefined }
  | { readonly ok: false; readonly code: 'IR301' | 'IR302' | 'IR303' | 'IR304' | 'IR309' | 'IR147'; readonly message: string; readonly fix: string };

/** One node met while walking a card. */
export interface Visit {
  readonly definition: Definition;
  readonly card: Card;
  readonly node: CompositionNode;
  readonly where: string;
  /** The scope for the node's own values. It includes the node's own loop variable. */
  readonly scope: Scope;
  /** The scope outside the node. `each` is read here. */
  readonly outer: Scope;
  /** The node whose slot this node sits in straight, and the slot's name. Not set for a node at the top or in `otherwise`. */
  readonly parent?: { readonly node: CompositionNode; readonly slot: string };
}

function validStarts(scope: Scope): string[] {
  const starts = isPage(scope.card) ? ['content', 'data', 'status', 'state', 'address', 'constraint', 'handle', 'open', 'overlays'] : ['props', 'text', ...(scope.card.local === undefined ? [] : ['local']), ...((scope.card.slots ?? []).length === 0 ? [] : ['slots']), 'handle', 'open', 'overlays'];
  if (scope.event !== undefined) starts.push('event');
  return [...starts, ...Object.keys(scope.loops)];
}

export function isOpen(schema: Schema | undefined): boolean {
  return schema !== undefined && schema.type === undefined && schema.enum === undefined;
}

/** Follows the rest of a path into a shape. `what` names the shape in the message, such as `the settings of "card"`. */
export function follow(base: Schema | undefined, rest: readonly string[], path: string, what: string): Resolved {
  for (let depth = 0; depth <= rest.length; depth += 1) {
    if (isOpen(schemaAt(base, rest.slice(0, depth)))) return { ok: true, schema: undefined };
  }
  const found = schemaAt(base, rest);
  if (found !== undefined) return { ok: true, schema: found };
  return {
    ok: false,
    code: 'IR302',
    message: `"${path}" points at something that is not in ${what}.`,
    fix: describeChoices(base, what),
  };
}

function describeChoices(base: Schema | undefined, what: string): string {
  const names = quoteNames(base?.properties);
  if (names === '') return `Check the path against ${what}.`;
  return `Check the path. ${what.charAt(0).toUpperCase()}${what.slice(1)} has ${names}.`;
}

function resolveData(scope: Scope, page: PageCard, rest: readonly string[], path: string): Resolved {
  const name = rest[0];
  const item = name === undefined ? undefined : ownValue(page.data, name);
  if (name === undefined || item === undefined) {
    const listed = quoteNames(page.data);
    return {
      ok: false,
      code: 'IR302',
      message: `"${path}" asks for data that "${page.name}" does not list.`,
      fix: listed !== '' ? `Use one of ${listed}, or add the call to the page's data.` : `Add the call to the page's data first.`,
    };
  }
  if (item.map !== undefined) {
    // The blocks see what the map gives, not the raw answer. A map that does not exist is IR635.
    const map = ownValue(scope.definition.contract.maps, item.map);
    return map === undefined ? { ok: true, schema: undefined } : follow(map.shape, rest.slice(1), path, `what the map "${item.map}" gives`);
  }
  const call = ownValue(scope.definition.contract.calls, item.call);
  if (call === undefined) return { ok: true, schema: undefined };
  return follow(call.returns, rest.slice(1), path, `what the call "${item.call}" returns`);
}

/** Where each call is, by the page's data names: one of these three words. */
export const CALL_STATUS: Schema = { enum: ['pending', 'ready', 'error'] };

/** `status.<name>`: where the call behind `data.<name>` is, so a page can draw a busy part and a failure (#147). */
function resolveStatus(page: PageCard, rest: readonly string[], path: string): Resolved {
  const name = rest[0];
  if (name !== undefined && rest.length === 1 && ownValue(page.data, name) !== undefined) return { ok: true, schema: CALL_STATUS };
  const listed = Object.keys(page.data ?? {});
  return {
    ok: false,
    code: 'IR302',
    message: `"${path}" asks where a call is, but "${page.name}" lists no data called "${name ?? ''}"${rest.length > 1 ? ', and a status is one word with nothing inside it' : ''}.`,
    fix: listed.length > 0 ? `Use one of ${quoteList(listed.map(item => `status.${item}`))}. It is "pending", "ready" or "error".` : `Add the call to the page's data first.`,
  };
}

/** `address.<name>`: the page's path and query as the view is now, ready for another value of that name (0088). */
function resolveAddress(scope: Scope, page: PageCard, rest: readonly string[], path: string): Resolved {
  const listed = (page.address ?? []).flatMap(name => addressFields(ownValue(scope.definition.contract.state, name)?.address).map(field => field.name));
  if (rest.length === 1 && listed.includes(rest[0] as string)) return { ok: true, schema: { type: 'string', format: 'path' } };
  return {
    ok: false,
    code: 'IR302',
    message: `"${path}" asks for a link from the address of "${page.name}", which keeps no "${rest.join('.')}" there.`,
    fix: listed.length > 0 ? `Use one of ${quoteList(listed.map(name => `address.${name}`))}.` : 'List the slice in the page\'s "address", and give its field a name in the slice\'s "address".',
  };
}

function resolveText(card: Card, rest: readonly string[], path: string): Resolved {
  const slot = rest[0];
  if (rest.length === 1 && slot !== undefined && ownValue(card.text, slot) !== undefined) return { ok: true, schema: { type: 'string' } };
  const slots = Object.keys(card.text ?? {});
  return {
    ok: false,
    code: 'IR302',
    message: `"${path}" points at a text slot that "${card.name}" does not have.`,
    fix: slots.length > 0 ? `Use one of ${quoteList(slots.map(name => `text.${name}`))}.` : `Add the text slot to "${card.name}" first.`,
  };
}

/** Shared state, from contract/state.json. Only a page may read it. */
function resolveState(scope: Scope, rest: readonly string[], path: string): Resolved {
  const card = scope.card;
  if (!isPage(card)) {
    return {
      ok: false,
      code: 'IR303',
      message: `"${card.name}" reads shared state with "${path}", but it is not a page. Only a page may read shared state.`,
      fix: `Give "${card.name}" a setting for this value and bind to it with "props.". Then let the page pass { "$bind": "${path}" } in. Or, if only "${card.name}" uses the value, declare it under "local" and read it with "local.".`,
    };
  }
  const slices = scope.definition.contract.state;
  const found = sliceOfPath(slices, rest.join('.'));
  const name = found?.slice;
  const slice = name === undefined ? undefined : ownValue(slices, name);
  if (name === undefined || slice === undefined) {
    const listed = Object.keys(slices);
    return {
      ok: false,
      code: 'IR302',
      message: `"${path}" asks for shared state that does not exist.`,
      fix: listed.length > 0 ? `Use one of ${quoteList(listed.map(key => `state.${key}`))}, or add the state to an owner in state/<owner>.json.` : 'Add the state to an owner in state/<owner>.json first.',
    };
  }
  return follow(slice.shape, found?.rest ?? [], path, `the shared state "${name}"`);
}

/** The handles a card gives its own parts (0053), each with the `as` names of the `each` nodes that repeat it, outermost first. */
const handleCache = new WeakMap<Card, ReadonlyMap<string, readonly string[]>>();

export function handlesOf(card: Card): ReadonlyMap<string, readonly string[]> {
  const known = handleCache.get(card);
  if (known !== undefined) return known;
  const found = new Map<string, readonly string[]>();
  const walk = (nodes: readonly CompositionNode[], loops: readonly string[]): void => {
    for (const node of nodes) {
      const inside = isBind(node.each) && typeof node.as === 'string' ? [...loops, node.as] : loops;
      if (typeof node.handle === 'string' && !found.has(node.handle)) found.set(node.handle, inside);
      for (const [, children] of childLists(node)) walk(children, inside);
    }
  };
  walk(card.composition ?? [], []);
  handleCache.set(card, found);
  return found;
}

/**
 * `handle.<name>`: the id of the part of this card that carries `"handle": "<name>"` (0053). It points only into the card's
 * own parts, and only from where it can tell which one: a part that an `each` repeats is reached from inside that `each`.
 */
function resolveHandle(scope: Scope, rest: readonly string[], path: string): Resolved {
  const card = scope.card;
  const handles = handlesOf(card);
  const name = rest[0];
  const loops = name === undefined ? undefined : handles.get(name);
  if (name === undefined || rest.length !== 1 || loops === undefined) {
    const listed = quoteNames(handles, 'handle.');
    const asked = name ?? '';
    return {
      ok: false,
      code: 'IR304',
      message: rest.length > 1 ? `"${path}" points inside a part, but a handle gives only the part's id.` : `"${path}" points at a part called "${asked}", but "${card.name}" has no part with that handle.`,
      fix: listed !== '' ? `Use one of ${listed}, or put "handle": "${asked}" on the part it means.` : `Put "handle": "${asked === '' ? 'title' : asked}" on the part it means, then point at it with "handle.${asked === '' ? 'title' : asked}".`,
    };
  }
  const here = Object.keys(scope.loops);
  if (loops.some((loop, index) => here[index] !== loop)) {
    return {
      ok: false,
      code: 'IR304',
      message: `"${path}" points at a part that "each" draws once per item, from outside that "each", so it cannot tell which one.`,
      fix: `Point at "${name}" from inside the same "each", or take the handle off the repeated part.`,
    };
  }
  return { ok: true, schema: { type: 'string' } };
}

/** An atom whose control is the browser's modal window: an overlay, which the overlay stack owns (0053). */
export function isOverlayCard(card: Card | undefined): boolean {
  return card !== undefined && !isPage(card) && card.kind === 'coded' && card.level === 'atom' && card.control === 'dialog';
}

/**
 * The answer for a key, worked out once and then kept. Cards that each place the one below twice are else read twice as often
 * at every level, and the check runs inside the registry (OWASP A04). While an answer is being worked out, and so in a circle,
 * it is nothing.
 */
export function once<K, V>(known: Map<K, V | undefined>, key: K, work: () => V | undefined): V | undefined {
  if (!known.has(key)) {
    known.set(key, undefined);
    known.set(key, work());
  }
  return known.get(key);
}

/** One use of a block, and the card that writes it. */
export interface Use {
  readonly node: CompositionNode;
  readonly card: Card;
}

/** Every use of each block, by the block's name, in the order written. Read once, for a walk that goes from a card to its uses. */
export function usesByBlock(definition: Definition): ReadonlyMap<string, readonly Use[]> {
  const found = new Map<string, Use[]>();
  for (const card of allCards(definition)) {
    const read = (nodes: readonly CompositionNode[]): void => {
      for (const node of nodes) {
        if (node.use !== undefined) {
          const uses = found.get(node.use);
          if (uses === undefined) found.set(node.use, [{ node, card }]);
          else uses.push({ node, card });
        }
        for (const [, children] of childLists(node)) read(children);
      }
    };
    read(card.composition ?? []);
  }
  return found;
}

/**
 * The one overlay at the root of a composition, when it has exactly one: placed with a handle, the composition is that overlay.
 * The root may be another such composition, such as a dialog recipe wrapped to fix its words. `through` then holds those
 * nodes, outermost first, and `overlay` is the overlay atom at the bottom.
 */
export function rootOverlayOf(definition: Definition, card: Card | undefined, known: Map<Card, RootOverlay | undefined> = new Map()): RootOverlay | undefined {
  if (card === undefined || card.kind !== 'composition' || isPage(card)) return undefined;
  return once(known, card, () => {
    const roots = (card.composition ?? []).flatMap(node => {
      const used = node.use === undefined ? undefined : ownValue(definition.entries, node.use);
      if (used === undefined) return [];
      if (isOverlayCard(used)) return [{ overlay: node, through: [] as readonly CompositionNode[] }];
      const below = rootOverlayOf(definition, used, known);
      return below === undefined ? [] : [{ overlay: below.overlay, through: [node, ...below.through] }];
    });
    return roots.length === 1 ? roots[0] : undefined;
  });
}

interface RootOverlay {
  readonly overlay: CompositionNode;
  readonly through: readonly CompositionNode[];
}

/**
 * The overlays a card can open, close and ask about, by handle (0053): each overlay atom it places with a handle, and each
 * composition it places with a handle whose root is one overlay. With each, the node that is the overlay on the stack.
 */
export function overlayHandles(definition: Definition, card: Card): ReadonlyMap<string, { readonly placed: CompositionNode; readonly overlay: CompositionNode; readonly through: readonly CompositionNode[] }> {
  const found = new Map<string, { placed: CompositionNode; overlay: CompositionNode; through: readonly CompositionNode[] }>();
  const known = new Map<Card, RootOverlay | undefined>();
  const walk = (nodes: readonly CompositionNode[]): void => {
    for (const node of nodes) {
      const used = node.use === undefined ? undefined : ownValue(definition.entries, node.use);
      if (typeof node.handle === 'string' && !found.has(node.handle)) {
        const root = isOverlayCard(used) ? { overlay: node, through: [] } : rootOverlayOf(definition, used, known);
        if (root !== undefined) found.set(node.handle, { placed: node, ...root });
      }
      for (const [, children] of childLists(node)) walk(children);
    }
  };
  walk(card.composition ?? []);
  return found;
}

/** IR309: `local.<name>`, a value the composition holds itself (0053). Only a composition that declares it under `local` has it. */
function resolveLocal(scope: Scope, rest: readonly string[], path: string): Resolved {
  const card = scope.card;
  const name = rest[0];
  const local = isPage(card) || name === undefined ? undefined : ownValue(card.local, name);
  // A local value written in another form has no shape to follow. IR350 refuses the card itself, so a read of it is let by here.
  if (local !== undefined && local.shape === undefined) return { ok: true, schema: undefined };
  if (local !== undefined) return follow(local.shape, rest.slice(1), path, `the local value "${name}"`);
  const declared = isPage(card) ? [] : Object.keys(card.local ?? {});
  return {
    ok: false,
    code: 'IR309',
    message: isPage(card) ? `"${card.name}" reads "${path}", but a page holds no local values.` : `"${card.name}" reads "${path}", but its card declares no local value "${name ?? ''}".`,
    fix: isPage(card)
      ? 'Keep the value in shared state and read it with "state.", or move the part into a composition that declares it under "local".'
      : declared.length > 0
        ? `Use one of ${quoteList(declared.map(one => `local.${one}`))}, or declare it under "local" with its shape and start: "local": { "${name ?? 'name'}": { "shape": "boolean", "start": false } }.`
        : `Declare it under "local" with its shape and start: "local": { "${name ?? 'name'}": { "shape": "boolean", "start": false } }.`,
  };
}

/** `open.<handle>`: whether the overlay with that handle is open on the overlay stack (0053). */
function resolveOpen(scope: Scope, rest: readonly string[], path: string): Resolved {
  const name = rest[0];
  const overlays = overlayHandles(scope.definition, scope.card);
  if (name !== undefined && rest.length === 1 && overlays.has(name)) return { ok: true, schema: { type: 'boolean' } };
  const listed = [...overlays.keys()].map(handle => `open.${handle}`);
  const isHandle = name !== undefined && handlesOf(scope.card).has(name);
  return {
    ok: false,
    code: isHandle ? 'IR147' : 'IR304',
    message: isHandle ? `"${path}" asks whether "${name}" is open, but "${name}" in "${scope.card.name}" is not an overlay on the overlay stack.` : `"${path}" asks whether an overlay called "${name ?? ''}" is open, but "${scope.card.name}" has no part with that handle.`,
    fix: listed.length > 0 ? `Use one of ${quoteList(listed)}.` : 'Put a handle on an overlay, or on a composition whose root is one overlay, and ask about it by that handle.',
  };
}

/** `slots.<name>`: whether the use gave the composition's slot of that name anything (0055). */
function resolveSlot(card: Card, rest: readonly string[], path: string): Resolved {
  const slots = card.slots ?? [];
  const name = rest[0];
  if (name !== undefined && rest.length === 1 && hasSlot(slots, name)) return { ok: true, schema: { type: 'boolean' } };
  return {
    ok: false,
    code: 'IR302',
    message: `"${path}" asks about a slot "${card.name}" does not have.`,
    fix: `Use one of ${quoteList(slots.map(slot => `slots.${slot}`))}.`,
  };
}

/** `overlays.open` and `overlays.count`: whether any overlay on the page is open, and how many (0053). */
const OVERLAYS: Schema = { type: 'object', properties: { open: { type: 'boolean' }, count: { type: 'number' } } };

/** The days and the bounds of a constraint a page can show, by rule (0125). */
function constraintParts(constraint: Constraint): Readonly<Record<string, Schema>> {
  if (constraint.rule === 'open-day' && Array.isArray(constraint['days'])) return { days: { type: 'array', items: { type: 'object', properties: { date: { type: 'string' }, to: { type: 'string' }, reason: { type: 'string' } }, required: ['date', 'reason'] } } };
  const bound: Schema = { type: typeof (constraint['min'] ?? constraint['max']) === 'number' ? 'number' : 'string' };
  if (constraint.rule === 'at-least' || constraint.rule === 'not-past') return { min: bound };
  return constraint.rule === 'at-most' ? { max: bound } : {};
}

/** `constraint.<name>.<part>`: what a calendar or a date field is held to, from the constraint that also judges it (0125). */
function resolveConstraint(definition: Definition, rest: readonly string[], path: string): Resolved {
  const name = rest.slice(0, -1).join('.');
  const part = rest.at(-1) ?? '';
  const constraint = ownValue(definition.contract.constraints, name);
  const parts = constraint === undefined ? {} : constraintParts(constraint);
  const schema = ownValue(parts, part);
  if (schema !== undefined) return { ok: true, schema };
  return {
    ok: false,
    code: 'IR302',
    message: constraint === undefined ? `"${path}" names the constraint "${name}", which does not exist.` : `"${path}" asks "${name}" for "${part}", which its rule "${constraint.rule}" does not give a page.`,
    fix: 'Bind "constraint.<name>.days" of an open-day that lists its days, "constraint.<name>.min" of not-past or at-least, or "constraint.<name>.max" of at-most. For days from a call, bind the page\'s data.',
  };
}

/** Works out what a `$bind` path points at. */
export function resolveBind(scope: Scope, path: string): Resolved {
  const [head = '', ...rest] = path.split('.');
  const card = scope.card;
  if (Object.hasOwn(scope.loops, head)) {
    const base = ownValue(scope.loops, head);
    return base === undefined ? { ok: true, schema: undefined } : follow(base, rest, path, `one "${head}"`);
  }
  if (head === 'event' && scope.event !== undefined) return follow(scope.event, rest, path, 'what the event carries');
  if (head === 'state') return resolveState(scope, rest, path);
  if (head === 'handle') return resolveHandle(scope, rest, path);
  if (head === 'local') return resolveLocal(scope, rest, path);
  if (head === 'open') return resolveOpen(scope, rest, path);
  if (head === 'overlays') return follow(OVERLAYS, rest, path, 'what the overlay stack says');
  if (isPage(card)) {
    if (head === 'content') return follow(card.content?.shape, rest, path, `the content of "${card.name}"`);
    if (head === 'data') return resolveData(scope, card, rest, path);
    if (head === 'status') return resolveStatus(card, rest, path);
    if (head === 'address') return resolveAddress(scope, card, rest, path);
    if (head === 'constraint') return resolveConstraint(scope.definition, rest, path);
  } else {
    if (head === 'props') return follow(card.props, rest, path, `the settings of "${card.name}"`);
    if (head === 'text') return resolveText(card, rest, path);
    if (head === 'slots' && (card.slots ?? []).length > 0) return resolveSlot(card, rest, path);
  }
  return {
    ok: false,
    code: 'IR301',
    message: `"${path}" starts with "${head}", which cannot be used here.`,
    fix: `Start the path with one of ${quoteList(validStarts(scope))}.`,
  };
}

/**
 * Resolves a bind and, when something is wrong, adds the problem to the list.
 * Returns the shape of what the bind gives, when it is known.
 * With `via`, that is what the helper returns, not what the path points at.
 *
 * IR310 `via` names a helper that does not exist
 * IR311 what the helper is handed does not fit what it takes
 * IR317 the value itself does not fit what the helper takes as its value (0069)
 * IR320 the helper is asked for a field the items of the value do not have (0074)
 */
export function bindShape(scope: Scope, bind: Bind, where: string, out: Problem[]): Schema | undefined {
  const resolved = resolveBind(scope, bind.$bind);
  if (!resolved.ok) out.push(error(resolved.code, resolved.message, where, resolved.fix));
  // Shown by a formatter (0067): what it gives is words. Its args are read where they are written, as a helper's are.
  if (bind.as !== undefined) {
    for (const [arg, value] of Object.entries(bind.args ?? {})) if (isBind(value)) bindShape(scope, value, `${where}.args.${arg}`, out);
    return formattedShape(scope.definition, bind, resolved.ok && !isOpen(resolved.schema) ? resolved.schema : undefined, where, out);
  }
  if (bind.via === undefined) {
    if (bind.args !== undefined) {
      out.push(error('IR311', `"${bind.$bind}" has "args" but names no helper to hand them to.`, where, 'Add "via" with the name of a helper, or remove "args".'));
    }
    return resolved.ok ? resolved.schema : undefined;
  }
  const helpers = scope.definition.helpers;
  const helper = ownValue(helpers, bind.via);
  if (helper === undefined) {
    const close = closestIn(scope.definition, String(bind.via), helpers);
    const fix =
      close.length > 0
        ? `Use a helper that exists. The closest ${close.length === 1 ? 'is' : 'are'} ${quoteList(close)}. If none fits, register one of your own first, as steps made of the product's helpers.`
        : 'Use find to look for a helper. If none fits, register one of your own first, as steps made of the product\'s helpers, with its shapes and worked cases.';
    out.push(error('IR310', `"${bind.$bind}" is passed through a helper called "${String(bind.via)}", which does not exist.`, where, fix));
    return undefined;
  }
  const much = bindProblem(bind, helpers);
  if (much !== undefined && much.kind !== 'circle') {
    out.push(error('IR324', `"${bind.$bind}" goes through helpers of your own inside each other, and ${much.kind === 'holds' ? `the answer could hold "${much.what ?? ''}" ${much.is} times over` : `comes to ${much.is} operations or more`}. The most is ${much.most}.`, where, 'Hand each helper plain values, and not what another one gave. Ask a backend, with a call, for anything larger.'));
    return undefined;
  }
  const value = resolved.ok && !isOpen(resolved.schema) ? resolved.schema : undefined;
  if (value !== undefined) checkSameKind(bind, value, where, out);
  checkHelperArgs(scope, bind, bind.via, helper.takes, value, where, out);
  if (value !== undefined) checkKept(scope, bind, value, where, out);
  if (helper.value !== undefined && value !== undefined && !(helper.orGroup === true && value.type === 'object')) {
    const issues = provides(value, helper.value, bind.$bind);
    if (issues.length > 0) {
      out.push(
        error(
          'IR317',
          `"${bind.$bind}" is passed through the helper "${bind.via}", which takes ${shapeWord(helper.value)}, but "${bind.$bind}" is ${shapeWord(value)}.`,
          where,
          `Bind a value that is ${shapeWord(helper.value)}, or use a helper that takes what "${bind.$bind}" is. Each helper says what it takes: read it by name with get, or in docs/reference/helpers.md.`,
        ),
      );
    }
  }
  return helperGives(scope, bind, helper, value);
}

/** The helpers that compare their value, or each of its items, with one handed to them, and take nothing but the very same. */
const COMPARES: Readonly<Record<string, { readonly arg: string; readonly items?: true }>> = { equals: { arg: 'to' }, match: { arg: 'to' }, holds: { arg: 'item', items: true } };

/**
 * IR360: a comparison with a value of another kind, such as the words "404" against the number 404, is never true, so what
 * it shows never shows.
 */
function checkSameKind(bind: Bind, value: Schema, where: string, out: Problem[]): void {
  const compares = ownValue(COMPARES, bind.via ?? '');
  if (compares === undefined) return;
  const against = ownValue(bind.args, compares.arg);
  if (typeof against !== 'string' && typeof against !== 'number' && typeof against !== 'boolean') return;
  const held = compares.items === true ? value.items : value;
  if (held === undefined) return;
  const listed = held.enum;
  const never =
    listed !== undefined
      ? !listed.includes(against) && listed.some(one => String(one) === String(against))
      : (held.type === 'number' || held.type === 'integer' ? 'number' : held.type === 'string' || held.type === 'boolean' ? held.type : typeof against) !== typeof against;
  if (!never) return;
  const right = listed?.find(one => String(one) === String(against)) ?? (held.type === 'string' ? String(against) : held.type === 'boolean' ? String(against) === 'true' : Number(against));
  out.push(
    error(
      'IR360',
      `"${bind.$bind}" is compared by "${String(bind.via)}" with ${JSON.stringify(against)}, but it holds ${shapeWord(listed === undefined ? held : { type: typeof right as 'string' | 'number' | 'boolean' })}, so the two are never the same.`,
      `${where}.args.${compares.arg}`,
      typeof right === 'number' && Number.isNaN(right) ? `Compare it with ${shapeWord(held)}.` : `Write ${JSON.stringify(right)} in place of ${JSON.stringify(against)}.`,
    ),
  );
}

/** A shape in a word or two, for a message: "a list", "a number". */
function shapeWord(schema: Schema): string {
  switch (schema.type) {
    case 'array':
      return 'a list';
    case 'object':
      return 'a group';
    case 'boolean':
      return 'yes or no';
    case 'string':
      return 'words';
    case 'number':
      return 'a number';
    case 'integer':
      return 'a whole number (an integer)';
    default:
      return 'a value of its shape';
  }
}

/**
 * The shape a helper gives. One that keeps the shape of its value (0069) gives the shape of what it was passed, so a list
 * of rows with some kept is still a list of rows; when that is not known, nothing is known. `plus` is the one that keeps it
 * only when its args cannot take the answer out of that shape. `grid-rows` gives the rows it was handed, or their keys, by
 * the part typed (#375).
 */
function helperGives(scope: Scope, bind: Bind, helper: { readonly returns: Schema; readonly keepsShape?: boolean }, value: Schema | undefined): Schema | undefined {
  if (bind.via === 'grid-rows') {
    const part = bind.args?.['part'];
    if (part === 'keys') return { type: 'array', items: { type: 'string' } };
    if (part === 'rows' && value !== undefined) return value;
  }
  // `grouped` gives groups, each holding items of the list it was handed (0133), and a total of one field when it is asked for (0155).
  if (bind.via === 'grouped' && value?.type === 'array') {
    const summed = ownValue(bind.args ?? {}, 'total');
    const total = summed !== undefined && summed !== '';
    return { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, items: value, ...(total ? { total: { type: 'number' } } : {}) }, required: ['key', 'items', ...(total ? ['total'] : [])] } };
  }
  // `values` gives what one field holds across the list, each once. A field that is a list gives each of what is in it.
  if (bind.via === 'values' && value?.type === 'array' && value.items !== undefined) {
    const field = bind.args?.['field'];
    const held = typeof field === 'string' && field !== '' ? ownValue(value.items.properties ?? {}, field) : value.items;
    const item = held?.type === 'array' ? held.items : held;
    if (item !== undefined && !isOpen(item)) return { type: 'array', items: item };
  }
  // `by-day` and `grouped-levels` hand on the items they were given, with fields of their own, so each item is described.
  if (bind.via === 'by-day' || bind.via === 'grouped-levels') {
    const item = value?.items?.type === 'object' ? value.items : undefined;
    const added: Record<string, Schema> =
      bind.via === 'by-day' ? { key: { type: 'string' }, of: { type: 'string' }, day: { type: 'string' } } : { key: { type: 'string' }, level: { type: 'integer' }, label: { type: 'string' }, count: { type: 'integer' } };
    // A group's row has none of the item's own fields, so only what every row has is required of a grouped list.
    const required = bind.via === 'by-day' ? [...new Set([...(item?.required ?? []), ...Object.keys(added)])] : ['key', 'level', 'label'];
    return { type: 'array', items: { type: 'object', properties: { ...item?.properties, ...added }, required, ...(item?.values === undefined ? {} : { values: item.values }) } };
  }
  if (helper.keepsShape !== true) return isOpen(helper.returns) ? undefined : helper.returns;
  return bind.via === 'plus' && value !== undefined ? plusGives(scope, bind.args ?? {}, value) : value;
}

/** True when an arg of `plus` can be a fraction, as far as the definition says: typed as one, or bound to any number. */
function mayBeFraction(scope: Scope, arg: unknown): boolean {
  if (!isBind(arg)) return typeof arg === 'number' && !Number.isInteger(arg);
  const shape = quietShape(scope, arg);
  if (shape?.enum !== undefined) return shape.enum.some(one => typeof one === 'number' && !Number.isInteger(one));
  return shape?.type === 'number';
}

/**
 * What `plus` gives for a value of this shape. A whole number stays whole only with no fraction among `by`, `least` and
 * `most`. A fixed set of numbers stays one only when typed bounds hold every answer inside the set.
 */
function plusGives(scope: Scope, args: Readonly<Record<string, unknown>>, value: Schema): Schema {
  const fraction = ['by', 'least', 'most'].some(name => mayBeFraction(scope, ownValue(args, name)));
  if (value.enum === undefined) return value.type === 'integer' && fraction ? { type: 'number' } : value;
  const set = value.enum;
  const { least, most } = args;
  const held =
    !fraction &&
    set.every(one => Number.isInteger(one)) &&
    typeof least === 'number' &&
    typeof most === 'number' &&
    least <= most &&
    most - least < set.length &&
    Array.from({ length: most - least + 1 }, (_, index) => least + index).every(one => set.includes(one));
  if (held) return value;
  return { type: !fraction && set.every(one => Number.isInteger(one)) ? 'integer' : 'number' };
}

/**
 * IR311 for the helpers that keep the shape of their value (0069) and put something new into it: the item `toggled` adds,
 * the items `added` brings, and the field `with-field` sets. Each must fit the shape it goes into, or the answer would not
 * have the shape the check goes on to trust.
 */
function checkKept(scope: Scope, bind: Bind, value: Schema, where: string, out: Problem[]): void {
  const args = bind.args ?? {};
  const refuse = (arg: string, message: string, fix: string): void => {
    out.push(error('IR311', message, `${where}.args.${arg}`, fix));
  };
  const hold = (arg: string, wanted: Schema): void => {
    if (!Object.hasOwn(args, arg)) return;
    // A group or a list written out may hold binds (0074), each read where it sits. A bind that leads nowhere is said already.
    const issues = writtenIssues(scope, ownValue(args, arg), wanted, arg, `${where}.args.${arg}`, []);
    if (issues.length > 0) refuse(arg, `What is handed to the helper "${String(bind.via)}" does not fit "${bind.$bind}": ${plainIssues(issues)}.`, `Hand over a value of the shape "${bind.$bind}" holds.`);
  };
  if (bind.via === 'toggled' && value.items !== undefined) hold('item', value.items);
  if (bind.via === 'added' && value.items !== undefined) hold('with', value);
  // A new item may leave its key to the helper, and a change gives only the fields it changes (0211).
  if (value.items !== undefined && (bind.via === 'appended' || bind.via === 'changed')) {
    const { required, ...some } = value.items;
    hold(bind.via === 'appended' ? 'item' : 'with', bind.via === 'appended' && required !== undefined ? { ...some, required: required.filter(name => name !== 'key') } : some);
  }
  if (bind.via !== 'with-field' || value.type !== 'object' || !('to' in args)) return;
  const key = args['key'];
  // A key that may be any words does not say which field is set, so nothing can be held to it.
  const named = isBind(key) ? (quietShape(scope, key)?.enum ?? []) : [key];
  for (const one of named) {
    if (typeof one !== 'string') continue;
    const fields = value.properties ?? {};
    const field = Object.hasOwn(fields, one) ? fields[one] : value.values;
    if (field !== undefined) hold('to', field);
    else if (value.properties !== undefined) refuse('key', `"${bind.$bind}" has no field "${one}", so "with-field" would give a group of another shape.`, `Set one of ${quoteList(Object.keys(fields))}.`);
  }
}

/**
 * What is wrong with an arg as written, against what the helper takes. A list or a group may hold binds (0074): each is
 * read where it sits, and the plain parts beside it are held to the shape as any literal is.
 */
export function writtenIssues(scope: Scope, value: unknown, wanted: Schema, path: string, at: string, out: Problem[]): string[] {
  if (isBind(value)) {
    const given = bindShape(scope, value, at, out);
    return given === undefined ? [] : provides(given, wanted, path);
  }
  if (wanted.type === 'array' && Array.isArray(value)) {
    return value.flatMap((item, index) => writtenIssues(scope, item, wanted.items ?? {}, `${path}[${index}]`, `${at}[${index}]`, out));
  }
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    const entries = Object.entries(value);
    if (wanted.type === 'object') {
      const properties = wanted.properties ?? {};
      return [
        ...(wanted.required ?? []).filter(key => !Object.hasOwn(value, key)).map(key => `${path} is missing "${key}"`),
        ...entries.flatMap(([key, inner]) => {
          const shape = (Object.hasOwn(properties, key) ? properties[key] : undefined) ?? wanted.values;
          if (shape === undefined) return [`${path} has "${key}", which is not allowed here`];
          return writtenIssues(scope, inner, shape, `${path}.${key}`, `${at}.${key}`, out);
        }),
      ];
    }
    // Any shape is taken: the binds inside are still read, so one that leads nowhere is found.
    if (wanted.type === undefined && wanted.enum === undefined) return entries.flatMap(([key, inner]) => writtenIssues(scope, inner, {}, `${path}.${key}`, `${at}.${key}`, out));
  }
  if (wanted.type === undefined && wanted.enum === undefined && Array.isArray(value)) {
    return value.flatMap((item, index) => writtenIssues(scope, item, {}, `${path}[${index}]`, `${at}[${index}]`, out));
  }
  return validate(value, wanted, path);
}

/** IR320: each typed field name (the format `field-of-value`) is one the items of the helper's value have (0074). */
function checkFields(written: unknown, wanted: Schema, item: Schema, name: string, path: string, at: string, out: Problem[]): void {
  if (wanted.format === 'field-of-value') {
    const fields = Object.keys(item.properties ?? {});
    if (typeof written !== 'string' || written === '' || fields.includes(written)) return;
    const known = fields.map(field => `"${field}"`);
    const listed = known.length > 1 ? `${known.slice(0, -1).join(', ')} and ${known[known.length - 1]}` : known.join('');
    out.push(error('IR320', `The helper "${name}" is asked for the field "${written}", which the items of "${path}" do not have.`, at, `Use one of ${listed}.`));
    return;
  }
  if (Array.isArray(written)) written.forEach((one, index) => checkFields(one, wanted.items ?? {}, item, name, path, `${at}[${index}]`, out));
  else if (typeof written === 'object' && written !== null && !isBind(written)) {
    for (const [key, inner] of Object.entries(written)) checkFields(inner, ownValue(wanted.properties, key) ?? {}, item, name, path, `${at}.${key}`, out);
  }
}

function checkHelperArgs(scope: Scope, bind: Bind, name: string, takes: Schema | undefined, value: Schema | undefined, where: string, out: Problem[]): void {
  const args = bind.args ?? {};
  const known = takes?.properties ?? {};
  // Field names are held to the items only when the items are fully described: a map may hold any name.
  const item = value?.type === 'array' && value.items?.type === 'object' && value.items.values === undefined && value.items.properties !== undefined ? value.items : undefined;
  for (const [arg, written] of Object.entries(args)) {
    const at = `${where}.args.${arg}`;
    const wanted = ownValue(known, arg);
    if (wanted === undefined) {
      if (isBind(written)) bindShape(scope, written, at, out);
      const names = Object.keys(known);
      const fix = names.length > 0 ? `The helper "${name}" takes ${quoteList(names)}.` : `The helper "${name}" takes nothing. Remove "${arg}".`;
      out.push(error('IR311', `The helper "${name}" is handed "${arg}", which it does not take.`, at, fix));
      continue;
    }
    const issues = writtenIssues(scope, written, wanted, arg, at, out);
    if (issues.length > 0) {
      out.push(error('IR311', `What is handed to the helper "${name}" does not fit: ${plainIssues(issues)}.`, at, `Hand over a value with the shape the helper takes.`));
    }
    if (item !== undefined) checkFields(written, wanted, item, name, bind.$bind, at, out);
  }
  for (const arg of takes?.required ?? []) {
    if (!Object.hasOwn(args, arg)) out.push(error('IR311', `The helper "${name}" needs "${arg}", but it is not handed over.`, where, `Add "${arg}" to the bind's "args".`));
  }
}

/** The shape a bind gives, without reporting anything. */
export function quietShape(scope: Scope, bind: Bind): Schema | undefined {
  if (bind.as !== undefined) return { type: 'string' };
  const resolved = resolveBind(scope, bind.$bind);
  const value = resolved.ok ? resolved.schema : undefined;
  if (bind.via !== undefined) {
    const helper = ownValue(scope.definition.helpers, bind.via);
    return helper === undefined ? undefined : helperGives(scope, bind, helper, isOpen(value) ? undefined : value);
  }
  return value;
}

function loopScope(outer: Scope, node: CompositionNode): Scope {
  if (!isBind(node.each) || typeof node.as !== 'string') return outer;
  const list = quietShape(outer, node.each);
  const item = list?.type === 'array' ? list.items : undefined;
  return { ...outer, loops: { ...outer.loops, [node.as]: isOpen(item) ? undefined : item } };
}

function walkNodes(nodes: readonly CompositionNode[], where: string, outer: Scope, visit: (visit: Visit) => void, parent?: Visit['parent']): void {
  nodes.forEach((node, index) => {
    const here = `${where}[${index}]`;
    const scope = loopScope(outer, node);
    visit({ definition: outer.definition, card: outer.card, node, where: here, scope, outer, ...(parent === undefined ? {} : { parent }) });
    for (const [slot, children] of childLists(node)) {
      if (children === node.otherwise) walkNodes(children, `${here}.otherwise`, scope, visit);
      else walkNodes(children, `${here}.slots.${slot}`, scope, visit, { node, slot });
    }
  });
}

/** Visits every node of a card, top down, with the scope each one sees. */
export function walkCard(definition: Definition, card: Card, visit: (visit: Visit) => void): void {
  walkNodes(card.composition ?? [], `${card.file}: composition`, { definition, card, loops: {} }, visit);
}

export function allCards(definition: Definition): Card[] {
  return Object.values(definition.entries);
}
