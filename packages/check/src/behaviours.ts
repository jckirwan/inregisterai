import { BEHAVIOUR_PLACES, BEHAVIOUR_READ_TYPES, childLists, isActionRef, isBind, isShaped, isWordRef, stepsOf, ownValue } from '@inregister/definition';
import { raisedIn } from '@inregister/definition/raised';
import type { BehaviourCard, BehaviourUse, BlockCard, CompositionNode, Definition } from '@inregister/definition';
import { error, quoteList, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards, bindShape, isOverlayCard, walkCard } from './walk.ts';
import type { Card, Visit } from './walk.ts';
import { closestIn } from './lookup.ts';

/**
 * Behaviours (0053): the behaviour registry, and every use of a behaviour on a composition node.
 *
 * IR150 a behaviour's card is not sound: no purpose, a read of a kind the product does not know, ARIA at a place it does not
 *       have, no WCAG criterion, a need that points at nothing, a motion setting no brand sets, or no code for a target
 * IR151 a node uses a behaviour that is not in the behaviour registry, puts it on something that is not an atom, on a control
 *       it does not sit on, or does not give it a value it needs, or gives one of the wrong kind
 * IR152 two behaviours on one atom take the same key, or keep the same ARIA attribute true at the same place: each has one owner
 * IR153 a behaviour that holds a person (trap-focus) has no way out: nothing sets what it reads back to false
 * IR154 a behaviour sits on an atom whose `remakes` setting can change after the first draw, so the control it writes to is
 *       made again under it
 * IR155 a behaviour is given a value its card does not read, or a composition says it raises an event nothing in it raises
 * IR157 `skip-offscreen` is on anything but a framed card, which would cut what it draws outside itself
 * IR158 `hold-together` holds fewer than two buttons, holds the buttons of more than one row of a list, or has inside it a
 *       control that saves and cannot be held
 * IR159 the keys of a `shortcut` hold none of Mod, Control, Alt or Meta, or are not keys, so a letter typed on its own
 *       would press the button (WCAG 2.1.4)
 * IR271 `spotlight` on `anchor-position` without `trap-focus`: the page is dimmed and still in reach
 * IR163 a behaviour is given chosen values without the setting that keeps them, or told Tab takes one of several
 * IR156 a behaviour needs something beside it that is missing: another behaviour on the same atom, or one part per item, such
 *       as tabs without one panel per tab
 *
 * IR192 an overlay that opens by itself answers `due` with anything but opening itself (0177)
 * IR193 an overlay that opens by itself has no button or step that closes it
 * IR194 an alert window opens by itself
 * IR195 `open-by-itself` names no moment to open at, so it never would
 *
 * IR109 (an event no block raises) counts the events the behaviours on a node raise; that is in structure.ts.
 */
export function checkBehaviours(definition: Definition): Problem[] {
  const out = problemList();
  const registry = definition.behaviours ?? {};
  for (const card of Object.values(registry)) checkCard(definition, card, out);
  for (const card of allCards(definition)) {
    walkCard(definition, card, visit => checkUses(visit, registry, out));
    checkRaisedEvents(definition, card, registry, out);
  }
  return out;
}

const NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const ATTRIBUTE = /^(?:aria-[a-z]+|role|tabindex|hidden|inert|id)$/;
const CRITERION = /^[1-4]\.\d{1,2}\.\d{1,2}$/;

const text = (value: unknown): boolean => typeof value === 'string' && value.trim() !== '';

