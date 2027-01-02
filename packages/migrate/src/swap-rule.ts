/**
 * The `swap` rule of a match in a `recipe.json`: what it may hold, and the reader that refuses anything that is not plain.
 * A recipes folder is someone else's data and a rule is written into a site's source, so nothing odd may pass here. A refusal says why.
 */
import { plain as shown } from './safe.ts';

/** What a recipe says about rewriting one library component as an atom. Data in `recipe.json`; a new recipe adds a rule with no change in code. */
export interface SwapRule {
  /** The element written, such as `ir-button`. Empty for a rule that only leaves the use alone. */
  readonly tag: string;
  /** A component the recipe says no atom stands in for. The use is left alone and this is the reason given. */
  readonly leave?: string;
  /** Children stay as they are and only the element's name changes, as a layout's do. */
  readonly keep?: boolean;
  /** The rule to use depends on the value of one prop, such as `direction`. */
  readonly choose?: { readonly prop: string; readonly values: Readonly<Record<string, SwapRule>>; readonly whenAbsent?: string };
  /** The attribute a plain text child, or one `{expression}` child, becomes, such as `label`. Without it, a component with children is left alone. */
  readonly text?: string;
  /** The props that map, by the library's prop name. A prop not listed here means the use is left alone. */
  readonly attributes: Readonly<Record<string, SwapAttribute>>;
  /** Attributes written on every use, such as the `weight` of a card's title. */
  readonly set?: Readonly<Record<string, string>>;
  /**
   * For a component made of several parts: the rule for each part, by the library's name for it. A part may stand at any depth.
   * Any other part of the same component found inside means the whole use is left alone. The whole tree maps, or none of it does.
   */
  readonly parts?: Readonly<Record<string, SwapRule>>;
  /** The element's children must be exactly these parts, in this order, with nothing else between them. */
  readonly only?: readonly string[];
  /** For a part listed in `only`: what it says goes onto the element around it, and the part itself goes. Its words become the attribute named; `true` moves only its props. */
  readonly lift?: string | true;
  /** For a part listed in `only`: it may be left out. */
  readonly optional?: boolean;
  /** Attributes without which the atom draws nothing, such as `label`. A use that would not write one is left alone. */
  readonly requires?: readonly string[];
  /** Attributes the atom's types ask for that draw the same when empty, such as `name`. Written as `""` when nothing else writes them. */
  readonly fill?: readonly string[];
  /** A sibling that names this element by its `id`, such as shadcn's `Label`: its words become the attribute, and it goes. */
  readonly labelledBy?: { readonly component: string; readonly to: string };
  /** The components it must stand in, at any depth, since it reads one around it, such as a radio its group. Without one in its file it stays. */
  readonly group?: readonly string[];
  /** A prop the use must write with exactly this value, such as `decorative={false}`, and why it stays without it. */
  readonly needs?: { readonly prop: string; readonly value: string; readonly why: string };
  /** The library's component takes the colour around it and the atom does not, so it moves only with its own colour or among plain elements. */
  readonly inherits?: boolean;
  /** The atom is not a list item, so it moves only where its own file shows it stands in no list. */
  readonly outsideLists?: boolean;
  /** A part that moves only when the site's own file is read and draws it as no heading. */
  readonly notHeading?: boolean;
  /** A wrapper with no props, such as `Typography`, that may stand around the words and is taken off. */
  readonly unwrap?: readonly string[];
}

