import { addressFields, isActionRef, isBind, isPage, stepsOf } from '@inregister/definition';
import type { BlockCard, CompositionNode, Definition, PageCard } from '@inregister/definition';

/**
 * Where every value can travel, to say what can reach a field kept in the page's address (record 0073, IR661).
 *
 * Each place that holds a value (a state path, what an action takes, a local value, a setting, what an event carries) collects
 * marks: a call's answer, the visitor's own, a secret, or written by owner code. Marks are only added, so following every
 * route again until nothing is added ends, circles included. A place is read with everything above and below it, so a whole
 * answer or slice passed on keeps the marks of its fields.
 */

export type Mark = 'answer' | 'visitor' | 'secret' | 'code';

/** The marks on a value, each with why it has it, and where it was last put into state. */
export type Marks = ReadonlyMap<Mark, { readonly why: string; readonly at?: string }>;

const NONE: Marks = new Map();
/** What a person did with a control. A public answer they picked from is then their own choice; the rest stays. */
const AS_CHOSEN: readonly Mark[] = ['visitor', 'secret', 'code'];

const union = (...all: readonly Marks[]): Marks => {
  const out = new Map<Mark, { why: string; at?: string }>();
  for (const marks of all) for (const [mark, from] of marks) if (!out.has(mark)) out.set(mark, from);
  return out;
};
const chosen = (marks: Marks): Marks => new Map([...marks].filter(([mark]) => AS_CHOSEN.includes(mark)));
const marked = (mark: Mark, why: string): Marks => new Map([[mark, { why }]]);
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

const SECRET = /(password|passwd|passcode|passphrase)s?$|^(pwd|secret|token|otp|totp|apikey|onetimecode|credential)s?$/;

/** Does a name read as a password, token, secret or one-time code? Its words are read apart and in twos and threes, so `apiKey` and `one-time-code` count. */
export function readsAsSecret(name: string): boolean {
  const words = name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(word => word !== '');
  return words.some((_, at) => [1, 2, 3].some(length => at + length <= words.length && SECRET.test(words.slice(at, at + length).join(''))));
}

/** Places that hold values, by a root (which action, which drawn card) and a dotted path inside it. `''` is the whole of it. */
class Places {
  changed = false;
  private readonly held = new Map<string, Map<string, Marks>>();

  read(root: string, path: string): Marks {
    const found: Marks[] = [];
    for (const [at, marks] of this.held.get(root) ?? []) {
      if (at === '' || path === '' || at === path || at.startsWith(`${path}.`) || path.startsWith(`${at}.`)) found.push(marks);
    }
    return union(...found);
  }

  write(root: string, path: string, marks: Marks, site?: string): void {
    if (marks.size === 0) return;
    let paths = this.held.get(root);
    if (paths === undefined) this.held.set(root, (paths = new Map()));
    const before = paths.get(path) ?? NONE;
    if ([...marks.keys()].every(mark => before.has(mark))) return;
    const put = site === undefined ? marks : new Map([...marks].map(([mark, from]) => [mark, { why: from.why, at: site }]));
    paths.set(path, union(before, put));
    this.changed = true;
  }
}

/** What a bind can start from where a value is written. */
interface Env {
  readonly vars: Readonly<Record<string, Marks>>;
  /** A page's data names. */
  readonly data?: PageCard['data'];
  /** The action a value is written in: `args.` and `result.`. */
  readonly action?: { readonly name: string; readonly answer: Marks };
  /** One drawn copy of a composition, or a page: where its settings, local values and raised events are held. */
  readonly instance?: string;
  readonly text?: Marks;
  /** What an event carried, by the path inside it. */
  readonly event?: (path: string) => Marks;
}