/** IR150: the card itself. A locked card from a released library was checked when the release was made. */
function checkCard(definition: Definition, card: BehaviourCard, out: Problem[]): void {
  if (definition.locked.includes(card.name)) return;
  const at = card.file;
  const fail = (message: string, where: string, fix: string): void => void out.push(error('IR150', message, where, fix));
  if (!NAME.test(card.name)) fail(`The behaviour "${card.name}" has a name that is not lower-case words joined by "-".`, `${at}: name`, 'Name it like "trap-focus".');
  if (ownValue(definition.entries, card.name) !== undefined) fail(`The behaviour "${card.name}" has the name of a block on the shared list.`, `${at}: name`, `Give the behaviour a name of its own, such as "${card.name}-behaviour".`);
  if (!text(card.purpose)) fail(`The behaviour "${card.name}" does not say what it is for.`, `${at}: purpose`, 'Give it a "purpose": one or two plain sentences on the one thing it does.');
  const reads = typeof card.reads === 'object' && card.reads !== null ? card.reads : {};
  if (typeof card.reads !== 'object' || card.reads === null) fail(`The behaviour "${card.name}" has no "reads".`, `${at}: reads`, 'Write "reads": {} when it reads nothing, or name each value it reads with its type and description.');
  for (const [name, read] of Object.entries(reads)) {
    const where = `${at}: reads.${name}`;
    if (!(BEHAVIOUR_READ_TYPES as readonly string[]).includes(read?.type)) fail(`"${card.name}" reads "${name}" as ${JSON.stringify(read?.type)}, which is not a kind of value a behaviour reads.`, where, `Use one of ${quoteList(BEHAVIOUR_READ_TYPES)}.`);
    if (!text(read?.description)) fail(`"${card.name}" reads "${name}" but does not say what it is.`, where, 'Give the read a "description".');
    if (read?.enum !== undefined && (read.type !== 'string' || !Array.isArray(read.enum) || !read.enum.every(text))) fail(`"${card.name}" gives "${name}" a list of values, but only a string read takes one.`, where, 'Give "enum" only to a read of type "string", as a list of words.');
    if (read?.press !== undefined && (read.type !== 'handle' || typeof read.press !== 'boolean')) fail(`"${card.name}" says "${name}" is pressed, but only a handle read says so.`, where, 'Give "press": true only to a read of type "handle".');
  }
  const places = new Set<string>([...BEHAVIOUR_PLACES, ...Object.entries(reads).filter(([, read]) => read?.type === 'handle' || read?.type === 'parts').map(([name]) => name)]);
  for (const [place, attributes] of Object.entries(card.aria ?? {})) {
    const where = `${at}: aria.${place}`;
    if (!places.has(place)) fail(`"${card.name}" keeps ARIA true at "${place}", which is not a place it can reach.`, where, `Use one of ${quoteList([...places])}. A part is reached through a read of type "handle" or "parts".`);
    if (!Array.isArray(attributes) || !attributes.every(one => typeof one === 'string' && ATTRIBUTE.test(one))) fail(`"${card.name}" lists ARIA at "${place}" that is not a list of attribute names.`, where, 'List the attributes it keeps true, such as ["aria-expanded", "aria-controls"], role, tabindex, hidden, inert or id.');
  }
  for (const field of ['keys', 'gestures', 'motion', 'attachesTo'] as const) {
    const list = card[field];
    if (list !== undefined && (!Array.isArray(list) || !list.every(text))) fail(`"${card.name}" has a "${field}" that is not a list of words.`, `${at}: ${field}`, `Write "${field}" as a list, such as ${field === 'keys' ? '["Escape"]' : field === 'motion' ? '["motion-quick"]' : field === 'attachesTo' ? '["button"]' : '["drag"]'}.`);
  }
  if (card.items !== undefined && typeof card.items !== 'boolean') fail(`"${card.name}" says "items" is ${JSON.stringify(card.items)}.`, `${at}: items`, 'Write "items": true for a behaviour that works over the blocks in its atom\'s slots, or leave it out.');
  if (!Array.isArray(card.wcag) || card.wcag.length === 0) fail(`The behaviour "${card.name}" names no WCAG criterion it meets.`, `${at}: wcag`, 'List each WCAG 2.2 criterion it meets: { "criterion": "2.1.1", "name": "Keyboard", "how": "..." }.');
  for (const [index, met] of (Array.isArray(card.wcag) ? card.wcag : []).entries()) {
    if (!CRITERION.test(String(met?.criterion)) || !text(met?.name) || !text(met?.how)) fail(`Criterion ${index + 1} of "${card.name}" needs a number such as "2.1.1", a name and how it is met.`, `${at}: wcag[${index}]`, 'Write { "criterion": "2.1.1", "name": "Keyboard", "how": "..." }, with "alternative" when something must sit beside it.');
  }
  const registry = definition.behaviours ?? {};
  for (const [index, need] of (card.needs ?? []).entries()) {
    const where = `${at}: needs[${index}]`;
    if (!text(need?.why)) fail(`Need ${index + 1} of "${card.name}" does not say why.`, where, 'Give the need a "why".');
    if ('behaviour' in need) {
      if (ownValue(registry, need.behaviour) === undefined) fail(`"${card.name}" needs the behaviour "${need.behaviour}" beside it, which is not in the behaviour registry.`, where, `Name one of ${quoteList(Object.keys(registry))}.`);
    } else if ('onePerItem' in need) {
      if (ownValue(reads, need.onePerItem)?.type !== 'parts' || card.items !== true) fail(`"${card.name}" needs one "${need.onePerItem}" per item, but it is not a read of type "parts" on a behaviour that works over items.`, where, `Read "${need.onePerItem}" as { "type": "parts" }, and say "items": true.`);
    } else if ('wayOut' in need) {
      if (ownValue(reads, need.wayOut)?.type !== 'boolean') fail(`"${card.name}" needs a way out of "${need.wayOut}", but that is not a boolean it reads.`, where, `Read "${need.wayOut}" as { "type": "boolean" }.`);
    } else fail(`Need ${index + 1} of "${card.name}" names no behaviour, no part per item and no way out.`, where, 'Write { "behaviour": "<name>" }, { "onePerItem": "<parts read>" } or { "wayOut": "<boolean read>" }, each with a "why".');
  }
  for (const setting of card.motion ?? []) {
    const named = `--${setting}`;
    const missing = definition.manifest.brands.filter(brand => ownValue(ownValue(definition.brands, brand), named) === undefined && ownValue(definition.sharedTokens, named) === undefined);
    if (missing.length > 0) fail(`"${card.name}" reads the motion setting "${setting}", which ${missing.length === definition.manifest.brands.length ? 'no brand sets' : `brand ${quoteList(missing)} does not set`}.`, `${at}: motion`, 'Name a motion setting every brand sets, such as "motion-quick" or "motion-steady", or add it to every brand first.');
  }
  // The web is the one target behaviours run on today; a card for another target is welcome once it has code there.
  if ((definition.manifest.targets ?? ['web']).includes('web') && card.targets?.['web'] === undefined) fail(`The behaviour "${card.name}" has no code for the web.`, `${at}: targets`, 'Add "targets": { "web": "<file>" }, with the path relative to the card.');
  for (const [target, path] of Object.entries(card.targets ?? {})) {
    if (ownValue(ownValue(definition.behaviourSources, card.name), target) === undefined) fail(`The behaviour "${card.name}" names its ${target} code as "${path}", which is missing.`, `${at}: targets.${target}`, 'Put the file there, or point "targets" at the file that holds it.');
  }
}

