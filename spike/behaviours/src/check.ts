/**
 * SPIKE. The check rules a composed molecule needs, as real rules over a composition card, using the check's own `error`.
 * The codes are proposals (structure area 1, binding area 3); the numbers are the next free ones on main.
 *
 * IR143 trap-focus with no way out: no dismiss on the same atom reading the same value, and no event that sets it false.
 * IR144 select-one with no panel per control: its `panels` is not the refs of an `each` over the same list as its controls.
 * IR145 two behaviours on one atom take the same key, or keep the same ARIA true.
 * IR146 a behaviour is given a value its card does not read, or an atom answers an event nothing on it emits.
 * IR304 an event sets something other than a declared `local` value, or a bind reads a `local` the card does not declare.
 */
import { error, type Problem } from '../../../packages/check/src/problem.ts';
import type { BehaviourCard } from './behaviour.ts';
import type { CompositionCard, Handler, Node } from './compose.ts';
import dismiss from '../cards/dismiss.json' with { type: 'json' };
import trapFocus from '../cards/trap-focus.json' with { type: 'json' };
import rovingFocus from '../cards/roving-focus.json' with { type: 'json' };
import selectOne from '../cards/select-one.json' with { type: 'json' };

export const BEHAVIOUR_CARDS: Readonly<Record<string, BehaviourCard>> = Object.fromEntries(
  ([dismiss, trapFocus, rovingFocus, selectOne] as unknown as BehaviourCard[]).map(card => [card.name, card]),
);

/** The events each coded atom raises, by name. The real check reads them from the cards; the spike lists the ones it uses. */
const ATOM_EVENTS: Readonly<Record<string, readonly string[]>> = { button: ['press'], 'close-button': ['press'], 'text-field': ['change'] };

const handlersOf = (on: Node['on'], event: string): readonly Handler[] => {
  const got = on?.[event];
  return got === undefined ? [] : Array.isArray(got) ? (got as readonly Handler[]) : [got as Handler];
};

/** Every node, with where it is. */
function* walk(nodes: readonly Node[], at: string): Generator<{ node: Node; at: string }> {
  for (const [index, node] of nodes.entries()) {
    const here = `${at}[${index}]`;
    yield { node, at: here };
    yield* walk(node.children ?? [], `${here}.children`);
  }
}

/** The ARIA a card keeps true, by the attribute names in it, so two cards that both set `role` or `tabindex` on items clash. */
function ariaClaims(card: BehaviourCard): string[] {
  return card.aria.flatMap(line => {
    const [on = '', what = ''] = line.split(':');
    return [...what.matchAll(/\b(role|aria-[a-z]+|tabindex|hidden|inert)\b/g)].map(match => `${on.trim()}:${match[1]}`);
  });
}

