import { childLists, isBind, isPage, isShaped, provides, stepsOf, validate, ownValue } from '@inregister/definition';
import type { ActionRef, CompositionNode, Definition, OnRef, Schema } from '@inregister/definition';
import { error, plainIssues, quoteList, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards, bindShape, handlesOf, isOverlayCard, overlayHandles } from './walk.ts';
import type { Card, Scope } from './walk.ts';

/**
 * What a composition owns itself, and the overlay stack (0053, answer 4). Every value has one owner.
 *
 * IR145 a value is both passed in by the page and local: a composition declares a setting and a local value of the same name,
 *       or a page hands a composition a value the composition keeps under `local`
 * IR146 `{ "raise": "<event>" }` names an event the composition's card does not list, or is written in a page, which raises
 *       nothing of its own
 * IR147 an overlay is not on the overlay stack's terms: it has no handle to register by, or it is given `open`, which only the
 *       stack sets; or `open`, `close` or `@open.<handle>` points at a part that is not an overlay
 * IR148 a second overlay that is not marked stacking is opened from inside an open overlay, where the check can see it: the
 *       stack would refuse it
 * IR149 an overlay has neither a `label` nor a `labelledby` that points at a handle, so a screen reader has no name for it
 * IR358 (binding area) a local value starts with what reads as a bind, such as "@props.start": a start is plain data, and it
 *       would be drawn as those words
 * IR350 (binding area) a local value is not written as `{ "shape": ..., "start": ... }`, such as one written with `type` and
 *       `initial` as state is: the check refuses it with the form to use, and reads nothing else from it
 * IR309 (binding area) a local value is read or set that the card does not declare, a page sets one, a set names something
 *       other than `local.<name>`, or a local value is set to, or starts at, a value that does not fit its shape
 */
export function checkOwn(definition: Definition): Problem[] {
  const out = problemList();
  for (const card of allCards(definition)) {
    checkLocalCard(card, out);
    checkOverlays(definition, card, out);
  }
  return out;
}

/** IR145 and IR309 on the card: no name is both a setting and local, and each local value starts at a value of its shape. */
function checkLocalCard(card: Card, out: Problem[]): void {
  if (isPage(card) || card.local === undefined) return;
  const settings = card.props?.properties ?? {};
  for (const [name, local] of Object.entries(card.local)) {
    const at = `${card.file}: local.${name}`;
    if (Object.hasOwn(settings, name)) {
      out.push(error('IR145', `"${card.name}" has "${name}" both as a setting the page passes in and as a local value. A value has one owner.`, at, `Keep one: take "${name}" off the settings if only "${card.name}" changes it, or off "local" if the page decides it.`));
    }
    const form = wrongForm(local);
    if (form !== undefined) {
      out.push(error('IR350', `The local value "${name}" of "${card.name}" is not written as a shape and a start: ${form}.`, at, `Write it as "local": { "${name}": { "shape": "boolean", "start": false } }, with "shape" the kind of value and "start" the value it starts at. "type" and "initial" are not read.`));
      continue;
    }
    const bound = bindIn(local.start);
    if (bound !== undefined) {
      out.push(error('IR358', `The local value "${name}" of "${card.name}" starts with "${bound}", which is a bind. A start is plain data, so those words would be drawn.`, `${at}.start`, `A value has one owner: the page or the card. To start from a setting, read it where the value is used, such as "@local.${name}" passed through "or" with "else": "@props.<setting>", and give "start" an empty value of the shape.`));
      continue;
    }
    const issues = validate(local.start, local.shape as Schema, `local.${name}`);
    if (issues.length > 0) out.push(error('IR309', `The local value "${name}" of "${card.name}" does not start at a value of its shape: ${plainIssues(issues)}.`, `${at}.start`, `Give "start" a value of the shape, such as ${JSON.stringify(sample(local.shape))}.`));
  }
}

/** The names a path may start with. Words that merely begin with "@", such as a name on a social site, are plain data. */
const BIND_AS_WORDS = /^@(props|text|content|data|state|local|event|status|address|constraint|open|overlays|slots|handle)\./;