/** The block card a node draws, when it draws one. */
const usedBy = (definition: Definition, node: CompositionNode): BlockCard | undefined => (node.use === undefined ? undefined : ownValue(definition.entries, node.use));

/** Every node of a card, with its place, including those in slots and `otherwise`. */
function* nodesOf(nodes: readonly CompositionNode[]): Generator<CompositionNode> {
  for (const node of nodes) {
    yield node;
    for (const [, children] of childLists(node)) yield* nodesOf(children);
  }
}

/** The part each handle of a card names, the first where two have it. Asked for by every use, so worked out once for a card. */
const partCache = new WeakMap<Card, ReadonlyMap<string, CompositionNode>>();

function partsByHandle(card: Card): ReadonlyMap<string, CompositionNode> {
  let found = partCache.get(card);
  if (found === undefined) {
    const parts = new Map<string, CompositionNode>();
    for (const node of nodesOf(card.composition ?? [])) if (typeof node.handle === 'string' && !parts.has(node.handle)) parts.set(node.handle, node);
    partCache.set(card, (found = parts));
  }
  return found;
}

const LOOPS_PROPS = new WeakMap<Card, boolean>();

/** Whether a loop on the card is called `props`, so a path starting so may be its item. Worked out once for each card. */
function namesALoopProps(card: Card): boolean {
  let found = LOOPS_PROPS.get(card);
  if (found === undefined) LOOPS_PROPS.set(card, (found = [...nodesOf(card.composition ?? [])].some(one => one.as === 'props')));
  return found;
}

/** The handle a bind points at, as `handle.<name>`. */
const handleIn = (value: unknown): string | undefined => (isBind(value) && value.$bind.startsWith('handle.') && !isShaped(value) ? value.$bind.slice('handle.'.length) : undefined);

/**
 * Every place a value could be set back to false from an event: the state paths actions set to false, the local values a
 * `set` makes false, and `open.<handle>` for each overlay something asks the overlay stack to close (0053).
 */
const settersIn = new WeakMap<Definition, Map<Card, ReadonlySet<string>>>();

function falseSetters(definition: Definition, card: Card): ReadonlySet<string> {
  let held = settersIn.get(definition);
  if (held === undefined) settersIn.set(definition, (held = new Map()));
  const known = held.get(card);
  if (known !== undefined) return known;
  const found = new Set<string>();
  held.set(card, found);
  for (const node of nodesOf(card.composition ?? [])) {
    for (const ref of Object.values(node.on ?? {}).flatMap(stepsOf)) {
      if (typeof ref !== 'object' || ref === null) continue;
      // A value turned over by its own press, as a play and pause button does, is set back to false by it too.
      if ('set' in ref) for (const [path, value] of Object.entries(ref.set)) if (value === false || (isBind(value) && value.$bind === path && value.via === 'not')) found.add(path);
      if ('close' in ref) found.add(`open.${ref.close}`);
      if (!isActionRef(ref)) continue;
      const action = ownValue(definition.contract.actions, ref.action);
      for (const [path, value] of Object.entries(action?.sets ?? {})) if (value === false) found.add(`state.${path}`);
    }
  }
  return found;
}

