import { SHIPPED_HELPERS, stepsProblem, addressFields, isActionRef, isBind, isPage, ownValue, raisedIn, schemaAt, stepsOf } from '@inregister/definition';
import type { Bind, BlockCard, CompositionNode, Definition, PageCard, Schema } from '@inregister/definition';
import { ownerOf } from './lookup.ts';
import { writesOf } from '../../web/src/contract/store.ts';

/**
 * Where every value can travel, to say what can reach a field kept in the page's address (record 0073, IR661), and which
 * slices can be given a visitor's value (record 0092, IR670).
 *
 * Each place that holds a value (a state path, what an action takes, a local value, a setting, what an event carries) collects
 * marks: a call's answer, the visitor's own (their call, their slice, or a call asked with either), a secret, or written by
 * owner code. Marks are only added, so following every
 * route again until nothing is added ends, circles included. A place is read with everything above and below it, so a whole
 * answer or slice passed on keeps the marks of its fields.
 */

/**
 * `typed` is what a person typed, and `private` what they typed on a page that needs them signed in: only IR670 reads the two.
 * `to:<name>` is a value made from the address link of that name, so a helper that joins a value onto it is followed there.
 */
export type Mark = 'answer' | 'visitor' | 'secret' | 'code' | 'typed' | 'private' | `to:${string}`;

/** The marks on a value, each with why it has it, and where it was last put into state. */
export type Marks = ReadonlyMap<Mark, { readonly why: string; readonly at?: string }>;

const NONE: Marks = new Map();
/** What a person did with a control. A public answer they picked from is then their own choice; the rest stays. */
const AS_CHOSEN: readonly Mark[] = ['visitor', 'secret', 'code', 'typed', 'private'];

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

/** The words a setting can turn out to be. `null` when the definition does not say: it could be any. */
type Possible = readonly string[] | null;
type Settings = Readonly<Record<string, Possible>>;

/** What a field may ask for that makes what is typed in it a secret. */
const SECRET_ASKS = ['current-password', 'new-password', 'one-time-code'];

/** The settings that say a field is secret, each with the words that say so. `kind` is the product's text field, `type` a company's. */
const SECRET_BY_WORD: Readonly<Record<string, readonly string[]>> = { kind: ['password'], type: ['password'], autocomplete: SECRET_ASKS };

/** The settings that name another part, with the setting that part is named by. Plain names are the page's, so they reach into compositions. */
const NAMES_ANOTHER: Readonly<Record<string, string>> = { suggestions: 'name', for: 'field' };

const oneOf = (values: unknown): Possible => (Array.isArray(values) && values.every(one => typeof one === 'string') ? (values as string[]) : null);

/** What a shape along a dotted path can be, when it is a closed list of words. */
function shapeWords(shape: unknown, path: readonly string[]): Possible {
  const at = path.reduce<unknown>((from, key) => (isObject(from) && isObject(from['properties']) ? ownValue(from['properties'], key) : undefined), shape);
  return isObject(at) ? oneOf(at['enum']) : null;
}

/** The words a setting of a block can hold by its card: a closed list, or any. Nothing when the block has no such setting. */
function declared(card: BlockCard | PageCard | undefined, name: string): Possible {
  const props = card !== undefined && !isPage(card) && isObject(card.props) ? card.props['properties'] : undefined;
  const at = isObject(props) ? ownValue(props, name) : undefined;
  return at === undefined ? [] : isObject(at) ? oneOf(at['enum']) : null;
}

/** Places that hold values, by a root (which action, which drawn card) and a dotted path inside it. `''` is the whole of it. */
class Places {
  private static made = 0;
  readonly id = (Places.made += 1);
  changed = false;
  private readonly held = new Map<string, Map<string, Marks>>();
  /** What is at or under each path, so a read costs the depth of its path and not the number of paths. */
  private readonly below = new Map<string, Map<string, Marks>>();

  /** Every path of one root that holds something, with what it holds. */
  entries(root: string): readonly (readonly [string, Marks])[] {
    return [...(this.held.get(root) ?? [])];
  }