export interface SwapAttribute {
  /** The attribute written. */
  readonly to: string;
  /** For a prop given a string: each library value and the value written. A value not listed leaves the use alone. */
  readonly values?: Readonly<Record<string, string>>;
  /** For a prop that is on or off (`disabled`). It is written as the word `"true"` or `"false"`. */
  readonly flag?: boolean;
  /** The written value names a variant of this recipe's card. The variant's settings are written as attributes, since a bare element does not read a variant by name. */
  readonly variant?: boolean;
  /** For a variant: the settings each variant sets, read from the recipe's own card. */
  readonly looks?: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /** A number of the site's own theme spacing, written as the brand's space step of that size. Only `spacing` is known. */
  readonly scale?: 'spacing';
  /** The value written when the prop is absent, where the library's default look is not the atom's. */
  readonly whenAbsent?: string;
  /** `whenAbsent` speaks for the library's own component. A site whose copy gives the prop a default of its own is left alone. */
  readonly ownDefault?: boolean;
  /** The prop goes and nothing is written: any value of it, or only the values listed, as written in the source. */
  readonly drop?: 'any' | readonly string[];
  /** A string, copied: a literal, or an expression that can only be a string. */
  readonly copy?: boolean;
  /** A number: written as one, or held in state that starts as one. */
  readonly number?: boolean;
  /** Attributes written together with this one, such as `labelunseen` beside a label taken from `aria-label`. */
  readonly also?: Readonly<Record<string, string>>;
  /** Source values that are accepted and write nothing, such as `variant="default"`. */
  readonly nothing?: readonly string[];
  /** A value the site holds in `useState`, given together with the handler named here, which must set that same state. */
  readonly state?: string;
  /** An event handler: `input` is `e => set(e.target.value)`, `value` is a function handed the new value, `second` is `(e, v) => set(v)`,
   * `press` is an arrow that takes nothing. All but `input` are heard only by React 19. */
  readonly handler?: 'input' | 'value' | 'second' | 'press';
  /** The prop's words become an element inside, such as a header's `title`. */
  readonly child?: { readonly tag: string; readonly set: Readonly<Record<string, string>> };
}

const NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/;
const ATTR = /^[a-z][\w-]*$/;
const VALUE = /^(?!__proto__$)[\w-]+$/;
/** A step, then a step at each screen size where it changes, such as `1 md:2` (0040). */
const SCREENS = /^[\w-]+(?: [a-z0-9]+:[\w-]+)+$/;
const PROP = /^[A-Za-z][\w-]*$/;
/** A value as the source writes it, which may hold dots, such as `text.secondary`. */
const SOURCE = /^(?!__proto__$)[\w.-]+$/;
/** A part by the library's name for it, which may be a member, such as `Tabs.List`. */
const PART = /^[A-Z][A-Za-z0-9_]*(?:\.[A-Z][A-Za-z0-9_]*)*$/;
const HANDLERS: readonly string[] = ['input', 'value', 'second', 'press'];
/** Attributes that would put the site's words in the page as code or markup, or that no block takes. */
const NEVER = /^(?:innerhtml|outerhtml|srcdoc|dangerouslysetinnerhtml|style|class|classname|ref|is|children)$/i;
/** How deep a rule may go. A component made of parts is a few levels, and a deeper one is no rule. */
const MOST_DEEP = 12;

class NotPlain extends Error {}
/** A word of the recipe's as it is said in a reason: quoted, and cut short. */
const said = (value: unknown): string => {
  const text = typeof value === 'string' ? value : value === undefined ? '' : (JSON.stringify(value) ?? typeof value);
  return `"${text.length > 60 ? `${text.slice(0, 60)}...` : text}"`;
};
const refuse = (at: string, why: string): never => {
  throw new NotPlain(`${at} ${why}`);
};
type Fields = Readonly<Record<string, unknown>>;
export const isRecord = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);
const fields = (value: unknown, at: string): Fields => (isRecord(value) ? value : refuse(at, 'is not an object'));
const plain = (value: unknown, like: RegExp, at: string, what: string): string => (typeof value === 'string' && like.test(value) ? value : refuse(at, `is ${said(value)}, which is not ${what}`));
const list = (value: unknown, like: RegExp, at: string, what: string): string[] => (Array.isArray(value) ? value.map(one => plain(one, like, at, what)) : refuse(at, 'is not a list'));
const words = (value: unknown, at: string): string[] => (Array.isArray(value) && value.every(one => typeof one === 'string') ? value : refuse(at, 'is not a list of texts'));
/** The element a rule writes: a block, or a plain `div` for a part that only holds others. */
const tagOf = (value: unknown, at: string): string => (value === 'div' ? value : plain(value, NAME, at, 'the plain name of an element, such as "ir-button"'));
/** An attribute a rule writes. An event is written only with a handler. */
function attrOf(value: unknown, at: string, event = false): string {
  const name = plain(value, ATTR, at, 'a plain attribute name');
  if (NEVER.test(name)) refuse(at, `is ${said(name)}, which a swap never writes`);
  if (!event && /^on[a-z]/i.test(name)) refuse(at, `is ${said(name)}, an event, which is written only with "handler"`);
  return name;
}