function checkUses(visit: Visit, registry: Readonly<Record<string, BehaviourCard>>, out: Problem[]): void {
  const { definition, card, node, where } = visit;
  const uses = node.behaviours;
  if (uses === undefined) return;
  const at = `${where}.behaviours`;
  if (!Array.isArray(uses)) {
    out.push(error('IR151', `A node in "${card.name}" has "behaviours" that is not a list.`, at, 'Write "behaviours": ["dismiss", { "trap-focus": { "active": "@props.open" } }].'));
    return;
  }
  const atom = usedBy(definition, node);
  if (atom === undefined || atom.kind !== 'coded' || atom.level !== 'atom') {
    const what = node.use === undefined ? 'an outlet' : atom === undefined ? `"${node.use}"` : `"${node.use}", a ${atom.kind === 'composition' ? 'composition' : atom.level}`;
    out.push(error('IR151', `"${card.name}" puts behaviours on ${what}. A behaviour attaches only to an atom.`, at, 'Put the behaviours on the atom inside it that they act on, such as its overlay, row or button.'));
    return;
  }
  const keys = new Map<string, string>();
  const aria = new Map<string, string>();
  uses.forEach((use: BehaviourUse, index) => {
    const here = `${at}[${index}]`;
    const behaviour = ownValue(registry, use.use);
    if (behaviour === undefined) {
      const close = closestIn(definition, String(use.use), registry);
      out.push(error('IR151', `"${card.name}" uses a behaviour called "${String(use.use)}", which is not in the behaviour registry.`, here, close.length > 0 ? `Use ${quoteList(close)}, or register it first.` : `Use one of ${quoteList(Object.keys(registry))}, or register it first.`));
      return;
    }
    checkFit(visit, atom, use, behaviour, here, out);
    checkKept(card.name, use, behaviour, here, out);
    if (behaviour.name === 'skip-offscreen' && ownValue(use.with, 'rows') !== true) checkSkipped(visit, atom, here, out);
    if (behaviour.name === 'hold-together') checkHeldTogether(visit, atom, here, out);
    if (behaviour.name === 'open-by-itself') checkByItself(visit, use, here, out);
    // IR152: one owner per key and per ARIA attribute, on one atom.
    for (const key of behaviour.keys ?? []) {
      const earlier = keys.get(key);
      if (earlier !== undefined) out.push(error('IR152', `"${earlier}" and "${behaviour.name}" on one "${atom.name}" in "${card.name}" both take the ${key} key.`, here, `Keep one of them on this "${atom.name}", or put one on another atom. A key has one owner on an atom.`));
      else keys.set(key, behaviour.name);
    }
    for (const [place, attributes] of Object.entries(behaviour.aria ?? {})) {
      // A part is reached through a read, so two behaviours claim the same part only when they point at the same handle.
      const target = (BEHAVIOUR_PLACES as readonly string[]).includes(place) ? place : `part ${handleIn(ownValue(use.with, place)) ?? place}`;
      for (const attribute of attributes) {
        const claim = `${target}:${attribute}`;
        const earlier = aria.get(claim);
        if (earlier !== undefined) out.push(error('IR152', `"${earlier}" and "${behaviour.name}" on one "${atom.name}" in "${card.name}" both keep ${attribute} true on ${target === 'element' ? 'the atom' : target === 'control' ? 'its control' : target === 'items' ? 'its items' : target === 'outside' ? 'the rest of the page' : `the ${target}`}.`, here, `Only one behaviour may own an ARIA attribute at one place. Keep one of them on this "${atom.name}".`));
        else aria.set(claim, behaviour.name);
      }
    }
    // IR154: the control a behaviour writes to is made again when a `remakes` setting changes.
    for (const setting of atom.remakes ?? []) {
      if (isBind(ownValue(node.props, setting))) out.push(error('IR154', `"${behaviour.name}" sits on a "${atom.name}" in "${card.name}" whose "${setting}" is bound, so it can change after the first draw and make the control again under it.`, `${where}.props.${setting}`, `Give "${setting}" a fixed value on this "${atom.name}", or put "${behaviour.name}" on an atom whose control stays.`));
    }
    checkNeeds(visit, atom, use, behaviour, uses, here, out);
    // IR271: a page dimmed round a part but still in reach would leave a person in words too faint to read.
    const lit = ownValue(use.with, 'spotlight');
    if (behaviour.name === 'anchor-position' && lit !== undefined && lit !== false && !uses.some(one => one.use === 'trap-focus')) {
      out.push(error('IR271', `"${card.name}" dims the page round a part with "spotlight", but leaves the dimmed page in reach.`, `${here}.with.spotlight`, `Put "trap-focus" beside it on this "${atom.name}", with a way out such as "dismiss".`));
    }
  });
}

/** A list of values a behaviour keeps, and the setting that makes it keep them. */
const KEPT_BY: Readonly<Record<string, string>> = { chosen: 'multiple', selected: 'select', ticked: 'tick' };

/** IR163: a list given without its setting is read by nothing, and Tab takes nothing where several may be chosen. */
function checkKept(by: string, use: BehaviourUse, behaviour: BehaviourCard, here: string, out: Problem[]): void {
  const given = use.with ?? {};
  for (const [list, setting] of Object.entries(KEPT_BY)) {
    if (behaviour.reads?.[list]?.type !== 'list' || !Object.hasOwn(given, list)) continue;
    if (Object.hasOwn(given, setting) && ownValue(given, setting) !== false) continue;
    out.push(error('IR163', `"${by}" gives "${behaviour.name}" "${list}" without "${setting}", so the list is never read.`, `${here}.with.${list}`, `Give "${behaviour.name}" "${setting}", or take "${list}" off.`));
  }
  if (ownValue(given, 'tabtakes') === true && ownValue(given, 'multiple') === true) {
    out.push(error('IR163', `"${by}" gives "${behaviour.name}" both "tabtakes" and "multiple". Tab takes one choice, not several.`, `${here}.with.tabtakes`, 'Take "tabtakes" off.'));
  }
}

/** The looks of a card that leave no room round what it holds, or draw a panel that opens over the page. */
const NEVER_SKIPPED = ['bare', 'menu', 'overlay', 'tip'];

/**
 * IR157: a box skipped while off screen cuts whatever it draws outside itself (0083), so `skip-offscreen` goes only on a card
 * with a frame and room of its own, where the focus rings of what it holds stay inside.
 */
function checkSkipped(visit: Visit, atom: BlockCard, here: string, out: Problem[]): void {
  const { card, node } = visit;
  const emphasis = node.props?.['emphasis'];
  if (atom.name === 'card' && (emphasis === undefined || (typeof emphasis === 'string' && !NEVER_SKIPPED.includes(emphasis)))) return;
  const what = atom.name !== 'card' ? `a "${atom.name}"` : isBind(emphasis) ? 'a card whose "emphasis" is bound' : `a "${String(emphasis)}" card`;
  out.push(error('IR157', `"skip-offscreen" sits on ${what} in "${card.name}". A box skipped while off screen cuts what is drawn outside it, such as a focus ring.`, here, 'Put "skip-offscreen" on a "card" with no "emphasis", or with "normal", "picked", "plain" or "dashed".'));
}