export function checkComposition(card: CompositionCard, file: string): Problem[] {
  const out: Problem[] = [];
  const locals = new Set(Object.keys(card.local ?? {}));
  const all = [...walk(card.composition, 'composition')];
  // Every place that sets a local value false, from any event on any node.
  const setsFalse = new Set<string>();
  for (const { node } of all) for (const event of Object.keys(node.on ?? {})) for (const handler of handlersOf(node.on, event)) for (const [target, value] of Object.entries(handler.set ?? {})) if (value === false) setsFalse.add(target);

  for (const { node, at } of all) {
    const uses = node.behaviours ?? [];
    const cards = uses.map(use => BEHAVIOUR_CARDS[use.use]);
    // IR146: what is given must be read, and what is answered must be emitted.
    uses.forEach((use, index) => {
      const behaviour = cards[index];
      if (behaviour === undefined) {
        out.push(error('IR146', `"${card.name}" uses a behaviour "${use.use}" that is not on the shared list.`, `${file}#${at}.behaviours[${index}]`, `Use one of ${Object.keys(BEHAVIOUR_CARDS).join(', ')}.`));
        return;
      }
      for (const name of Object.keys(use.with ?? {})) if (!(name in behaviour.reads)) out.push(error('IR146', `"${use.use}" on "${node.use}" is given "${name}", which it does not read.`, `${file}#${at}.behaviours[${index}].with.${name}`, `Give only ${Object.keys(behaviour.reads).join(', ')}.`));
    });
    const emitted = new Set([...(ATOM_EVENTS[node.use ?? ''] ?? []), ...cards.flatMap(one => Object.keys(one?.emits ?? {}))]);
    for (const event of Object.keys(node.on ?? {})) if (!emitted.has(event)) out.push(error('IR146', `"${node.use}" answers "${event}", but neither it nor a behaviour on it raises that event.`, `${file}#${at}.on.${event}`, emitted.size > 0 ? `Answer one of ${[...emitted].join(', ')}.` : `Attach the behaviour that raises "${event}", or take the handler off.`));

    // IR145: one key, one owner; one ARIA attribute, one owner.
    const keys = new Map<string, string>();
    const aria = new Map<string, string>();
    for (const behaviour of cards) {
      if (behaviour === undefined) continue;
      for (const key of behaviour.keys) {
        const earlier = keys.get(key);
        if (earlier !== undefined) out.push(error('IR145', `"${earlier}" and "${behaviour.name}" on one "${node.use}" both take the ${key} key.`, `${file}#${at}.behaviours`, `Keep one of them on this atom, or move one to another atom.`));
        keys.set(key, behaviour.name);
      }
      for (const claim of ariaClaims(behaviour)) {
        const earlier = aria.get(claim);
        if (earlier !== undefined) out.push(error('IR145', `"${earlier}" and "${behaviour.name}" on one "${node.use}" both keep ${claim.replace(':', ' ')} true.`, `${file}#${at}.behaviours`, `Only one behaviour may own an ARIA attribute on an atom.`));
        aria.set(claim, behaviour.name);
      }
    }

    // IR143: a trap needs a way out.
    for (const use of uses.filter(one => one.use === 'trap-focus')) {
      const active = use.with?.['active'];
      const target = typeof active === 'string' && active.startsWith('@local.') ? active.slice(1) : undefined;
      const dismissed = uses.some(one => one.use === 'dismiss' && one.with?.['active'] === active) && (target === undefined || handlersOf(node.on, 'dismiss').some(handler => handler.set?.[target] === false));
      const pressedOut = target !== undefined && setsFalse.has(target);
      if (!dismissed && !pressedOut) out.push(error('IR143', `"${card.name}" traps focus in "${node.use}" with no way out: nothing sets ${target ?? JSON.stringify(active)} back to false.`, `${file}#${at}.behaviours`, `Add { "use": "dismiss", "with": { "active": ${JSON.stringify(active)} } } and answer "dismiss" with { "set": { "${target ?? 'local.open'}": false } }, or give a close-button inside an "on press" that sets it false.`));
    }

    // IR144: a panel per control.
    for (const use of uses.filter(one => one.use === 'select-one')) {
      const panels = use.with?.['panels'];
      const ref = typeof panels === 'string' && panels.startsWith('@refs.') ? panels.slice('@refs.'.length) : undefined;
      const controls = (node.children ?? []).find(child => child.each !== undefined);
      const panelNode = all.find(one => one.node.ref === ref)?.node;
      const listOf = (each: string | undefined): string => (each ?? '').split(' as ')[0]?.trim() ?? '';
      if (ref === undefined || panelNode === undefined || controls === undefined || listOf(panelNode.each) !== listOf(controls.each)) {
        out.push(error('IR144', `"${card.name}" chooses one of the controls in "${node.use}", but does not give one panel per control.`, `${file}#${at}.behaviours`, `Draw the controls with "each" over a list, draw the panels with "each" over the same list and "ref": "panel", and give select-one "panels": "@refs.panel".`));
      }
    }

    // IR304: events set only declared local values, and binds read only declared ones.
    for (const event of Object.keys(node.on ?? {})) {
      for (const handler of handlersOf(node.on, event)) {
        for (const target of Object.keys(handler.set ?? {})) {
          const [head, name = ''] = target.split('.');
          if (head !== 'local' || !locals.has(name)) out.push(error('IR304', `"${card.name}" sets "${target}" on ${event}, which is not one of its local values.`, `${file}#${at}.on.${event}`, locals.size > 0 ? `Set one of ${[...locals].map(one => `local.${one}`).join(', ')}, or declare it under "local".` : `Declare it under "local" on the card first.`));
        }
      }
    }
    const reads = JSON.stringify([node.props, node.text, node.behaviours]).matchAll(/@local\.([a-zA-Z0-9]+)/g);
    for (const [, name = ''] of reads) if (!locals.has(name)) out.push(error('IR304', `"${card.name}" reads "local.${name}", which it does not declare.`, `${file}#${at}`, `Declare "${name}" under "local" on the card.`));
  }
  return out;
}
