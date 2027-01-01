/**
 * What a composition owns itself, in the live runtime (0053, answer 4):
 *
 * - **Local values.** Each drawn copy of a composition holds the values its card declares under `local`, starting from each
 *   one's `start`. They are not in the state registry. Setting one walks the page again, and each piece touches only what now
 *   differs, so only what reads the value changes: a field elsewhere keeps its focus and what was typed.
 * - **Its own events.** `{ "raise": "<event>" }` raises one of the events its card lists, to the page that placed it, which
 *   answers with `on` as it answers an atom's event. The event does not bubble on past that page.
 * - **Overlays on the stack.** An overlay atom with a handle is on the overlay stack by the id its handle makes. The stack says
 *   whether it is open; the overlay asks the stack to close itself when the browser closes it or a person dismisses it.
 */
import { ownValue } from '../own.ts';
import type { ActionRef, BlockCard, CompositionNode, OnRef } from '@inregister/definition';
import { openRuns, whenSettled } from '../blocks/runs.ts';
import type { OverlayStack } from '../contract/overlays.ts';
import type { WebDefinition } from '../definition.ts';
import { overlayKeyIn, resolveValue } from './resolve.ts';
import type { LocalFrame, Scope } from './resolve.ts';

type Card = NonNullable<WebDefinition['entries'][string]>;

/** Each event a composition raised, with the copy that raised it, so only the page that placed that copy hears it. */
export const raisedBy = new WeakMap<Event, LocalFrame>();

/** A plain copy of a start value, so two copies of a composition never share one object. */
function copy(value: unknown): unknown {
  return typeof value === 'object' && value !== null ? (JSON.parse(JSON.stringify(value)) as unknown) : value;
}

/** True when two values are the same plain data. */
function same(one: unknown, two: unknown): boolean {
  if (Object.is(one, two)) return true;
  try {
    return JSON.stringify(one) === JSON.stringify(two);
  } catch {
    return false;
  }
}

/**
 * The local values of one drawn copy of a composition, and the way to raise its events. `changed` walks the page again;
 * `raiseOn` gives the elements the copy drew, the first of which carries its events.
 */
export function localFrame(card: () => Card, changed: () => void, raiseOn: () => readonly Node[]): LocalFrame {
  const values: Record<string, unknown> = {};
  for (const [name, local] of Object.entries((card() as BlockCard).local ?? {})) values[name] = copy(local.start);
  const frame: LocalFrame = {
    values,
    set(name, value) {
      // A value the card does not declare is refused by the check (IR309). One that slips by is not kept.
      // With a control that turned itself over, the same value walks the page too, to show it again.
      if (!Object.hasOwn((card() as BlockCard).local ?? {}, name) || (same(values[name], value) && !frame.stale)) return;
      frame.stale = false;
      values[name] = value;
      changed();
    },
    raise(event, detail) {
      const first = raiseOn().find((one): one is Element => one instanceof Element);
      if (first === undefined) {
        console.warn(`InRegisterAi: "${card().name}" raised "${event}" while it draws nothing, so no one heard it.`);
        return;
      }
      const raised = new CustomEvent(event, { detail, bubbles: false });
      raisedBy.set(raised, frame);
      // What the page starts for this event is handed back, so the block that was pressed can wait for it (issue 368).
      openRuns(raised);
      first.dispatchEvent(raised);
      return whenSettled(raised);
    },
  };
  return frame;
}

/**
 * Answers an `on` entry that is not an action: sets local values, raises the composition's event, or asks the overlay stack.
 * `scope` is where the node is written, with what the event carried. A raise hands back the run of what the page started for it,
 * which says whether it all worked.
 */
export function answerOwn(ref: Exclude<OnRef, ActionRef>, scope: Scope, stack: OverlayStack | undefined): Promise<boolean> | undefined {
  if ('set' in ref) {
    for (const [path, value] of Object.entries(ref.set)) if (path.startsWith('local.')) scope.local?.set(path.slice('local.'.length), resolveValue(value, scope));
    return;
  }
  if ('raise' in ref) {
    const detail: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(ref.args ?? {})) detail[name] = resolveValue(value, scope);
    return scope.local?.raise(ref.raise, detail);
  }
  const handle = 'open' in ref ? ref.open : ref.close;
  const key = overlayKeyIn(scope, handle);
  if (key === undefined || stack === undefined) return;
  if ('open' in ref) stack.open(key);
  else stack.close(key);
}

/** An atom whose control is the browser's modal window: an overlay, which the overlay stack owns. */
export function isOverlay(card: Card | undefined): boolean {
  return card !== undefined && card.kind === 'coded' && card.level === 'atom' && card.control === 'dialog';
}

/**
 * The node at the root of a composition that is its one overlay, if it has exactly one: an overlay atom with a handle, or a
 * composition of the same kind. Placed with a handle, the composition is that overlay to the page: the page opens it by the
 * composition's handle.
 */
export function rootOverlay(card: Card | undefined, entries: WebDefinition['entries'], known: Map<Card, CompositionNode | undefined> = new Map()): CompositionNode | undefined {
  if (card === undefined) return undefined;
  // Each card is read once, however often it is placed below. A circle finds the answer not there yet.
  if (known.has(card)) return known.get(card);
  known.set(card, undefined);
  const roots = (card.composition ?? []).filter((node: CompositionNode) => {
    const used = node.use === undefined ? undefined : ownValue(entries, node.use);
    if (isOverlay(used)) return true;
    return used?.kind === 'composition' && rootOverlay(used, entries, known) !== undefined;
  });
  const only = roots.length === 1 ? roots[0] : undefined;
  if (only?.use === undefined || (isOverlay(ownValue(entries, only.use)) && typeof only.handle !== 'string')) return undefined;
  known.set(card, only);
  return only;
}

/** The id an overlay node is on the stack by, or nothing when the node is not an overlay with a handle. */
export function stackKey(node: CompositionNode, scope: Scope, card: Card | undefined): string | undefined {
  if (!isOverlay(card) || typeof node.handle !== 'string') return undefined;
  return overlayKeyIn(scope, node.handle);
}

/**
 * One overlay atom on the stack: it registers, and registers again each time it is drawn, which keeps whether it is open. It
 * asks the stack to close itself when the browser closes it, and when a person dismisses it (only the top one goes).
 */
export function onStack(element: Element, stack: OverlayStack): { sync(key: string, stacking: boolean): void } {
  let key: string | undefined;
  let leave: (() => void) | undefined;
  element.addEventListener('close', event => {
    if (event.target === element && key !== undefined && !raisedBy.has(event)) stack.close(key);
  });
  element.addEventListener('dismiss', event => {
    if (event.target === element && key !== undefined) stack.dismiss(key);
  });
  return {
    sync(now, stacking) {
      if (now !== key) leave?.();
      key = now;
      leave = stack.register(now, { stacking, element });
    },
  };
}