/** The atoms that can be held while a save is out (0083). */
const CAN_BE_HELD: readonly string[] = ['button', 'toggle-button'];

/** What a node draws that can be held: how many, and whether an outlet or an unknown block hides some from the check. */
interface Held {
  readonly count: number;
  readonly hidden: boolean;
}

/** What nodes draw that can be held, through every composition they use. A list that repeats one button counts as two: many. */
function heldBy(definition: Definition, nodes: readonly CompositionNode[], within: readonly string[] = []): Held {
  let count = 0;
  let hidden = false;
  for (const node of nodes) {
    const one = heldByNode(definition, node, within);
    count += node.each !== undefined && one.count > 0 ? Math.max(2, one.count) : one.count;
    hidden ||= one.hidden;
  }
  return { count, hidden };
}

/** One node alone, as if it were drawn once. Of a node and its `otherwise`, only one is shown, so the larger counts. */
function heldByNode(definition: Definition, node: CompositionNode, within: readonly string[] = []): Held {
  const used = usedBy(definition, node);
  let count = used !== undefined && CAN_BE_HELD.includes(used.name) ? 1 : 0;
  let hidden = node.outlet !== undefined || (node.use !== undefined && used === undefined);
  if (used?.kind === 'composition' && !within.includes(used.name)) {
    const inner = heldBy(definition, used.composition ?? [], [...within, used.name]);
    count += inner.count;
    // An outlet of its own is filled by the slots counted below.
    hidden ||= inner.hidden && Object.keys(node.slots ?? {}).length === 0;
  }
  let instead: Held = { count: 0, hidden: false };
  for (const [name, children] of childLists(node)) {
    const inner = heldBy(definition, children, within);
    if (name === 'otherwise') instead = inner;
    else count += inner.count;
    hidden ||= inner.hidden;
  }
  return { count: Math.max(count, instead.count), hidden };
}

/**
 * IR158: `hold-together` goes round the buttons of one item (0093). With fewer than two buttons there is nothing to hold.
 * Round a list whose item has buttons of its own, one press would hold every row. A control that saves and cannot be held,
 * such as a select, would still work while the others wait, so it is not left there in silence.
 */
function checkHeldTogether(visit: Visit, atom: BlockCard, here: string, out: Problem[]): void {
  const { definition, card, node } = visit;
  const inside = childLists(node).flatMap(([name, children]) => (name === 'otherwise' ? [] : [...children]));
  const held = heldBy(definition, inside);
  if (held.count < 2 && !held.hidden) {
    out.push(error('IR158', `"hold-together" on "${atom.name}" in "${card.name}" has ${held.count === 0 ? 'no button' : 'one button'} inside it, so there is nothing to hold together.`, here, 'Put it on the "row" or "stack" round the buttons that share one save. A button alone already holds itself, so then take "hold-together" off.'));
  }
  if (listsHeld(definition, inside)) {
    out.push(error('IR158', `"hold-together" on "${atom.name}" in "${card.name}" is round a list whose every item has buttons of its own, so one press would hold them all.`, here, 'Put "hold-together" inside the list, on the "row" or "stack" round the buttons of one item.'));
  }
  const told = new Set<string>();
  for (const { block, action } of savesUnheld(definition, inside, new Map(), new Map())) {
    if (told.has(`${block} ${action}`)) continue;
    told.add(`${block} ${action}`);
    out.push(error('IR158', `"hold-together" in "${card.name}" has a "${block}" inside it that saves with "${action}", which it cannot hold. Only a button or a toggle button is held.`, here, `Move the "${block}" out of the "${atom.name}" that has "hold-together", or save from a "button" or a "toggle-button".`));
  }
}

/** Whether a list whose every item has more than one button is among the nodes, or in a composition they use. */
function listsHeld(definition: Definition, nodes: readonly CompositionNode[], within: readonly string[] = []): boolean {
  for (const node of nodesOf(nodes)) {
    if (node.each !== undefined && heldByNode(definition, node).count > 1) return true;
    const used = usedBy(definition, node);
    if (used?.kind === 'composition' && !within.includes(used.name) && listsHeld(definition, used.composition ?? [], [...within, used.name])) return true;
  }
  return false;
}

/**
 * Each block among the nodes that saves and cannot be held, through every composition they use. A composition hands its events
 * to whoever uses it, so what a use ties to an event is followed inside: `raises` are the events a save waits on by a raise,
 * and `passes` those the composition lists and never raises, which are the event of a block inside it, passed on.
 */
function* savesUnheld(definition: Definition, nodes: readonly CompositionNode[], raises: ReadonlyMap<string, string>, passes: ReadonlyMap<string, string>, within: readonly string[] = []): Generator<{ readonly block: string; readonly action: string }> {
  for (const node of nodesOf(nodes)) {
    const used = usedBy(definition, node);
    // A form's own button holds itself while the form saves (0083).
    if (used === undefined || used.name === 'form' || CAN_BE_HELD.includes(used.name)) continue;
    const saves = new Map<string, string>();
    for (const [event, written] of Object.entries(node.on ?? {})) {
      for (const ref of stepsOf(written)) {
        if (typeof ref !== 'object' || ref === null) continue;
        if (isActionRef(ref)) {
          if (ownValue(definition.contract.actions, ref.action)?.call !== undefined) saves.set(event, ref.action);
        } else if ('raise' in ref && raises.has(ref.raise)) saves.set(event, raises.get(ref.raise)!);
      }
    }
    if (used.kind !== 'composition') {
      for (const [event, action] of passes) if (Object.hasOwn(used.events ?? {}, event)) saves.set(event, action);
      for (const action of saves.values()) yield { block: used.name, action };
      continue;
    }
    if (within.includes(used.name)) continue;
    const own = raisedIn(used.composition ?? []);
    const through = new Map([...saves].filter(([event]) => own.has(event)));
    const passed = new Map([...passes, ...[...saves].filter(([event]) => !own.has(event))]);
    yield* savesUnheld(definition, used.composition ?? [], through, passed, [...within, used.name]);
  }
}