/** A setting's value as an attribute holds it. A card writes a step as text or as a number, a yes or no plainly, or a step for each screen. */
function settingOf(value: unknown, at: string): string {
  if (typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) return String(value);
  if (typeof value === 'string' && SCREENS.test(value)) return value;
  return plain(value, VALUE, at, 'a plain value');
}

/** Fixed attributes. */
function fixedOf(raw: unknown, at: string): Record<string, string> {
  if (raw === undefined) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(fields(raw, at))) out[attrOf(k, `${at} key`)] = settingOf(v, `${at}.${k}`);
  return out;
}

/** The plain settings of each named variant in a card's `variants`. */
function looksOf(variants: unknown, names: readonly string[], at: string): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const name of names) {
    const one = isRecord(variants) && Object.hasOwn(variants, name) ? variants[name] : undefined;
    if (!isRecord(one) || !isRecord(one['settings'])) return refuse(at, `names the variant ${said(name)}, and the recipe's card has no settings for it`);
    const settings: Record<string, string> = {};
    for (const [k, v] of Object.entries(one['settings'])) settings[attrOf(k, `the variant ${said(name)} has a setting that`)] = settingOf(v, `the variant ${said(name)} has the setting ${said(k)}, which`);
    out[name] = settings;
  }
  return out;
}