  /** `without` names paths left out with all under them, unless the path asked for is one of them or under one. */
  read(root: string, path: string, without: readonly string[] = []): Marks {
    const under = (at: string, one: string): boolean => at === one || at.startsWith(`${one}.`);
    const out = without.filter(one => !under(path, one));
    if (out.length === 0) {
      const paths = this.held.get(root);
      if (path === '') return this.below.get(root)?.get('') ?? NONE;
      const above = prefixes(path).slice(0, -1).map(one => paths?.get(one) ?? NONE);
      return union(this.below.get(root)?.get(path) ?? NONE, ...above);
    }
    const found: Marks[] = [];
    for (const [at, marks] of this.held.get(root) ?? []) {
      if (out.some(one => under(at, one))) continue;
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
    let under = this.below.get(root);
    if (under === undefined) this.below.set(root, (under = new Map()));
    for (const one of prefixes(path)) under.set(one, union(under.get(one) ?? NONE, put));
    this.changed = true;
  }
}

/** A dotted path and every path around it, the whole of the root first. */
const prefixes = (path: string): readonly string[] => (path === '' ? [''] : ['', ...String(path).split('.').map((_, at, parts) => parts.slice(0, at + 1).join('.'))]);

/**
 * The most work one trace does before the change is refused (IR672). A drawn node counts for four and an action for one, so
 * this is some 100,000 nodes: fifteen times what the sample definition asks.
 */
const MOST_WORK = 400_000;
const TOO_MUCH = Symbol('too much to follow');

/** What a bind can start from where a value is written. */
interface Env {
  readonly vars: Readonly<Record<string, Marks>>;
  /** The shape of each loop variable, where the list it is from says it. */
  readonly items?: Readonly<Record<string, Schema | undefined>>;
  /** A page's data names. */
  readonly data?: PageCard['data'];
  /** The action a value is written in: `args.` and `result.`. */
  readonly action?: { readonly name: string; readonly answer: Marks };
  /** One drawn copy of a composition, or a page: where its settings, local values and raised events are held. */
  readonly instance?: string;
  /** The page needs a signed-in visitor. */
  readonly private?: boolean;
  readonly text?: Marks;
  /** The node a value is written on, to say where a link is made. */
  readonly at?: string;
  /** The composition being drawn, for the shapes of its settings and local values. */
  readonly card?: BlockCard;
  /** What each setting of the composition being drawn can be. */
  readonly settings?: Settings;
  /** What an event carried, by the path inside it. */
  readonly event?: (path: string) => Marks;
}

/** The args of each operation that name a field to read (0074), or to put in, which a compare then reads. `where` names one in each of its tests. */
export const NAMES_A_FIELD: Readonly<Record<string, readonly string[]>> = {
  at: ['key'],
  average: ['of'],
  'by-day': ['from', 'to', 'every', 'until'],
  'column-groups': ['by'],
  computed: ['first', 'second', 'as'],
  grouped: ['by', 'total'],
  'grid-rows': ['level'],
  'grouped-levels': ['by', 'total', 'leaf'],
  least: ['of'],
  most: ['of'],
  numbered: ['next'],
  pivot: ['by', 'across', 'values'],
  'share-cells': ['of'],
  sorted: ['by', 'level'],
  total: ['of', 'times'],
  values: ['field'],
  'with-field': ['key'],
};

/** Every field one test of `where` reads: `field`, and those in `also`. A list that is bound is kept whole, so it is not known. */
const testFields = (test: Readonly<Record<string, unknown>>): readonly unknown[] => {
  const also = test['also'];
  return [test['field'], ...(also === undefined ? [] : Array.isArray(also) ? also : [also])];
};

/** The fields an operation is told to read, or `undefined` when one is not typed in, so nothing here can say which. */
function fieldsRead(via: string, args: Bind['args']): readonly string[] | undefined {
  const typed = (values: readonly unknown[]): readonly string[] | undefined => (values.some(value => isObject(value) || Array.isArray(value)) ? undefined : values.map(String));
  if (via === 'where') {
    const tests = args?.['tests'];
    if (tests === undefined) return [];
    if (!Array.isArray(tests) || !tests.every(test => isObject(test) && !isBind(test))) return undefined;
    return typed(tests.flatMap(test => testFields(test as Readonly<Record<string, unknown>>)));
  }
  // One that is left out reads nothing.
  return typed((ownValue(NAMES_A_FIELD, via) ?? []).map(arg => args?.[arg]).filter(name => name !== undefined));
}

/** The answer for each thing asked about, worked out once: a card may ask of one wide shape, or be walked, thousands of times. */
function once<K extends object, V>(work: (of: K) => V): (of: K) => V {
  const known = new WeakMap<K, { readonly is: V }>();
  return of => {
    let found = known.get(of);
    if (found === undefined) known.set(of, (found = { is: work(of) }));
    return found.is;
  };
}

/** The first field name typed in a value that reads as a secret. */
const secretTypedIn = once((value: object): string | undefined => namesTyped(value).find(readsAsSecret));
const secretTyped = (value: unknown): string | undefined => (typeof value === 'object' && value !== null ? secretTypedIn(value) : undefined);

/** Every field name typed in what a helper is handed, outside the binds in it. */
function namesTyped(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(namesTyped);
  if (!isObject(value) || isBind(value)) return [];
  return Object.entries(value).flatMap(([name, one]) => [name, ...namesTyped(one)]);
}

/** Whether a group of what a card says is in a shape, at any depth. */
const holdsGroup = once((shape: Schema): boolean => JSON.stringify(shape).includes('"object"'));

/** The product's helpers that give items of the list they are handed and no others. `added` and `toggled` bring in more. */
const PICKS: ReadonlySet<string> = new Set(['moved', 'ordered', 'kept', 'dropped', 'taken', 'where', 'sorted']);

/** The arg of each operation that is compared whole with the value, or with the items of it. */
const COMPARES: Readonly<Record<string, string>> = { equals: 'to', match: 'to', holds: 'item', toggled: 'item', 'holds-all': 'all', 'holds-part': 'all', kept: 'keys', dropped: 'keys', added: 'with', at: 'key', changed: 'key', where: 'tests' };

/** Whether a value may be a group, or hold one, with a field that reads as a secret. */
type MayHold = 'yes' | 'no' | 'unknown';

const secretIn = (shape: Schema | undefined): MayHold => (shape === undefined ? 'unknown' : secretInside(shape));
const secretInside = once((shape: Schema): MayHold => {
  if (shape.enum !== undefined) return 'no';
  if (shape.type === 'array') return secretIn(shape.items);
  if (shape.type !== 'object') return shape.type === undefined ? 'unknown' : 'no';
  const fields = Object.entries(shape.properties ?? {});
  const inside = [...fields.map(([name, one]): MayHold => (readsAsSecret(name) ? 'yes' : secretIn(one))), ...(fields.length === 0 || shape.values !== undefined ? [secretIn(shape.values)] : [])];
  return inside.includes('yes') ? 'yes' : inside.includes('unknown') ? 'unknown' : 'no';
});

/** Every path a value as written reads, whatever helper it goes through. */
function pathsIn(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(pathsIn);
  if (!isObject(value)) return [];
  return isBind(value) ? [value.$bind, ...pathsIn(value.args)] : Object.values(value).flatMap(pathsIn);
}

/** The same, each path once, and once for each value written. */
const pathsOnce = once((value: object): readonly string[] => [...new Set(pathsIn(value))]);

/**
 * Two values compared whole: a yes or no about them tells whether a secret in one was guessed. It is safe only when one of them
 * is known to hold none. What nobody says the shape of may hold one.
 */
function comparedWhole(bind: Bind, shape: (path: string) => Schema | undefined, may: (shape: Schema | undefined) => MayHold): Marks {
  const arg = bind.via === undefined ? undefined : ownValue(COMPARES, bind.via);
  if (arg === undefined) return NONE;
  const given = bind.args?.[arg];
  const value = shape(bind.$bind);
  // `where` compares the fields each test names, of each item.
  const pairs: (readonly [Schema | undefined, unknown])[] =
    bind.via === 'where' && Array.isArray(given)
      ? given.flatMap(test => (isObject(test) ? testFields(test).map(field => (typeof field === 'string' ? ([schemaAt(value?.items, [field]), test['to']] as const) : ([undefined, test] as const))) : [[undefined, test] as const]))
      : [[value, given]];
  for (const [one, to] of pairs) {
    const other = may(one) === 'no' ? undefined : (typeof to === 'object' && to !== null ? pathsOnce(to) : []).find(path => may(shape(path)) !== 'no');
    if (other !== undefined) return marked('secret', `"@${bind.$bind}" compared whole with "@${other}", where a field may read as a secret`);
  }
  return NONE;
}

/** The product's controls with an input that a person sets by pressing or picking, never by typing. */
const PICKED: readonly string[] = ['checkbox', 'radio', 'switch', 'slider', 'colour-field', 'colour-area'];

/** Does a person type in this block? A company's own block with an input counts, since its card cannot say otherwise. */
const types = (card: BlockCard): boolean => (card.control === 'input' || card.control === 'textarea') && !PICKED.includes(card.name);

/** Words typed in a value outside the binds in it. */
const literals = (value: unknown): string[] => (typeof value === 'string' ? [value] : !isObject(value) && !Array.isArray(value) ? [] : isObject(value) && isBind(value) ? literals(value.args) : Object.values(value).flatMap(literals));

/** The start of a path or of a link to another site, and of a query. */
const PATH = /^(\/[\w~-]|[a-z][a-z0-9+.-]*:\/\/|[?#&][\w-]*=)\S*$/i;
const QUERY = /^([?#&]|(\/|[a-z][a-z0-9+.-]*:\/\/)\S*[?#])\S*$/i;

/** Does a setting hold an address, or a group with one in it, such as a picture? A browser asks for it, and may keep it. */
const holdsAddress = (shape: Schema): boolean => shape.format === 'route' || shape.format === 'address' || Object.values(shape.properties ?? {}).some(holdsAddress);

/** The settings HTML itself takes as addresses. A site's own card may not say so, and they are addresses all the same. */
const ADDRESS_NAMES: ReadonlySet<string> = new Set(['href', 'src', 'poster', 'captions']);

/** Is this setting an address? By what the card says, or by its name. */
const isAddressProp = (card: BlockCard | PageCard | undefined, name: string): boolean => {
  if (ADDRESS_NAMES.has(name)) return true;
  if (card === undefined || isPage(card)) return false;
  const shape = ownValue(card.props?.properties, name);
  return (name === 'to' && card.control === 'a') || (shape !== undefined && holdsAddress(shape));
};

export interface Trace {
  /** The marks that reach a state path. */
  (path: string): Marks;
  /** The links and addresses made from a visitor's value or from words typed privately: where, and from what. */
  readonly links: ReadonlyMap<string, string>;
  /** There was too much to follow, so the marks are not all of them: the change is refused. */
  readonly over: boolean;
}

/** Follows every route a value can take. */
export function traceValues(definition: Definition): Trace {
  const slices = definition.contract.state;
  const calls = definition.contract.calls;
  const places = new Places();
  let work = 0;
  const spend = (units: number): void => {
    if ((work += units) > MOST_WORK) throw TOO_MUCH;
  };
  /**
   * What each composition gave this time round, by everything it was drawn with. The same composition drawn with the same
   * marks is one copy, so one that places another twice costs no more at each level.
   */
  const drawnAlike = new Map<string, { readonly child: string; holds?: Marks }>();
  const isVisitorCall = (name: string): boolean => {
    const call = ownValue(calls, name);
    const api = call?.backend.api;
    const source = api === undefined ? undefined : ownValue(definition.contract.apis, api)?.session?.source;
    return call?.visitor === true || source === 'visitor-session' || source === 'provider';
  };
  /** A call asked with a visitor's value answers about them, though anyone may make it. */
  const answerOf = (call: string | undefined, why: string, asked: Marks = NONE): Marks =>
    union(
      marked('answer', why),
      call !== undefined && isVisitorCall(call) ? marked('visitor', `the visitor's own answer of "${call}"`) : NONE,
      asked.has('visitor') || asked.has('private') ? marked('visitor', `what "${call ?? ''}" answered when asked with a visitor's value or words typed privately`) : NONE,
    );

  /** An address kept in history and logs is one, whether a slice writes it or a page puts it together. */
  const addressLinks = new Map<string, string>();
  const putTogether = (bind: Bind, marks: Marks, at: string): void => {
    const card = ownValue(definition.helpers, bind.via ?? '');
    const typed = [...literals(bind.args), ...(card?.steps === undefined || SHIPPED_HELPERS.includes(bind.via ?? '') ? [] : [...literals(card.steps), ...literals(card.gives)])];
    const from = (typed.some(word => PATH.test(word)) ? (marks.get('private') ?? marks.get('secret')) : undefined) ?? (typed.some(word => QUERY.test(word)) ? (marks.get('visitor') ?? marks.get('secret')) : undefined);
    if (from !== undefined && !addressLinks.has(at)) addressLinks.set(at, from.why);
  };

  const intoAddress = (link: Marks, given: Marks): void => {
    const carried: Marks = new Map([...given].filter(([mark]) => mark === 'visitor' || mark === 'secret'));
    for (const mark of link.keys()) {
      if (!mark.startsWith('to:')) continue;
      for (const { slice, field } of addressedPaths(definition)) {
        if (addressFields(slices[slice]?.address).some(one => one.field === field && `to:${one.name}` === mark)) places.write('state', `${slice}.${field}`, carried);
      }
    }
  };

  /** The marks of a value as written: every bind in it, at any depth, a helper's args and a word's blanks included. */
  const valueOf = (value: unknown, env: Env): Marks => {
    if (Array.isArray(value)) return union(...value.map(one => valueOf(one, env)));
    if (!isObject(value)) return NONE;
    if (!isBind(value)) return union(...Object.values(value).map(one => valueOf(one, env)));
    const base = bound(value.$bind, env);
    const args = valueOf(value['args' as keyof typeof value], env);
    // A helper that puts values together with an address link puts them in the address the page then reads back. The page
    // links are made by `page-window` from a number of pages, and are what a press on a page link writes.
    const whole = union(base, args);
    if ('via' in value && value.via !== 'page-window') {
      intoAddress(whole, whole);
      putTogether(value, whole, env.at ?? `"@${value.$bind}"`);
    }
    // What goes through a helper keeps every mark it came with; a site's own helper (0084) can only add to them.
    return union(whole, insideHelper(value), comparedWhole(value, path => shapeHere(path, env), secretIn));
  };

  /** The shape of one item of a list. A helper that only picks or orders gives the list's own items; one that adds may not. */
  const itemShape = (each: unknown, env: Env): Schema | undefined => {
    if (!isBind(each) || (each.via !== undefined && !PICKS.has(each.via))) return undefined;
    return shapeHere(each.$bind, env)?.items;
  };

  /** The shape of what a bind reads, where a card or a slice says it. */
  const shapeHere = (path: string, env: Env): Schema | undefined => {
    const [head = '', name = '', ...rest] = path.split('.');
    // A loop variable wins over anything else of its name, as it does where a page is drawn.
    if (Object.hasOwn(env.vars, head)) return schemaAt(ownValue(env.items, head), path.split('.').slice(1));
    if (head === 'state') return schemaAt(ownValue(slices, name)?.shape, rest);
    if (head === 'local') return schemaAt(ownValue(env.card?.local, name)?.shape, rest);
    if (head === 'props') return schemaAt(ownValue(env.card?.props?.properties, name), rest);
    if (head === 'args' && env.action !== undefined) return schemaAt(ownValue(definition.contract.actions, env.action.name)?.takes, [name, ...rest]);
    return undefined;
  };

  /**
   * The secrets a helper takes out of what it is handed: a field an operation is told to read, and in a site's own helper
   * (0084) every name its steps read. A page can hand over a whole group, so what goes in does not say what comes out.
   */
  const insideHelper = (bind: Bind): Marks => {
    if (bind.via === undefined) return NONE;
    const names = fieldsRead(bind.via, bind.args);
    const field = names === undefined ? marked('secret', `a field of "@${bind.$bind}" whose name is not known until the page runs, so it may be a secret`) : names.some(readsAsSecret) ? marked('secret', `a field of "@${bind.$bind}" which reads as a secret`) : NONE;
    // A group typed in to compare with names its fields too, and a yes or no about one tells something of it.
    const typed = secretTyped(bind.args);
    return union(field, typed === undefined ? NONE : marked('secret', `"${typed}", which reads as a secret, compared in "${bind.via}"`), insideCard(bind.via));
  };

  /** The same for the card of a site's own helper: each worked out once, however many use it. One that is refused is not read. */
  const cardsRead = new Map<string, Marks>();
  const insideCard = (via: string): Marks => {
    const known = cardsRead.get(via);
    if (known !== undefined) return known;
    const card = SHIPPED_HELPERS.includes(via) ? undefined : ownValue(definition.helpers, via);
    if (card?.steps === undefined || stepsProblem(via, definition.helpers) !== undefined) return NONE;
    const look = (value: unknown): Marks => {
      if (Array.isArray(value)) return union(...value.map(look));
      if (!isObject(value)) return NONE;
      if (!isBind(value)) return union(...Object.values(value).map(look));
      const [head = '', ...rest] = value.$bind.split('.');
      // After `steps` comes the step's own name, which reads nothing.
      const read = readsAsSecret((head === 'steps' ? rest.slice(1) : rest).join('.')) ? marked('secret', `"@${value.$bind}" in the helper "${via}", which reads as a secret`) : NONE;
      return union(read, look(value.args), insideHelper(value), comparedWhole(value, inCard, mayInCard));
    };
    // A page may hand over more fields than the card says, so any group here may hold a secret, and so may what is not said.
    const mayInCard = (shape: Schema | undefined): MayHold => (secretIn(shape) === 'no' && shape !== undefined && !holdsGroup(shape) ? 'no' : 'yes');
    const inCard = (path: string): Schema | undefined => {
      const [head = '', name = '', ...rest] = path.split('.');
      const step = head === 'steps' ? ownValue(card.steps, name) : undefined;
      const from = head === 'value' ? card.value : head === 'args' ? card.takes : step?.via === undefined ? undefined : ownValue(definition.helpers, step.via)?.returns;
      return schemaAt(from, head === 'steps' ? rest : path.split('.').slice(1));
    };
    // What it gives may be compared where it is used, so the fields typed there are read as those in an arg are.
    const typed = secretTyped(card.gives);
    const found = union(look(card.steps), look(card.gives), typed === undefined ? NONE : marked('secret', `"${typed}", which reads as a secret, in what the helper "${via}" gives`));
    cardsRead.set(via, found);
    return found;
  };

  const bound = (path: string, env: Env): Marks => {
    const [head = '', ...rest] = path.split('.');
    const inside = rest.join('.');
    const read = (): Marks => {
      if (Object.hasOwn(env.vars, head)) return env.vars[head] ?? NONE;
      if (head === 'state') return places.read('state', inside);
      if (head === 'address' && inside !== '') return marked(`to:${inside}`, `the address link "${inside}"`);
      if (head === 'args' && env.action !== undefined) return places.read(`args ${env.action.name}`, inside);
      if (head === 'result' && env.action !== undefined) return env.action.answer;
      if (head === 'data' && env.data !== undefined) {
        const names = rest[0] === undefined ? Object.keys(env.data) : [rest[0]];
        return union(
          ...names.map(name => {
            const item = ownValue(env.data, name);
            return item === undefined ? NONE : answerOf(item.call, `what "${item.call}" answered`, valueOf(item.input, { vars: {} }));
          }),
        );
      }
      if (head === 'event' && env.event !== undefined) return env.event(inside);
      if (head === 'local' && env.instance !== undefined) return places.read(`local ${env.instance}`, inside);
      if (head === 'props' && env.instance !== undefined) return places.read(`props ${env.instance}`, inside);
      if (head === 'text') return env.text ?? NONE;
      return NONE;
    };
    // Content and words are the definition's own, so a label about passwords is not a password. A loop's name is read first, as
    // the drawer reads it, so a list item called `content` is the list's item.
    const own = !Object.hasOwn(env.vars, head) && (head === 'content' || head === 'text' || head === 'handle');
    const secret = !own && readsAsSecret(inside === '' ? head : inside);
    return union(read(), secret ? marked('secret', `"@${path}", which reads as a secret`) : NONE);
  };

  /** The words a value as written can be where it is written. */
  const possible = (value: unknown, env: Env): Possible => {
    if (typeof value === 'string') return [value];
    if (!isBind(value)) return [];
    if ('via' in value) return null;
    const [head = '', ...rest] = value.$bind.split('.');
    // What a loop's item says is not worked out, whatever the loop is called.
    if (Object.hasOwn(env.vars, head)) return null;
    if (head === 'props' && rest.length === 1) return env.settings?.[rest[0] as string] ?? (Object.hasOwn(env.settings ?? {}, rest[0] as string) ? null : []);
    if (head === 'state') return shapeWords(ownValue(slices, rest[0] ?? '')?.shape, rest.slice(1));
    return null;
  };

  /** What each setting of a node can be once drawn: what it writes, or what a use set on it by `reach`. A variant sets looks only (IR175). */
  const settingsOf = (node: CompositionNode, env: Env, reached: Settings | undefined): Settings => ({
    ...Object.fromEntries(Object.entries(node.props ?? {}).map(([name, value]) => [name, possible(value, env)])),
    ...reached,
  });

  /** Is what is typed or picked here a secret? A setting the definition cannot work out counts by what the block allows. */
  const secretField = (use: string | undefined, settings: Settings): boolean => {
    const card = use === undefined ? undefined : ownValue(definition.entries, use);
    for (const [name, secrets] of Object.entries(SECRET_BY_WORD)) {
      if (!Object.hasOwn(settings, name)) continue;
      const words = ownValue(settings, name) ?? declared(card, name);
      if (words === null || words.some(word => tokensOf(word).some(token => secrets.includes(token)))) return true;
    }
    return [settings['field'], settings['name']].some(words => words?.some(readsAsSecret) === true);
  };

  /** The names some part asks for, so a part that has one is tied to whoever asks. */
  const asked = new Set<string>();
  /** Ties a part to those it names and those that name it, on one page, so each holds what the other does. */
  const tie = (settings: Settings, holds: Marks, ties: Places): Marks => {
    const keys: string[] = [];
    for (const [naming, named] of Object.entries(NAMES_ANOTHER)) {
      if (Object.hasOwn(settings, naming)) {
        for (const word of ownValue(settings, naming) ?? ['*']) {
          const key = `${named} ${word}`;
          keys.push(key);
          if (!asked.has(key)) {
            asked.add(key);
            ties.changed = true;
          }
        }
      }
      if (Object.hasOwn(settings, named)) {
        for (const word of ownValue(settings, named) ?? ['*']) {
          for (const key of asked) if (key === `${named} ${word}` || key === `${named} *` || (word === '*' && key.startsWith(`${named} `))) keys.push(key);
        }
      }
    }
    for (const key of keys) ties.write(key, '', holds);
    return union(holds, ...keys.map(key => ties.read(key, '')));
  };

  /** The forms each drawn `form` may be, by where it is drawn, and every name a control was joined to (`join-form`). */
  const formNames = new Map<string, readonly string[]>();
  const joinedTo = new Set<string>();
  /**
   * The boxes of a node whose controls join a form elsewhere (`join-form`): the form is one more box for all it holds. Such a
   * box stands before the page, so the last one is still the nearest.
   */
  const joining = (node: CompositionNode, env: Env, boxes: readonly string[]): readonly string[] => {
    const names = (node.behaviours ?? []).flatMap(one => (one.use === 'join-form' && one.with?.['form'] !== undefined ? (possible(one.with?.['form'], env) ?? ['*']) : [])).filter(name => name !== '');
    for (const name of names) joinedTo.add(name);
    return names.length === 0 ? boxes : [...new Set([...names.map(name => `join ${name}`), ...boxes])];
  };
  /** What a press in a box is given: its own named fields, and for a form those joined to it from elsewhere on the page. */
  const fieldsOf = (box: string, ties: Places): readonly (readonly [string, Marks])[] => {
    const names = formNames.get(box) ?? [];
    const also = names.flatMap(name => (name === '*' ? [...joinedTo] : [name, '*']));
    return [box, ...new Set(also.map(name => `join ${name}`))].flatMap(one => ties.entries(`fields ${one}`));
  };

  // What a page shows: every node, each composition opened where it is used.
  const walk = (nodes: readonly CompositionNode[], env: Env, at: string, scope: Drawn): Marks => union(...nodes.map((node, index) => visit(node, env, `${at}.${index}`, scope)));

  const visit = (node: CompositionNode, outer: Env, at: string, scope: Drawn): Marks => {
    spend(4);
    const items = node.each === undefined ? NONE : valueOf(node.each, outer);
    const env: Env = node.each === undefined ? { ...outer, at } : { ...outer, at, vars: { ...outer.vars, [node.as ?? 'item']: items }, items: { ...outer.items, [node.as ?? 'item']: itemShape(node.each, outer) } };
    const otherwise = walk(node.otherwise ?? [], outer, `${at}.otherwise`, scope);
    if (node.outlet !== undefined) return union(ownValue(scope.slots, node.outlet)?.(scope.boxes) ?? NONE, items, otherwise);

    const given = node.handle === undefined ? undefined : ownValue(scope.reach, node.handle);
    const reached: Record<string, Reached> = Object.fromEntries(
      Object.entries(node.reach ?? {}).map(([handle, settings]) => {
        const byName = Object.fromEntries(Object.entries(settings).map(([name, value]) => [name, valueOf(value, env)]));
        return [handle, { byName, marks: union(...Object.values(byName)), settings: Object.fromEntries(Object.entries(settings).map(([name, value]) => [name, possible(value, env)])) }];
      }),
    );
    const settings = settingsOf(node, env, given?.settings);
    const card = node.use === undefined ? undefined : ownValue(definition.entries, node.use);
    const reads = [node.props, node.text, node.key, (node.behaviours ?? []).map(behaviour => behaviour.with)];
    const isComposition = card !== undefined && !isPage(card) && card.kind === 'composition';
    const password = !isComposition && secretField(node.use, settings) ? marked('secret', 'what is typed in a password field') : NONE;
    let holds = union(items, ...reads.map(value => valueOf(value, env)), given?.marks ?? NONE, ...Object.values(reached).map(one => one.marks), password);
    // A press collects the named fields of its nearest form or card, those of boxes inside it included, or of the whole page.
    const own = node.use === 'form' || node.use === 'card' ? [...scope.boxes, at] : scope.boxes;
    if (node.use === 'form' && Object.hasOwn(settings, 'name')) formNames.set(at, settings['name'] ?? ['*']);
    const boxes = joining(node, env, own);
    const boxed: Drawn = boxes === scope.boxes ? scope : { ...scope, boxes };
    // Slot content is walked where it is drawn, in the boxes it lands in, and once for each set of boxes. Walking it once
    // more up front would double the work at every composition nested in a slot.
    const drawings = Object.entries(node.slots ?? {}).map(([name, children]) => {
      const done = new Map<string, Marks>();
      const draw = (boxes: readonly string[]): Marks => {
        const key = boxes.join(' ');
        const marks = done.get(key) ?? walk(children, env, `${at}.${name}`, { ...scope, boxes });
        done.set(key, marks);
        return marks;
      };
      return { name, draw, done };
    });
    const slots = Object.fromEntries(drawings.map(({ name, draw }) => [name, draw]));

    const composition = card !== undefined && !isPage(card) && card.kind === 'composition' && !scope.open.includes(card.name) ? card : undefined;
    // What a use puts in a slot is read from where the use stands, so a use with slots is a copy of its own.
    const alike =
      composition === undefined || node.slots !== undefined
        ? undefined
        : JSON.stringify([composition.name, env.private === true, boxed.boxes, boxed.ties.id, scope.open, markNames(valueOf(node.text, env)), Object.entries(node.props ?? {}).map(([name, value]) => [name, markNames(valueOf(value, env))]), markNames(given?.marks ?? NONE), Object.entries(given?.byName ?? {}).map(([name, marks]) => [name, markNames(marks)]), Object.entries(reached).map(([handle, one]) => [handle, Object.entries(one.byName).map(([name, marks]) => [name, markNames(marks)]), one.settings]), settings]);
    let same = alike === undefined ? undefined : drawnAlike.get(alike);
    if (alike !== undefined && same === undefined) drawnAlike.set(alike, (same = { child: `${at}:${composition?.name}` }));
    const child = composition === undefined ? undefined : (same?.child ?? `${at}:${composition.name}`);
    let inside = same?.holds ?? NONE;
    if (composition !== undefined && child !== undefined && same?.holds === undefined) {
      inside = open(composition, node, env, child, slots, reached, settings, given, boxed);
      if (same !== undefined) same.holds = inside;
    }
    // What no outlet drew, such as an atom's own slots, is walked here.
    const drawnSlots = drawings.map(({ draw, done }) => (done.size > 0 ? union(...done.values()) : draw(boxed.boxes)));
    holds = union(holds, ...drawnSlots, inside);

    // A link to a secret, or to words typed privately, is an address too, however they got there: written on the node, or
    // set on it by a use of the composition around it.
    const written = Object.entries(node.props ?? {}).map(([name, value]) => [name, () => valueOf(value, env)] as const);
    const set = Object.entries(given?.byName ?? {}).map(([name, marks]) => [name, () => marks] as const);
    for (const [name, marks] of [...written, ...set]) {
      if (!isAddressProp(card, name)) continue;
      const found = marks();
      const from = found.get('private') ?? found.get('secret');
      if (from !== undefined && !addressLinks.has(at)) addressLinks.set(at, from.why);
    }

    // A part it points at by handle, or that points at it, is part of what the control holds: a field and its list of choices.
    const linked = handlesRead(reads);
    if (node.handle !== undefined) scope.links.write('link', node.handle, holds);
    for (const handle of linked) scope.links.write('link', handle, holds);
    holds = union(holds, ...[...linked, ...(node.handle === undefined ? [] : [node.handle])].map(handle => scope.links.read('link', handle)));
    if (!isComposition) holds = tie(settings, holds, scope.ties);
    const typing = !isComposition && card !== undefined && !isPage(card) && types(card);
    const typedHere: Marks = typing || (composition !== undefined && typesInto(composition)) ? new Map([...marked('typed', 'what a person typed'), ...(env.private === true ? marked('private', 'what is typed on a page that needs a signed-in visitor') : NONE)]) : NONE;
    // An action is given every named field around the press, whatever its args say (`collectFields`).
    if (Object.hasOwn(settings, 'name')) {
      const sent = new Map([...union(holds, typedHere)].filter(([mark]) => mark === 'visitor' || mark === 'secret' || mark === 'typed' || mark === 'private'));
      for (const name of settings['name'] ?? ['']) for (const box of boxed.boxes) scope.ties.write(`fields ${box}`, name, sent);
    }

    // A name a composition raises carries what the raise hands over and nothing else: the page hears no other (`raisedIn`).
    const raises = composition === undefined ? undefined : raisedIn(composition.composition);
    for (const [name, steps] of Object.entries(node.on ?? {})) {
      const native = raises?.has(name) === true ? NONE : chosen(union(holds, ...Object.values(env.vars), typedHere));
      // A form sends what its fields hold as `values`, so that carries what every one of them does.
      const sends = node.use === 'form' && name === 'submit';
      const event = (path: string): Marks =>
        union(
          native,
          sends && (path === '' || path === 'values' || path.startsWith('values.')) ? union(...scope.ties.entries(`fields ${at}`).map(([, marks]) => marks)) : NONE,
          child === undefined ? NONE : places.read(`raised ${child} ${name}`, path),
          readsAsSecret(path) ? marked('secret', `"@event.${path}", which reads as a secret`) : NONE,
        );
      const heard: Env = { ...env, event };
      for (const step of stepsOf(steps)) {
        if (isActionRef(step)) {
          for (const [arg, value] of Object.entries(step.args ?? {})) places.write(`args ${step.action}`, arg, valueOf(value, heard));
          for (const [field, marks] of fieldsOf(boxed.boxes.at(-1) ?? '', scope.ties)) {
            places.write(`args ${step.action}`, field, marks);
            places.write(`asked ${step.action}`, '', marks);
          }
        }
        else if ('set' in step) for (const [local, value] of Object.entries(step.set)) places.write(`local ${env.instance}`, local.replace(/^local\./, ''), valueOf(value, heard));
        else if ('raise' in step) for (const [arg, value] of Object.entries(step.args ?? {})) places.write(`raised ${env.instance} ${step.raise}`, arg, valueOf(value, heard));
      }
    }
    return union(holds, otherwise);
  };

  /** Walks a composition as one use of it draws it, with what the use hands over. */
  const open = (card: BlockCard, node: CompositionNode, env: Env, child: string, slots: Drawn['slots'], reach: Readonly<Record<string, Reached>>, settings: Settings, given: Reached | undefined, scope: Drawn): Marks => {
    for (const [name, value] of Object.entries(node.props ?? {})) places.write(`props ${child}`, name, valueOf(value, env));
    places.write(`props ${child}`, '', given?.marks ?? NONE);
    // A setting the use leaves out is the card's default.
    const defaults = Object.fromEntries(
      Object.entries(isObject(card.props) && isObject(card.props['properties']) ? card.props['properties'] : {}).flatMap(([name, shape]) => (isObject(shape) && typeof shape['default'] === 'string' ? [[name, [shape['default']]]] : [])),
    );
    const inner: Env = { vars: {}, instance: child, card, private: env.private ?? false, text: valueOf(node.text, env), settings: { ...defaults, ...settings } };
    for (const [name, local] of Object.entries(card.local ?? {})) places.write(`local ${child}`, name, valueOf(local.start, inner));
    const drawn: Drawn = { slots, reach, boxes: scope.boxes, ties: scope.ties, links: scope.linksFor(child), linksFor: scope.linksFor, open: [...scope.open, card.name] };
    return walk(card.composition ?? [], inner, child, drawn);
  };

  /**
   * Does a composition hold a control a person types in, itself or in one it uses? An event it passes on unraised may carry
   * what was typed. Worked out once for each composition, by going over every composition it reaches, each once.
   */
  const typesInto = once((card: BlockCard): boolean => {
    const reached = new Set([card]);
    let typed = false;
    const within = (node: CompositionNode): void => {
      spend(1);
      const used = node.use === undefined ? undefined : ownValue(definition.entries, node.use);
      if (used !== undefined && !isPage(used)) {
        if (types(used)) typed = true;
        if (used.kind === 'composition') reached.add(used);
      }
      for (const one of [...Object.values(node.slots ?? {}).flat(), ...(node.otherwise ?? [])]) within(one);
    };
    // A set gains members while it is gone over, and each is gone over once, a composition that holds itself included.
    for (const one of reached) for (const node of one.composition ?? []) within(node);
    return typed;
  });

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

  const fileOf = (name: string): string => ownerOf(definition, 'actions', name)?.file ?? 'contract/actions.json';
  let linksChanged = true;
  let over = false;
  const follow = (): void => {
    while (places.changed || linksChanged) {
      drawnAlike.clear();
      places.changed = false;
      for (const found of links.values()) found.changed = false;
      for (const [name, action] of Object.entries(definition.contract.actions)) {
        spend(1);
        const asked = union(places.read(`args ${name}`, ''), places.read(`asked ${name}`, ''));
        const answer = answerOf(action.call, action.call === undefined ? 'what a call answered' : `what "${action.call}" answered`, asked);
        const env: Env = { vars: {}, action: { name, answer } };
        for (const [path, value] of writesOf(action)) places.write('state', path, valueOf(value, env), `${fileOf(name)}: ${name}.sets.${path}`);
        for (const run of action.runs ?? []) for (const [arg, value] of Object.entries(run.with ?? {})) places.write(`args ${run.action}`, arg, valueOf(value, env));
      }
      for (const card of Object.values(definition.entries)) {
        if (!isPage(card)) continue;
        const instance = card.name;
        walk(card.composition ?? [], { vars: {}, instance, data: card.data, private: card.needs === 'signed-in' }, instance, { slots: {}, reach: {}, boxes: [''], ties: linksFor(`${instance} names`), links: linksFor(instance), linksFor, open: [] });
      }
      linksChanged = [...links.values()].some(found => found.changed);
    }
  };
  try {
    follow();
  } catch (stopped) {
    if (stopped !== TOO_MUCH) throw stopped;
    over = true;
  }

  // A slice named inside another is declared on its own, and carries its own marks only.
  const names = Object.keys(slices);
  return Object.assign((path: string) => places.read('state', path, names.filter(name => name.startsWith(`${path}.`))), { links: addressLinks, over });
}

/** What a use set on a handled part of the composition it uses: what the values carry, and what each setting can be. */
interface Reached {
  readonly marks: Marks;
  /** The same, by the setting each was put in. */
  readonly byName: Readonly<Record<string, Marks>>;
  readonly settings: Settings;
}

/** The names of the marks on a value: what two uses must share to be drawn as one. */
const markNames = (marks: Marks): string => [...marks.keys()].sort().join(' ');

/** What the card being walked was drawn with. */
interface Drawn {
  /** Walks what a use put in a slot, in the boxes it is drawn in, and says what it holds. */
  readonly slots: Readonly<Record<string, (boxes: readonly string[]) => Marks>>;
  /** The forms and cards around this spot, the page first. */
  readonly boxes: readonly string[];
  readonly reach: Readonly<Record<string, Reached>>;
  /** What the parts tied by a plain name hold, on this page. */
  readonly ties: Places;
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

/** The words of a setting as a browser reads them: any case, and several apart by spaces, as in `section-a one-time-code`. */
const tokensOf = (word: string): string[] => word.toLowerCase().trim().split(/\s+/);

/** The state paths of the fields kept in the address, of every slice. */
export function addressedPaths(definition: Definition): { readonly slice: string; readonly field: string }[] {
  return Object.entries(definition.contract.state).flatMap(([slice, card]) => addressFields(card.address).map(field => ({ slice, field: field.field })));
}