/** The handles a card has a step to close. Gathered once for each card, however many of its windows open by themselves. */
const CLOSED = new WeakMap<Card, ReadonlySet<unknown>>();
function closedBy(card: Card): ReadonlySet<unknown> {
  let found = CLOSED.get(card);
  if (found === undefined) {
    const steps = [...nodesOf(card.composition ?? [])].flatMap(one => Object.values(one.on ?? {}).flatMap(stepsOf));
    CLOSED.set(card, (found = new Set(steps.flatMap(ref => (typeof ref === 'object' && ref !== null && 'close' in ref ? [ref.close] : [])))));
  }
  return found;
}

/**
 * A window nobody asked for (0177): `due` may only open the overlay it is raised on, so nothing else can happen by itself. It
 * needs a button or a step that closes it, it may not be an alert, which a person must answer, and it needs a moment to open at.
 */
function checkByItself(visit: Visit, use: BehaviourUse, here: string, out: Problem[]): void {
  const { card, node, where } = visit;
  const handle = node.handle;
  const fail = (code: string, message: string, at: string, fix: string): void => void out.push(error(code, message, at, fix));
  if (!['after', 'scrolled', 'leaving'].some(name => Object.hasOwn(use.with ?? {}, name))) {
    fail('IR195', `"${card.name}" uses "open-by-itself" with no moment to open at, so it never opens.`, here, 'Give it "after", "scrolled" or "leaving", such as { "open-by-itself": { "scrolled": "half" } }.');
  }
  const alert = node.props?.['alert'];
  if (alert !== undefined && alert !== false) fail('IR194', `"${card.name}" opens an alert window by itself. An alert is a question a person must answer.`, `${where}.props.alert`, 'Take "alert" off, or open the alert from a press.');
  // With no handle, IR147 already says so.
  if (typeof handle !== 'string') return;
  const steps = stepsOf(node.on?.['due']);
  if (steps.length !== 1 || JSON.stringify(steps[0]) !== JSON.stringify({ open: handle })) {
    fail('IR192', `"${card.name}" answers "due" on "${handle}" with something other than opening it. Nothing else may happen without being asked.`, `${where}.on.due`, `Write "on due": { "open": "${handle}" } and nothing else.`);
  }
  if (!closedBy(card).has(handle)) fail('IR193', `"${card.name}" opens "${handle}" by itself, but nothing closes it. A person must always see a way out.`, where, `Put a button in it with "on press": { "close": "${handle}" }.`);
}

const HELD = new Set(['Mod', 'Control', 'Alt', 'Meta', 'Shift']);

/** The keys of a `shortcut`, as the web target reads them: held keys, one of them more than Shift, then one key. */
function isShortcut(keys: string, within: boolean): boolean {
  const parts = keys.split('+');
  const key = parts.pop() ?? '';
  // Inside a part that has focus, one character or a key that moves may stand alone: it is heard nowhere else (2.1.4).
  const alone = within && parts.length === 0 && ((key.length === 1 && key !== ' ') || /^(?:Arrow(?:Left|Right|Up|Down)|Home|End|Page(?:Up|Down))$/.test(key));
  return key !== '' && !HELD.has(key) && parts.every(part => HELD.has(part)) && (alone || /^F(?:[1-9]|1[0-2])$/.test(key) || parts.some(part => part !== 'Shift'));
}