/** A reason as a recipe may give it: short plain words, with nothing that could be read as code or that steers a terminal. */
const isPlainWords = (text: unknown): text is string => typeof text === 'string' && text.length <= 300 && /^[^<>`]+$/.test(text) && !text.includes('${') && shown(text) === text;
const plainWords = (text: unknown, at: string): string => (isPlainWords(text) ? text : refuse(at, 'is not at most 300 plain characters with no angle bracket, backtick or line break'));

/** One entry of `attributes`. */
function attributeOf(prop: string, raw: unknown, variants: unknown, at: string): SwapAttribute {
  plain(prop, PROP, `${at} key`, 'the plain name of one prop');
  const a = fields(raw, at);
  // Dropped values are only compared with the source, never written, so any words will do.
  if (a['drop'] !== undefined) return { to: '', drop: a['drop'] === 'any' ? 'any' : words(a['drop'], `${at}.drop`) };
  const also = fixedOf(a['also'], `${at}.also`);
  const handler = a['handler'] === undefined ? undefined : HANDLERS.includes(a['handler'] as string) ? (a['handler'] as NonNullable<SwapAttribute['handler']>) : refuse(`${at}.handler`, `is ${said(a['handler'])}, which is not one of ${HANDLERS.join(', ')}`);
  const to = attrOf(a['to'], `${at}.to`, handler !== undefined);
  if (a['scale'] !== undefined && a['scale'] !== 'spacing') refuse(`${at}.scale`, 'is not "spacing"');
  const values: Record<string, string> = {};
  if (a['values'] !== undefined) for (const [from, value] of Object.entries(fields(a['values'], `${at}.values`))) values[plain(from, SOURCE, `${at}.values key`, 'a plain value')] = settingOf(value, `${at}.values.${from}`);
  const whenAbsent = a['whenAbsent'] === undefined ? undefined : settingOf(a['whenAbsent'], `${at}.whenAbsent`);
  const child = a['child'] === undefined ? undefined : fields(a['child'], `${at}.child`);
  return {
    to,
    ...(a['ownDefault'] === true ? { ownDefault: true } : {}),
    ...(child === undefined ? {} : { child: { tag: plain(child['tag'], NAME, `${at}.child.tag`, 'the plain name of a block'), set: fixedOf(child['set'], `${at}.child.set`) } }),
    ...(a['copy'] === true ? { copy: true } : {}),
    ...(a['number'] === true ? { number: true } : {}),
    ...(Object.keys(also).length === 0 ? {} : { also }),
    ...(a['nothing'] === undefined ? {} : { nothing: words(a['nothing'], `${at}.nothing`) }),
    ...(a['state'] === undefined ? {} : { state: plain(a['state'], PROP, `${at}.state`, 'the plain name of one prop') }),
    ...(handler === undefined ? {} : { handler }),
    ...(a['variant'] === true ? { variant: true, looks: looksOf(variants, [...Object.values(values), ...(whenAbsent === undefined ? [] : [whenAbsent])], at) } : {}),
    ...(a['scale'] === 'spacing' ? { scale: 'spacing' as const } : {}),
    ...(a['values'] === undefined ? {} : { values }),
    ...(a['flag'] === true ? { flag: true } : {}),
    ...(whenAbsent === undefined ? {} : { whenAbsent }),
  };
}

function ruleOf(raw: unknown, variants: unknown, at: string, deep: number): SwapRule {
  const r = fields(raw, at);
  if (deep > MOST_DEEP) return refuse(at, `goes more than ${MOST_DEEP} levels deep`);
  if (r['leave'] !== undefined) return { tag: '', attributes: {}, leave: plainWords(r['leave'], `${at}.leave`) };
  let choose: SwapRule['choose'];
  if (r['choose'] !== undefined) {
    const c = fields(r['choose'], `${at}.choose`);
    const prop = plain(c['prop'], PROP, `${at}.choose.prop`, 'the plain name of one prop');
    const values: Record<string, SwapRule> = {};
    for (const [value, body] of Object.entries(fields(c['values'], `${at}.choose.values`))) {
      const one = ruleOf(body, variants, `${at}.choose.values.${plain(value, VALUE, `${at}.choose.values key`, 'a plain value')}`, deep + 1);
      if (one.choose !== undefined) refuse(`${at}.choose.values.${value}`, 'has a "choose" of its own');
      values[value] = one;
    }
    const whenAbsent = c['whenAbsent'] === undefined ? undefined : plain(c['whenAbsent'], VALUE, `${at}.choose.whenAbsent`, 'a plain value');
    if (whenAbsent !== undefined && !Object.hasOwn(values, whenAbsent)) refuse(`${at}.choose.whenAbsent`, `is ${said(whenAbsent)}, which is not one of its values`);
    choose = { prop, values, ...(whenAbsent === undefined ? {} : { whenAbsent }) };
  }
  const tag = tagOf(r['tag'], `${at}.tag`);
  const text = r['text'] === undefined ? undefined : attrOf(r['text'], `${at}.text`);
  const attributes: Record<string, SwapAttribute> = {};
  for (const [prop, a] of Object.entries(fields(r['attributes'], `${at}.attributes`))) attributes[prop] = attributeOf(prop, a, variants, `${at}.attributes.${prop}`);
  const set = fixedOf(r['set'], `${at}.set`);
  let parts: Record<string, SwapRule> | undefined;
  if (r['parts'] !== undefined) {
    parts = {};
    for (const [name, body] of Object.entries(fields(r['parts'], `${at}.parts`))) {
      const one = ruleOf(body, variants, `${at}.parts.${plain(name, PART, `${at}.parts key`, 'the plain name of a part')}`, deep + 1);
      if (one.leave !== undefined) refuse(`${at}.parts.${name}`, 'has a "leave", which only a whole component may have');
      parts[name] = one;
    }
  }
  const only = r['only'] === undefined ? undefined : list(r['only'], PART, `${at}.only`, 'the plain name of a part');
  const stray = only?.find(name => parts === undefined || !Object.hasOwn(parts, name));
  if (stray !== undefined) refuse(`${at}.only`, `names ${said(stray)}, which "parts" has no rule for`);
  const unwrap = r['unwrap'] === undefined ? undefined : list(r['unwrap'], PART, `${at}.unwrap`, 'the plain name of a component');
  const lift = r['lift'];
  if (lift !== undefined && lift !== true && (typeof lift !== 'string' || lift !== text)) refuse(`${at}.lift`, 'is neither true nor the same attribute as "text"');
  const requires = r['requires'] === undefined ? undefined : list(r['requires'], ATTR, `${at}.requires`, 'a plain attribute name');
  const fill = r['fill'] === undefined ? undefined : list(r['fill'], ATTR, `${at}.fill`, 'a plain attribute name').map(name => attrOf(name, `${at}.fill`));
  const by = r['labelledBy'] === undefined ? undefined : fields(r['labelledBy'], `${at}.labelledBy`);
  const group = r['group'] === undefined ? undefined : list(r['group'], PART, `${at}.group`, 'the plain name of a component');
  const needs = r['needs'] === undefined ? undefined : fields(r['needs'], `${at}.needs`);
  return {
    tag,
    ...(needs === undefined ? {} : { needs: { prop: plain(needs['prop'], PROP, `${at}.needs.prop`, 'the plain name of one prop'), value: typeof needs['value'] === 'string' ? needs['value'] : refuse(`${at}.needs.value`, 'is not a text'), why: plainWords(needs['why'], `${at}.needs.why`) } }),
    ...(r['inherits'] === true ? { inherits: true } : {}),
    ...(r['outsideLists'] === true ? { outsideLists: true } : {}),
    ...(r['notHeading'] === true ? { notHeading: true } : {}),
    ...(Object.keys(set).length === 0 ? {} : { set }),
    ...(parts === undefined ? {} : { parts }),
    ...(only === undefined ? {} : { only }),
    ...(lift === undefined ? {} : { lift: lift as string | true }),
    ...(r['optional'] === true ? { optional: true } : {}),
    ...(requires === undefined ? {} : { requires }),
    ...(fill === undefined ? {} : { fill }),
    ...(by === undefined ? {} : { labelledBy: { component: plain(by['component'], PART, `${at}.labelledBy.component`, 'the plain name of a component'), to: attrOf(by['to'], `${at}.labelledBy.to`) } }),
    ...(unwrap === undefined ? {} : { unwrap }),
    ...(group === undefined ? {} : { group }),
    ...(text === undefined ? {} : { text }),
    ...(r['keep'] === true ? { keep: true } : {}),
    ...(choose === undefined ? {} : { choose }),
    attributes,
  };
}

/** A swap rule read from a recipe, or the plain reason it is refused, which names the key. */
export function swapRuleOrWhy(raw: unknown, variants?: unknown): { readonly rule: SwapRule } | { readonly why: string } {
  try {
    return { rule: ruleOf(raw, variants, 'swap', 0) };
  } catch (error) {
    if (error instanceof NotPlain) return { why: error.message };
    throw error;
  }
}

/** A swap rule read from a recipe, or undefined when any part of it is not a plain name. Nothing odd is ever written into code. */
export function readSwapRule(raw: unknown, variants?: unknown): SwapRule | undefined {
  const read = swapRuleOrWhy(raw, variants);
  return 'rule' in read ? read.rule : undefined;
}

/** Every part a rule names, at any depth, also inside a choice. */
export function partsOf(rule: SwapRule | undefined, out: Set<string> = new Set()): Set<string> {
  if (rule === undefined) return out;
  for (const [name, part] of Object.entries(rule.parts ?? {})) {
    out.add(name);
    partsOf(part, out);
  }
  for (const body of Object.values(rule.choose?.values ?? {})) partsOf(body, out);
  return out;
}