/** Follows every route a value can take. Gives the marks that reach a state path. */
export function traceValues(definition: Definition): (path: string) => Marks {
  const slices = definition.contract.state;
  const calls = definition.contract.calls;
  const places = new Places();
  const isVisitorCall = (name: string): boolean => {
    const call = calls[name];
    const api = call?.backend.api;
    const source = api === undefined ? undefined : definition.contract.apis?.[api]?.session?.source;
    return call?.visitor === true || source === 'visitor-session' || source === 'provider';
  };
  const answerOf = (call: string | undefined, why: string): Marks =>
    union(marked('answer', why), call !== undefined && isVisitorCall(call) ? marked('visitor', `the visitor's own answer of "${call}"`) : NONE);

  /** The marks of a value as written: every bind in it, at any depth, a helper's args and a word's blanks included. */
  const valueOf = (value: unknown, env: Env): Marks => {
    if (Array.isArray(value)) return union(...value.map(one => valueOf(one, env)));
    if (!isObject(value)) return NONE;
    if (!isBind(value)) return union(...Object.values(value).map(one => valueOf(one, env)));
    return union(bound(value.$bind, env), valueOf(value['args' as keyof typeof value], env));
  };

  const bound = (path: string, env: Env): Marks => {
    const [head = '', ...rest] = path.split('.');
    const inside = rest.join('.');
    const read = (): Marks => {
      if (Object.hasOwn(env.vars, head)) return env.vars[head] ?? NONE;
      if (head === 'state') return places.read('state', inside);
      if (head === 'args' && env.action !== undefined) return places.read(`args ${env.action.name}`, inside);
      if (head === 'result' && env.action !== undefined) return env.action.answer;
      if (head === 'data' && env.data !== undefined) {
        const names = rest[0] === undefined ? Object.keys(env.data) : [rest[0]];
        return union(...names.map(name => (env.data?.[name] === undefined ? NONE : answerOf(env.data[name].call, `what "${env.data[name].call}" answered`))));
      }
      if (head === 'event' && env.event !== undefined) return env.event(inside);
      if (head === 'local' && env.instance !== undefined) return places.read(`local ${env.instance}`, inside);
      if (head === 'props' && env.instance !== undefined) return places.read(`props ${env.instance}`, inside);
      if (head === 'text') return env.text ?? NONE;
      return NONE;
    };
    // Content and words are the definition's own, so a label about passwords is not a password.
    const secret = head !== 'content' && head !== 'text' && head !== 'handle' && readsAsSecret(inside === '' ? head : inside);
    return union(read(), secret ? marked('secret', `"@${path}", which reads as a secret`) : NONE);
  };

  // What a page shows: every node, each composition opened where it is used.
  const walk = (nodes: readonly CompositionNode[], env: Env, at: string, scope: Drawn): Marks => union(...nodes.map((node, index) => visit(node, env, `${at}.${index}`, scope)));

  const visit = (node: CompositionNode, outer: Env, at: string, scope: Drawn): Marks => {
    const items = node.each === undefined ? NONE : valueOf(node.each, outer);
    const env: Env = node.each === undefined ? outer : { ...outer, vars: { ...outer.vars, [node.as ?? 'item']: items } };
    const otherwise = walk(node.otherwise ?? [], outer, `${at}.otherwise`, scope);
    if (node.outlet !== undefined) return union(scope.slots[node.outlet] ?? NONE, items, otherwise);

    const given = node.handle === undefined ? undefined : scope.reach[node.handle];
    const reached = Object.fromEntries(Object.entries(node.reach ?? {}).map(([handle, settings]) => [handle, union(...Object.values(settings).map(value => valueOf(value, env)))]));
    const reads = [node.props, node.text, node.key, (node.behaviours ?? []).map(behaviour => behaviour.with)];
    const password = readsAsPassword(node) ? marked('secret', 'what is typed in a password field') : NONE;
    let holds = union(items, ...reads.map(value => valueOf(value, env)), ...(given?.values() ?? []), ...Object.values(reached), password);
    const slots = Object.fromEntries(Object.entries(node.slots ?? {}).map(([name, children]) => [name, walk(children, env, `${at}.${name}`, scope)]));

    const card = node.use === undefined ? undefined : definition.entries[node.use];
    const composition = card !== undefined && !isPage(card) && card.kind === 'composition' && !scope.open.includes(card.name) ? card : undefined;
    const child = composition === undefined ? undefined : `${at}:${composition.name}`;
    const inside = composition === undefined || child === undefined ? NONE : open(composition, node, env, child, slots, reached, given, scope);
    holds = union(holds, ...Object.values(slots), inside);

    // A part it points at by handle, or that points at it, is part of what the control holds: a field and its list of choices.
    const linked = handlesRead(reads);
    if (node.handle !== undefined) scope.links.write('link', node.handle, holds);
    for (const handle of linked) scope.links.write('link', handle, holds);
    holds = union(holds, ...[...linked, ...(node.handle === undefined ? [] : [node.handle])].map(handle => scope.links.read('link', handle)));

    for (const [name, steps] of Object.entries(node.on ?? {})) {
      const native = chosen(union(holds, ...Object.values(env.vars)));
      const event = (path: string): Marks =>
        union(native, child === undefined ? NONE : places.read(`raised ${child} ${name}`, path), readsAsSecret(path) ? marked('secret', `"@event.${path}", which reads as a secret`) : NONE);
      const heard: Env = { ...env, event };
      for (const step of stepsOf(steps)) {
        if (isActionRef(step)) for (const [arg, value] of Object.entries(step.args ?? {})) places.write(`args ${step.action}`, arg, valueOf(value, heard));
        else if ('set' in step) for (const [local, value] of Object.entries(step.set)) places.write(`local ${env.instance}`, local.replace(/^local\./, ''), valueOf(value, heard));
        else if ('raise' in step) for (const [arg, value] of Object.entries(step.args ?? {})) places.write(`raised ${env.instance} ${step.raise}`, arg, valueOf(value, heard));
      }
    }
    return union(holds, otherwise);
  };

  /** Walks a composition as one use of it draws it, with what the use hands over. */
  const open = (card: BlockCard, node: CompositionNode, env: Env, child: string, slots: Readonly<Record<string, Marks>>, reach: Readonly<Record<string, Marks>>, given: Reached | undefined, scope: Drawn): Marks => {
    for (const [name, value] of Object.entries(node.props ?? {})) places.write(`props ${child}`, name, valueOf(value, env));
    for (const value of given?.values() ?? []) places.write(`props ${child}`, '', value);
    const inner: Env = { vars: {}, instance: child, text: valueOf(node.text, env) };
    for (const [name, local] of Object.entries(card.local ?? {})) places.write(`local ${child}`, name, valueOf(local.start, inner));
    const drawn: Drawn = { slots, reach: Object.fromEntries(Object.entries(reach).map(([handle, marks]) => [handle, new Map([[handle, marks]])])), links: scope.linksFor(child), linksFor: scope.linksFor, open: [...scope.open, card.name] };
    return walk(card.composition ?? [], inner, child, drawn);
  };

  const links = new Map<string, Places>();
  const linksFor = (instance: string): Places => {
    let found = links.get(instance);
    if (found === undefined) links.set(instance, (found = new Places()));
    return found;
  };

  // Where values start: the visitor's own slices, and everything an owner with code can write, which the door cannot read.
  for (const [name, slice] of Object.entries(slices)) if (slice.visitor === true) places.write('state', name, marked('visitor', `the visitor's own "${name}"`));
  for (const owner of Object.values(definition.owners)) {
    if (owner.code === undefined || Object.keys(owner.code).length === 0) continue;
    const code = marked('code', `the code of the owner "${owner.name}", which the check cannot read`);
    for (const name of Object.keys(owner.slices)) places.write('state', name, code);
    for (const name of Object.keys(owner.actions)) places.write(`args ${name}`, '', code);
  }

  const fileOf = (name: string): string => Object.values(definition.owners).find(owner => name in owner.actions)?.file ?? 'contract/actions.json';
  let linksChanged = true;
  while (places.changed || linksChanged) {
    places.changed = false;
    for (const found of links.values()) found.changed = false;
    for (const [name, action] of Object.entries(definition.contract.actions)) {
      const answer = answerOf(action.call, action.call === undefined ? 'what a call answered' : `what "${action.call}" answered`);
      const env: Env = { vars: {}, action: { name, answer } };
      for (const [path, value] of Object.entries(action.sets ?? {})) places.write('state', path, valueOf(value, env), `${fileOf(name)}: ${name}.sets.${path}`);
      for (const run of action.runs ?? []) for (const [arg, value] of Object.entries(run.with ?? {})) places.write(`args ${run.action}`, arg, valueOf(value, env));
    }
    for (const card of Object.values(definition.entries)) {
      if (!isPage(card)) continue;
      const instance = card.name;
      walk(card.composition ?? [], { vars: {}, instance, data: card.data }, instance, { slots: {}, reach: {}, links: linksFor(instance), linksFor, open: [] });
    }
    linksChanged = [...links.values()].some(found => found.changed);
  }

  return path => places.read('state', path);
}