/** IR151 and IR155: what a use gives a behaviour, against what its card reads. */
function checkFit(visit: Visit, atom: BlockCard, use: BehaviourUse, behaviour: BehaviourCard, here: string, out: Problem[]): void {
  const { card, node, scope } = visit;
  const given = use.with ?? {};
  if (behaviour.attachesTo !== undefined && ![atom.control ?? '', atom.name].some(kind => behaviour.attachesTo!.includes(kind))) {
    out.push(error('IR151', `"${behaviour.name}" sits on a control of the kind ${quoteList(behaviour.attachesTo)}, but "${atom.name}" in "${card.name}" draws a ${atom.control ?? 'control of no kind'}.`, here, `Put "${behaviour.name}" on an atom whose control is ${quoteList(behaviour.attachesTo)}, such as a button.`));
  }
  if (behaviour.items === true && (atom.slots ?? []).length === 0) {
    out.push(error('IR151', `"${behaviour.name}" works over the items of its atom, but "${atom.name}" in "${card.name}" holds no blocks.`, here, 'Put it on an atom that holds blocks, such as a row, a stack or a list.'));
  }
  for (const [name, read] of Object.entries(behaviour.reads ?? {})) {
    if (read.required === true && !Object.hasOwn(given, name)) out.push(error('IR151', `"${card.name}" uses "${behaviour.name}" on "${atom.name}" without "${name}", which it needs.`, here, `Give "${behaviour.name}" "${name}": ${read.description}`));
  }
  for (const [name, value] of Object.entries(given)) {
    const at = `${here}.with.${name}`;
    const read = ownValue(behaviour.reads, name);
    if (read === undefined) {
      const names = Object.keys(behaviour.reads ?? {});
      out.push(error('IR155', `"${card.name}" gives "${behaviour.name}" a value "${name}", which it does not read.`, at, names.length > 0 ? `"${behaviour.name}" reads ${quoteList(names)}. Take "${name}" off.` : `"${behaviour.name}" reads nothing. Take "${name}" off.`));
      continue;
    }
    if (read.type === 'parts' || read.type === 'handle') {
      const handle = handleIn(value);
      const known = handle !== undefined && partsByHandle(card).has(handle);
      if (handle === undefined || !known) {
        out.push(error('IR151', `"${card.name}" gives "${behaviour.name}" "${name}" as ${JSON.stringify(isBind(value) ? `@${value.$bind}` : value)}, but it reads a ${read.type === 'parts' ? 'part repeated by a list' : 'part'} of this composition, by its handle.`, at, `Put "handle" on the part and give "${name}": "@handle.<name>".`));
        continue;
      }
      if (read.press === true) checkPressed(visit, behaviour, name, handle, at, out);
      // A part one list repeats is pointed at from outside that list on purpose: the behaviour is given every copy of it.
      if (read.type === 'handle') bindShape(scope, value as Parameters<typeof bindShape>[1], at, out);
      continue;
    }
    if (isBind(value)) {
      const shape = bindShape(scope, value, at, out);
      const kind = shape?.type;
      if (kind !== undefined && kind !== read.type && !(read.type === 'list' && kind === 'array') && !(read.type === 'number' && kind === 'integer') && !(read.type === 'string' && (kind === 'number' || kind === 'integer'))) out.push(error('IR151', `"${card.name}" hands "${behaviour.name}" the value at "${value.$bind}" as "${name}", which is a ${String(kind)}, not a ${read.type}.`, at, `Bind "${name}" to a ${read.type}.`));
      continue;
    }
    // A shared word fits a read of words: a string with no fixed list of values (#227). The text check finds a word that is missing.
    if (isWordRef(value)) {
      if (read.type !== 'string' || read.enum !== undefined) out.push(error('IR151', `"${card.name}" gives "${behaviour.name}" a word as "${name}", which reads ${read.enum !== undefined ? `one of ${quoteList(read.enum)}` : `a ${read.type}`}, not words.`, at, read.enum !== undefined ? `Use one of ${quoteList(read.enum)}.` : `Give a ${read.type}, or bind it.`));
      continue;
    }
    const kind = typeof value;
    const fits = read.type === 'list' ? Array.isArray(value) && value.every(one => typeof one === 'string') : read.type === 'string' ? kind === 'string' && (read.enum === undefined || read.enum.includes(value as string)) : kind === read.type;
    if (fits && behaviour.name === 'shortcut' && name === 'keys' && !isShortcut(value as string, given['within'] !== undefined)) out.push(error('IR159', `"${card.name}" gives "shortcut" the keys "${String(value)}", which do not hold Mod, Control, Alt or Meta with one other key. A key on its own would press the button while a person types or speaks.`, at, 'Write one of Mod, Control, Alt or Meta, then "+" and the key, such as "Mod+K", or a function key such as "F8". Mod is Control, or Command on a Mac. One character, or an arrow, may stand alone with "within", which hears it only while focus is inside that part.'));
    if (!fits) out.push(error('IR151', `"${card.name}" gives "${behaviour.name}" ${JSON.stringify(value)} as "${name}", which does not fit.`, at, read.enum !== undefined ? `Use one of ${quoteList(read.enum)}.` : `Give a ${read.type}, or bind it.`));
  }
  void node;
}

/**
 * IR151: a part a behaviour waits to be pressed is a button: a block that raises `press`, and draws a button when it is coded.
 * Words or a link would leave the behaviour deaf, and its claim that there is a way without a drag (2.5.1) false.
 */
function checkPressed(visit: Visit, behaviour: BehaviourCard, name: string, handle: string, at: string, out: Problem[]): void {
  const { definition, card } = visit;
  const part = partsByHandle(card).get(handle);
  const used = part === undefined ? undefined : usedBy(definition, part);
  if (used !== undefined && used.events?.['press'] !== undefined && (used.kind !== 'coded' || used.control === 'button')) return;
  const what = part?.use === undefined ? 'an outlet' : `a "${part.use}"`;
  out.push(error('IR151', `"${card.name}" gives "${behaviour.name}" ${what} as "${name}", which a person cannot press.`, at, `Put the handle "${handle}" on a "button". "${behaviour.name}" waits for its press.`));
}