/** The first bind written anywhere in a start, in the short or the long form. */
function bindIn(value: unknown): string | undefined {
  if (typeof value === 'string') return BIND_AS_WORDS.test(value) ? value : undefined;
  if (typeof value !== 'object' || value === null) return undefined;
  if (isBind(value)) return `@${value.$bind}`;
  for (const inner of Object.values(value)) {
    const found = bindIn(inner);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** What is wrong with the form of a local value, or nothing when it is a shape and a start. */
function wrongForm(local: unknown): string | undefined {
  if (typeof local !== 'object' || local === null || Array.isArray(local)) return 'it is not an object';
  const keys = Object.keys(local);
  const other = keys.filter(key => key !== 'shape' && key !== 'start' && key !== 'purpose');
  if (!keys.includes('shape')) return other.length > 0 ? `it has ${quoteList(other)} and no "shape"` : 'it has no "shape"';
  if (other.length > 0) return `it has ${quoteList(other)}, which a local value does not take`;
  const shape = (local as { shape: unknown }).shape;
  if (typeof shape !== 'object' || shape === null) return '"shape" is not a shape';
  return undefined;
}

/** A value of a shape, for a fix. */
function sample(shape: Schema | undefined): unknown {
  if (shape?.enum !== undefined) return shape.enum[0];
  if (shape?.type === 'boolean') return false;
  if (shape?.type === 'number' || shape?.type === 'integer') return 0;
  if (shape?.type === 'array') return [];
  if (shape?.type === 'object') return {};
  return '';
}

/** IR145 at a use: a page hands a composition a value the composition keeps under `local`. */
export function passedLocal(used: Card, name: string, by: string, at: string): Problem | undefined {
  if (isPage(used) || ownValue(used.local, name) === undefined) return undefined;
  return error('IR145', `"${by}" passes "${name}" to "${used.name}", but "${used.name}" keeps "${name}" as a local value of its own. A value has one owner.`, at, `Leave "${name}" out. To have the page decide it, "${used.name}" must make it a setting instead of a local value.`);
}

/** IR146, IR147, IR304 and IR309 for an `on` entry that is not an action. `scope` is where the node is written, with what the event carries. */
export function checkOwnRef(scope: Scope, ref: Exclude<OnRef, ActionRef>, at: string, out: Problem[]): void {
  const card = scope.card;
  if ('set' in ref) {
    for (const [path, value] of Object.entries(ref.set)) {
      const here = `${at}.set.${path}`;
      const name = path.startsWith('local.') ? path.slice('local.'.length) : undefined;
      const local = isPage(card) || name === undefined ? undefined : ownValue(card.local, name);
      if (isBind(value)) bindShape(scope, value, here, out);
      if (local === undefined) {
        const declared = isPage(card) ? [] : Object.keys(card.local ?? {}).map(one => `local.${one}`);
        const fix = isPage(card)
          ? 'A page holds no local values. Keep the value in shared state and set it with an action.'
          : name === undefined
            ? `"set" changes only local values, written "local.<name>". Shared state is changed with an action.`
            : declared.length > 0
              ? `Set one of ${quoteList(declared)}, or declare "${name}" under "local" with its shape and start.`
              : `Declare "${name}" under "local" with its shape and start, such as "local": { "${name}": { "shape": "boolean", "start": false } }.`;
        out.push(error('IR309', `"${card.name}" sets "${path}", which is not a local value its card declares.`, here, fix));
        continue;
      }
      // A local value in the wrong form is refused on the card (IR350), and has no shape to hold a value against.
      if (local.shape === undefined || wrongForm(local) !== undefined) continue;
      const given = isBind(value) ? quiet(scope, value) : undefined;
      const issues = isBind(value) ? (given === undefined ? [] : provides(given, local.shape, path)) : validate(value, local.shape, path);
      if (issues.length > 0) out.push(error('IR309', `"${card.name}" sets "${path}" to a value that does not fit its shape: ${plainIssues(issues)}.`, here, `Set it to a value of its shape, such as ${JSON.stringify(sample(local.shape))}.`));
    }
    return;
  }
  if ('raise' in ref) {
    const events = isPage(card) || card.kind !== 'composition' ? undefined : card.events;
    const carries = ownValue(events, ref.raise);
    for (const [name, value] of Object.entries(ref.args ?? {})) {
      const here = `${at}.args.${name}`;
      const given = isBind(value) ? bindShape(scope, value, here, out) : undefined;
      const wanted = ownValue(carries?.properties, name);
      if (carries === undefined || wanted === undefined) continue;
      const issues = isBind(value) ? (given === undefined ? [] : provides(given, wanted, name)) : validate(value, wanted, name);
      if (issues.length > 0) out.push(error('IR146', `What "${card.name}" raises with "${ref.raise}" does not fit the event: ${plainIssues(issues)}.`, here, `Hand over a value with the shape "${ref.raise}" carries on the card.`));
    }
    if (isPage(card)) {
      out.push(error('IR146', `"${card.name}" raises "${ref.raise}", but a page raises no events of its own: nothing places it.`, at, 'Ask for an action instead, or move the part into a composition that lists the event and raises it.'));
    } else if (carries === undefined) {
      const listed = Object.keys(events ?? {});
      out.push(error('IR146', `"${card.name}" raises "${ref.raise}", which its card does not list under "events".`, at, listed.length > 0 ? `Raise one of ${quoteList(listed)}, or add "${ref.raise}" to its events with what it carries.` : `Add "${ref.raise}" to its events with what it carries, such as "events": { "${ref.raise}": {} }.`));
    }
    return;
  }
  const handle = 'open' in ref ? ref.open : ref.close;
  const verb = 'open' in ref ? 'open' : 'close';
  if (overlayHandles(scope.definition, card).has(handle)) return;
  const listed = [...overlayHandles(scope.definition, card).keys()];
  if (handlesOf(card).has(handle)) {
    out.push(error('IR147', `"${card.name}" asks the overlay stack to ${verb} "${handle}", which is not an overlay.`, at, listed.length > 0 ? `${verb === 'open' ? 'Open' : 'Close'} one of ${quoteList(listed)}.` : 'Put the handle on an overlay, or on a composition whose root is one overlay.'));
    return;
  }
  const fix = listed.length > 0 ? `${verb === 'open' ? 'Open' : 'Close'} one of ${quoteList(listed)}.` : `Put "handle": "${handle}" on the overlay it means.`;
  // The overlay may belong to whoever placed this composition: it closes it on an event this one raises.
  const above = verb === 'close' && !isPage(card) ? ` If the composition that places "${card.name}" opened it, raise an event of "${card.name}" instead, such as "on press": { "raise": "chosen" }, and close it where "${card.name}" is placed: "on chosen": { "close": "${handle}" }. A link needs neither: it closes the overlay it is in.` : '';
  out.push(error('IR304', `"${card.name}" asks the overlay stack to ${verb} "${handle}", but it has no part with that handle.`, at, fix + above));
}

/** The shape a bind gives, without saying anything: `bindShape` has already said what is wrong with it. */
function quiet(scope: Scope, value: { readonly $bind: string; readonly via?: string }): Schema | undefined {
  const sink: Problem[] = [];
  return bindShape(scope, value as Parameters<typeof bindShape>[1], '', sink);
}

/** IR147, IR148 and IR149: every overlay a card places, and every overlay opened from inside one. */
function checkOverlays(definition: Definition, card: Card, out: Problem[]): void {
  const overlays = overlayHandles(definition, card);
  const walk = (nodes: readonly CompositionNode[], where: string, inside: string | undefined): void => {
    nodes.forEach((node, index) => {
      const at = `${where}[${index}]`;
      const used = node.use === undefined ? undefined : ownValue(definition.entries, node.use);
      const isOverlay = isOverlayCard(used);
      if (isOverlay) checkOverlayNode(card, node, at, out);
      for (const [event, written] of Object.entries(node.on ?? {})) stepsOf(written).forEach((ref, index) => {
        if (inside === undefined || typeof ref !== 'object' || ref === null || !('open' in ref)) return;
        const target = overlays.get(ref.open);
        if (target === undefined) return;
        let stacking: unknown = target.overlay.props?.['stacking'];
        // A composition that hands its own `stacking` setting to its overlay is as the use sets it, through each one between.
        const above = target.placed === target.overlay ? [] : [target.placed, ...target.through].reverse();
        for (const use of above) if (isBind(stacking) && stacking.$bind.startsWith('props.')) stacking = use.props?.[stacking.$bind.slice('props.'.length)];
        if (stacking === true || isBind(stacking)) return;
        out.push(
          error(
            'IR148',
            `"${card.name}" opens "${ref.open}" from inside the overlay "${inside}", but "${ref.open}" is not marked stacking, so the overlay stack would refuse it while "${inside}" is open.`,
            `${at}.on.${event}${Array.isArray(written) ? `[${index}]` : ''}`,
            `Give the overlay of "${ref.open}" "stacking": true if it belongs on top, such as a confirm, or close "${inside}" first.`,
          ),
        );
      });
      const within = isOverlay ? (node.handle ?? 'an overlay') : inside;
      for (const [slot, children] of childLists(node)) walk(children, children === node.otherwise ? `${at}.otherwise` : `${at}.slots.${slot}`, within);
    });
  };
  // A composition whose root is one overlay is drawn inside it, wherever it is placed.
  walk(card.composition ?? [], `${card.file}: composition`, undefined);
}

/** IR147 and IR149 on one overlay. */
function checkOverlayNode(card: Card, node: CompositionNode, at: string, out: Problem[]): void {
  if (typeof node.handle !== 'string') {
    out.push(error('IR147', `"${card.name}" places an overlay with no handle, so it cannot register into the overlay stack.`, at, 'Give the overlay a handle, such as "handle": "edit", and open it with { "open": "edit" }.'));
  }
  if (node.props?.['open'] !== undefined) {
    out.push(error('IR147', `"${card.name}" gives an overlay "open", but the overlay stack owns whether it is open. A value has one owner.`, `${at}.props.open`, `Take "open" off. Open it with { "open": "${node.handle ?? 'handle'}" } and close it with { "close": "${node.handle ?? 'handle'}" }; read it with "@open.${node.handle ?? 'handle'}".`));
  }
  // Plain JSON: a word may be typed as plain text by mistake, which IR2xx says; an empty one names nothing.
  const label: unknown = node.text?.['label'];
  const named = label !== undefined && !(typeof label === 'string' && label.trim() === '');
  const pointer = node.props?.['labelledby'];
  const points = isBind(pointer) && pointer.$bind.startsWith('handle.') && !isShaped(pointer);
  if (pointer !== undefined && !points) {
    out.push(error('IR149', `"${card.name}" gives an overlay a "labelledby" that does not point at a handle.`, `${at}.props.labelledby`, 'Point it at the heading that names the overlay, by its handle: "labelledby": "@handle.title".'));
  } else if (!named && !points) {
    out.push(error('IR149', `"${card.name}" places an overlay with neither a "label" nor a "labelledby", so a screen reader has no name for it.`, at, 'Give it a "label", or put "handle": "title" on the heading inside it and give the overlay "labelledby": "@handle.title".'));
  }
}