/** What a use set on a handled part of the composition it uses. */
type Reached = ReadonlyMap<string, Marks>;

/** What the card being walked was drawn with. */
interface Drawn {
  readonly slots: Readonly<Record<string, Marks>>;
  readonly reach: Readonly<Record<string, Reached>>;
  /** What the parts with handles hold, in this drawn card. */
  readonly links: Places;
  readonly linksFor: (instance: string) => Places;
  /** The compositions being drawn around this spot, so one that holds itself (IR178) still ends. */
  readonly open: readonly string[];
}

/** The `handle.<name>` binds a value reads. */
function handlesRead(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(handlesRead);
  if (!isObject(value)) return [];
  const own = isBind(value) && value.$bind.startsWith('handle.') ? [value.$bind.slice('handle.'.length)] : [];
  return [...own, ...Object.values(value).flatMap(handlesRead)];
}

function readsAsPassword(node: CompositionNode): boolean {
  const props = node.props ?? {};
  return props['type'] === 'password' || [props['field'], props['name']].some(name => typeof name === 'string' && readsAsSecret(name));
}

/** The state paths of the fields kept in the address, of every slice but a visitor's, which is refused whole. */
export function addressedPaths(definition: Definition): { readonly slice: string; readonly field: string }[] {
  return Object.entries(definition.contract.state).flatMap(([slice, card]) => (card.visitor === true ? [] : addressFields(card.address).map(field => ({ slice, field: field.field }))));
}