/** IR153 and IR156: what a behaviour needs beside it. */
function checkNeeds(visit: Visit, atom: BlockCard, use: BehaviourUse, behaviour: BehaviourCard, uses: readonly BehaviourUse[], here: string, out: Problem[]): void {
  const { definition, card, node } = visit;
  for (const need of behaviour.needs ?? []) {
    if ('behaviour' in need) {
      if (!uses.some(one => one.use === need.behaviour)) out.push(error('IR156', `"${behaviour.name}" on "${atom.name}" in "${card.name}" needs "${need.behaviour}" on the same atom. ${need.why}`, here, `Add "${need.behaviour}" to the behaviours of this "${atom.name}".`));
      continue;
    }
    if ('onePerItem' in need) {
      const handle = handleIn(ownValue(use.with, need.onePerItem));
      if (handle === undefined) continue;
      const part = partsByHandle(card).get(handle);
      const items = Object.values(node.slots ?? {}).flat().find(child => child.each !== undefined);
      const listOf = (one: CompositionNode | undefined): string | undefined => (isBind(one?.each) ? one.each.$bind : undefined);
      if (part === undefined || listOf(items) === undefined || listOf(part) !== listOf(items)) {
        out.push(
          error(
            'IR156',
            `"${behaviour.name}" on "${atom.name}" in "${card.name}" needs one "${need.onePerItem}" part for each item, but ${listOf(items) === undefined ? `its items are not a list` : `the part "${handle}" is not repeated over the same list, "${listOf(items) ?? ''}"`}. ${need.why}`,
            `${here}.with.${need.onePerItem}`,
            `Draw the items with "each" over a list, draw the part "${handle}" with "each" over the same list and a key, and give "${need.onePerItem}": "@handle.${handle}".`,
          ),
        );
      }
      continue;
    }
    // IR153: a way out of what the behaviour holds.
    const value = ownValue(use.with, need.wayOut);
    // Typed false never holds anyone, so it needs no way out of it.
    if (value === undefined || value === false) continue;
    const same = (other: unknown): boolean => JSON.stringify(other) === JSON.stringify(value);
    // An overlay on the overlay stack is closed by the stack when it is dismissed (0053), so a dismiss beside it is a way out.
    const stacked = isOverlayCard(atom) && typeof node.handle === 'string';
    const dismissed = uses.some(one => one !== use && (ownValue(definition.behaviours, one.use)?.raises?.['dismiss'] !== undefined) && same(one.with?.['active'])) && (stacked || node.on?.['dismiss'] !== undefined || (card.kind === 'composition' && card.level !== 'page' && card.events?.['dismiss'] !== undefined));
    const setsFalse = isBind(value) && falseSetters(definition, card).has(value.$bind);
    // A value the page passes in is the page's to set back. A press inside that raises one of the composition's own events asks
    // the page to, as a toast's close button does (#226).
    // One of a list the page keeps is put away by the page taking it out of the list (0187), so it is on for as long as it is drawn.
    const listed = value === true && isBind(node.each) && node.each.$bind.startsWith('props.');
    const asksPage = (listed || (isBind(value) && value.$bind.startsWith('props.') && !namesALoopProps(card))) && card.kind === 'composition' && card.level !== 'page' && [...nodesOf([node])].some(one => one !== node && stepsOf(one.on?.['press']).some(ref => typeof ref === 'object' && ref !== null && 'raise' in ref && ownValue(card.events, ref.raise) !== undefined));
    if (!dismissed && !setsFalse && !asksPage) {
      out.push(
        error(
          'IR153',
          `"${behaviour.name}" on "${atom.name}" in "${card.name}" holds a person with no way out: nothing sets ${isBind(value) ? `"${value.$bind}"` : JSON.stringify(value)} back to false. ${need.why}`,
          here,
          isBind(value)
            ? `Add { "dismiss": { "active": ${JSON.stringify(`@${value.$bind}`)} } } to the same atom and answer "on dismiss" (or list "dismiss" in the composition's events), or give a control inside an "on press" whose action sets it to false.`
            : `Give "${need.wayOut}" a value that can change in place of ${JSON.stringify(value)}, such as "@local.${need.wayOut}" starting false, and a control whose "on press" sets it back to false.`,
        ),
      );
    }
  }
}

/**
 * IR155: a composition that says it raises an event must have something inside that raises it: an atom whose card lists it,
 * a behaviour on a node that raises it, or a composition inside that says it does. Its events reach the page by bubbling up.
 */
function checkRaisedEvents(definition: Definition, card: Card, registry: Readonly<Record<string, BehaviourCard>>, out: Problem[]): void {
  if (card.kind !== 'composition' || card.level === 'page' || card.events === undefined) return;
  const raised = new Set<string>();
  for (const node of nodesOf(card.composition ?? [])) {
    for (const name of Object.keys(usedBy(definition, node)?.events ?? {})) raised.add(name);
    for (const use of node.behaviours ?? []) for (const name of Object.keys(ownValue(registry, use.use)?.raises ?? {})) raised.add(name);
    // A composition raises its own events with { "raise": "<event>" } (0053).
    for (const ref of Object.values(node.on ?? {}).flatMap(stepsOf)) if (typeof ref === 'object' && ref !== null && 'raise' in ref) raised.add(ref.raise);
  }
  for (const name of Object.keys(card.events)) {
    if (raised.has(name)) continue;
    out.push(error('IR155', `"${card.name}" says it raises "${name}", but nothing in it raises that event.`, `${card.file}: events.${name}`, raised.size > 0 ? `Take "${name}" off its events, attach a behaviour that raises it, or raise it with { "raise": "${name}" }. Things in it raise ${quoteList([...raised].sort())}.` : `Take "${name}" off its events, attach a behaviour that raises it, or raise it with { "raise": "${name}" }.`));
  }
}
