/**
 * Whether HTML saved with a post is what the drawer could have written for the post's own values (0170). A second line, and not the first:
 * a site shows saved HTML only from someone who may put any HTML on it already. This stops what is broken, old or changed on the way.
 *
 * It knows one way of writing HTML, the way the drawer writes it, and refuses all else. Nothing is skipped and nothing is mended: the site
 * shows an empty element instead, and the reader's browser draws the block from its values. This is the pattern for a site's own code, held
 * to the same cases (`saved-html.tests.json`).
 */
import { tooMuch } from './render/block-size.ts';
import type { GivenBlock } from './render/block-page.ts';

type Holds = string | readonly string[];

export interface SavedPart {
  readonly attributes: Readonly<Record<string, Holds>>;
  readonly classes: readonly string[];
  readonly steps?: readonly string[];
  readonly screens?: Readonly<Record<string, string>>;
  readonly placements?: readonly string[];
  readonly needs?: Readonly<Record<string, readonly (readonly string[])[]>>;
  readonly from?: Readonly<Record<string, readonly string[]>>;
  readonly styles?: Readonly<Record<string, string>>;
}

/** `wordpress/saved-html.json`, as `generate` writes it. */
export interface SavedHtmlRules {
  readonly atoms: Readonly<Record<string, Readonly<Record<string, SavedPart>>>>;
  readonly blocks: Readonly<Record<string, readonly string[]>>;
  readonly hiding: { readonly blocks: readonly string[]; readonly atoms: readonly string[] };
  readonly behaved: Readonly<Record<string, readonly string[]>>;
  readonly classPattern: string;
  readonly screenPattern: string;
  readonly screenSteps: Readonly<Record<string, readonly string[]>>;
  readonly placementPattern: string;
  readonly plainPattern: string;
  readonly layoutPattern: string;
  readonly addresses: { readonly schemes: readonly string[]; readonly hosts: readonly string[]; readonly files: readonly string[]; readonly own: readonly string[] };
}

export interface SavedHtml {
  readonly html: string;
  /** The values the site holds for the block, not the ones sent with the HTML. */
  readonly block: GivenBlock & { readonly id: string };
  readonly language: string;
  readonly rules: SavedHtmlRules;
  /** `wordpress/words/<language>.json`: the definition's own texts, and the words the platform writes beside numbers. */
  readonly words: { readonly texts: readonly string[]; readonly platform: readonly string[] };
}

/** The longest HTML of one block. A drawing service has the same limit. */
const MOST = 1024 * 1024;
const BLOCK_ID = /^[a-z][a-z0-9-]{0,63}$/;
/** The deepest an element may stand. A browser stops nesting at some depth of its own, 512 in Chromium, and puts the rest beside it. */
const MOST_DEEP = 200;
const EMPTY = new Set(['br', 'col', 'hr', 'img', 'input', 'source', 'track', 'wbr']);
/** What a browser reads by other rules than plain HTML, runs, or fetches. None is let through, whatever the list says. */
const NEVER = new Set(['script', 'style', 'title', 'noscript', 'noembed', 'noframes', 'xmp', 'iframe', 'plaintext', 'listing', 'template', 'math', 'object', 'embed', 'applet', 'frame', 'frameset', 'base', 'link', 'meta', 'html', 'head', 'body', 'image', 'marquee', 'slot', 'portal', 'dl', 'dd', 'dt', 'ruby', 'rb', 'rt', 'rtc', 'rp', 'nobr', 'dir', 'menu', 'keygen', 'isindex', 'param', 'bgsound', 'center', 'font']);
/** The only elements in a drawing. A browser takes any other out of it, or reads it by other rules. They stand nowhere else. */
const SHAPES = new Set(['path', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'rect', 'g']);
/** What holds shapes. Any other shape holds nothing: a browser would take an element out of it. */
const DRAWS = ['svg', 'g'];
const isShape = (tag: string): boolean => SHAPES.has(tag) && !DRAWS.includes(tag);
/** Where a browser moves or drops what does not belong: only these may stand in it, and they stand nowhere else. */
const HOLDS: Readonly<Record<string, readonly string[]>> = {
  table: ['caption', 'colgroup', 'thead', 'tbody', 'tfoot'], colgroup: ['col'], thead: ['tr'], tbody: ['tr'], tfoot: ['tr'], tr: ['th', 'td'],
  select: ['option', 'optgroup'], optgroup: ['option'], datalist: ['option'], option: [],
};
const HELD = new Set(Object.values(HOLDS).flat());
/** An item starts by ending the item that is open, unless a list stands between them. So it stands in a list and nowhere else. */
const LISTS = ['ul', 'ol'];
/** A browser ends the one that is open where another starts, so the tree would not be the one read here. */
const NOT_IN_ITSELF = ['a', 'button', 'form', 'label', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
/** What tells a screen reader or the keyboard what an element is. On what an atom holds, only the atom or a behaviour writes one. */
const TELLS = /^(?:aria-.+|role|tabindex)$/;
/** What ends an open paragraph. */
const ENDS_P = new Set('address article aside blockquote center dd details dialog dir div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hgroup hr li main menu nav ol p pre search section summary table ul'.split(' '));
/**
 * The next piece, and there is no other kind: a stylesheet or a text area whole, since a browser reads no tag in either, a closing tag, an
 * opening tag, or text. A value is always in double quotes. What is none of these, such as `<!`, ends the reading.
 */
const PIECE = /<style>([^<]*)<\/style>|<textarea((?: [A-Za-z][A-Za-z0-9:-]*="[^"]*")*)>([^<>]*)<\/textarea>|<\/([a-z][a-z0-9-]*)>|<([a-z][a-z0-9-]*)((?: [A-Za-z][A-Za-z0-9:-]*="[^"]*")*)>|([^<>]+)/y;
const ATTRIBUTE = / ([A-Za-z][A-Za-z0-9:-]*)="([^"]*)"/g;
const ENTITIES: Readonly<Record<string, string>> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&nbsp;': '\u00a0' };
/** A class that takes an element out of its place in the page, or puts it over others. */
export const PLACEMENT = /^ir:(?:.*:)?-?(?:fixed|absolute|sticky|inset-.*|(?:top|bottom|left|right|start|end|z)-.*|[wh]-screen|ir-cover|ir-layer-.*|ir-(?:notices|kept|stays|off-foot|skip-shown|event-shown|grid-head|head-(?:mark|unseen)|row-tabs-.*|disclosure-section|fade-(?:.*-)?(?:start|end)))!?$/;
/** Those of an element, in one order: they are allowed as a set, since two that are harmless apart may cover the page together. */
export const placementOf = (classes: string): string => [...new Set(classes.split(/\s+/).filter(one => PLACEMENT.test(one)))].sort().join(' ');

class Refused extends Error {}
const refuse = (why: string): never => {
  throw new Refused(why);
};
const decoded = (text: string): string => text.replace(/&[^;&]{0,8};?/g, found => (Object.hasOwn(ENTITIES, found) ? (ENTITIES[found] as string) : refuse('has a character reference the drawer does not write')));
const own = <T>(record: Readonly<Record<string, T>> | undefined, name: string): T | undefined => (record !== undefined && Object.hasOwn(record, name) ? record[name] : undefined);

function* textsIn(value: unknown): Generator<string> {
  if (typeof value === 'string' || typeof value === 'number') yield String(value).trim();
  else if (typeof value === 'object' && value !== null) for (const inner of Object.values(value)) yield* textsIn(inner);
}
/** The block and every block in its slots. */
function* blocksIn(block: GivenBlock): Generator<GivenBlock> {
  yield block;
  for (const list of Object.values(block.slots ?? {})) for (const one of list) if (!('place' in one)) yield* blocksIn(one);
}

/** Why the HTML may not be shown, or nothing. It says what kind of thing is wrong, and quotes none of it. */
export function savedHtmlProblem(saved: SavedHtml): string | undefined {
  try {
    check(saved);
    return undefined;
  } catch (problem) {
    if (problem instanceof Refused) return problem.message;
    throw problem;
  }
}

/**
 * Says whether a text is one the drawer could have written: a whole value, a whole text of the definition, one with values where its
 * `{name}` stands, or a number or a date. A part of a value is none, so words cannot be left out of it or split over elements.
 */
function reader(given: ReadonlySet<string>, words: SavedHtml['words']): (text: string) => boolean {
  const texts = new Set(words.texts);
  const platform = new Set(words.platform);
  // The words between the names. Of two names side by side the first is always empty, which is never known, so such a text is refused and the browser draws.
  const filled = words.texts.filter(text => /\{[^{}]+\}/.test(text)).map(text => text.split(/\{[^{}]+\}/));
  /** What stands where the names are. Each piece of the words is looked for once, from where the last one ended, so it never tries again. */
  const between = (text: string, around: readonly string[]): string[] | undefined => {
    const first = around[0] as string;
    const last = around.at(-1) as string;
    const end = text.length - last.length;
    if (!text.startsWith(first) || !text.endsWith(last) || end < first.length) return undefined;
    const found: string[] = [];
    let from = first.length;
    for (const one of around.slice(1, -1)) {
      const at = text.indexOf(one, from);
      if (at < 0 || at + one.length > end) return undefined;
      found.push(text.slice(from, at));
      from = at + one.length;
    }
    return [...found, text.slice(from, end)];
  };
  // Letters only as the platform writes them, and nothing that is not seen: no mark of direction, no joiner.
  const written = (text: string): boolean => /^[\p{L}\p{M}\p{N}\p{P}\p{S}\p{Zs}]*$/u.test(text) && (text.match(/[\p{L}\p{M}]+/gu) ?? []).every(run => platform.has(run));
  const whole = (text: string): boolean => given.has(text) || texts.has(text) || written(text);
  /** Whole values and numbers after one another, as a count and its unit are, with a space or a comma between. */
  const joined = (text: string): boolean => {
    const parts = text.split(/(,? )/);
    if (parts.length > 60) return false;
    for (let from = 0; from < parts.length; ) {
      let to = parts.length;
      while (to > from && !(given.has(parts.slice(from, to).join('')) || (to === from + 1 && written(parts[from] as string)))) to -= 1;
      if (to === from) return false;
      from = to + 1;
    }
    return true;
  };
  const said = new Map<string, boolean>();
  return text => {
    const plain = text.trim();
    let known = said.get(plain);
    if (known === undefined) said.set(plain, (known = whole(plain) || joined(plain) || filled.some(one => between(plain, one)?.every(part => whole(part.trim())) === true)));
    return known;
  };
}

function check({ html, block, language, rules, words }: SavedHtml): void {
  // The id goes into an expression below, so it is held first.
  if (!BLOCK_ID.test(block.id)) refuse('has an id no block may have');
  if (html.length > MOST) refuse('is too long');
  // Half a character, which no text has, is what bad UTF-8 is here.
  if (/[\ud800-\udfff]/u.test(html)) refuse('is not text');
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\ufffe\uffff]/.test(html)) refuse('has a control character');
  if (tooMuch([block.props, block.text, block.slots]) !== undefined) refuse('is of more values than are drawn');
  const given = new Set([...textsIn({ props: block.props, text: block.text, slots: block.slots })].filter(text => text !== ''));
  const isKnown = reader(given, words);
  const steps = new RegExp(rules.classPattern);
  const screens = new RegExp(rules.screenPattern);
  const plain = new RegExp(rules.plainPattern);
  const addresses = new Set([...rules.addresses.own, ...given]);
  const blocks = [...blocksIn(block)];
  const places = new Set(blocks.flatMap(one => Object.values(one.slots ?? {}).flatMap(list => list.flatMap(inner => ('place' in inner ? [inner.place] : [])))));
  /** Only what these compositions are made of: no field for a password in a card with a price. */
  const atoms = new Set(blocks.flatMap(one => own(rules.blocks, one.block) ?? refuse('is a composition that cannot be checked')));

  const readable = (text: string): void => {
    if (!isKnown(text)) refuse('has a text that is not in the values or the definition');
  };
  const address = (tag: string, text: string): void => {
    if (!addresses.has(text)) refuse('has an address that is not in the values or the definition');
    if (/^\/(?![/\\])[^\s\\]*$/.test(text)) return;
    const [, scheme = '', host = ''] = /^([a-z]+):(?:\/\/([^/?#\\@\s:]+)(?=[/?#]|$))?/i.exec(text) ?? [];
    if (rules.addresses.files.includes(tag)) {
      if (scheme.toLowerCase() !== 'https' || !rules.addresses.hosts.includes(host.toLowerCase())) refuse('shows a file from a host that is not listed');
    } else if (!text.startsWith('#') && !rules.addresses.schemes.includes(scheme.toLowerCase())) refuse('has an address of a kind no link goes to');
    else if (/^https?$/i.test(scheme) && host === '' && !/^https?:\/\/[^/?#\\@\s]+(?:[/?#]|$)/i.test(text)) refuse('has an address that hides where it goes');
  };
  const style = (part: SavedPart, text: string): void => {
    for (const one of text.split(/;\s*/).filter(each => each !== '')) {
      const at = one.indexOf(':');
      const looks = at < 1 ? undefined : own(part.styles, one.slice(0, at));
      if (looks === undefined || !new RegExp(looks).test(one.slice(at + 1).trim())) refuse('has a style the drawer does not write there');
      for (const quoted of one.match(/"[^"]*"/g) ?? []) readable(quoted.slice(1, -1));
    }
  };
  /** A step from a screen size up, such as `ir:lg:ir-gap-5`: a step there is, and one the atom's own setting says for that size, as `3 lg:5` does. */
  const onScreen = (part: SavedPart, settings: ReadonlyMap<string, string>, one: string): boolean => {
    const [, size = '', word = '', step = ''] = screens.exec(one) ?? [];
    const setting = own(part.screens, word);
    return setting !== undefined && own(rules.screenSteps, word)?.includes(step) === true && (settings.get(setting) ?? '').trim().split(/\s+/).slice(1).includes(`${size}:${step}`);
  };
  const classes = (part: SavedPart, settings: ReadonlyMap<string, string>, text: string): void => {
    if (!text.split(/\s+/).every(one => one === '' || part.classes.includes(one) || onScreen(part, settings, one) || (steps.test(one) && part.steps?.includes(/^ir-[a-z]+/.exec(one)?.[0] ?? '') === true))) refuse('has a class the drawer does not write there');
    const placed = placementOf(text);
    if (placed !== '' && part.placements?.includes(placed) !== true) refuse('is put in a place the drawer does not put it');
  };
  const texts = new Set(words.texts);
  /** A value, or a value with `-` and more after it. An id is short, so its beginnings are looked up and not the values gone through. */
  const isNamed = (one: string): boolean => one.length <= 200 && (given.has(one) || [...one.matchAll(/-/g)].some(({ index }) => given.has(one.slice(0, index))));
  const names = (text: string): void => {
    for (const one of text.split(' ')) if (one !== '' && !one.startsWith(`${block.id}_`) && !/^ir-[a-z0-9-]+$/.test(one) && !isNamed(one) && !texts.has(one)) refuse('names an element that is not its own');
  };
  const value = (tag: string, part: SavedPart, settings: ReadonlyMap<string, string>, holds: Holds, text: string): void => {
    if (typeof holds !== 'string') holds.includes(text) || refuse('has a value the drawer does not write');
    else if (holds === 'address') text === '' || address(tag, text);
    else if (holds === 'classes') classes(part, settings, text);
    else if (holds === 'style') style(part, text);
    else if (holds === 'id') names(text);
    // A field's name may be one the drawer made up for a part, such as `ir-part-1lxutx71eag`.
    else if (holds === 'words') /^ir-[a-z]+-[0-9a-z]{11}$/.test(text) || readable(text);
    else plain.test(text) || refuse('has a value the drawer does not write');
  };

  /** Whether anything in these compositions hides a part. */
  const hides = blocks.some(one => rules.hiding.blocks.includes(one.block));
  /** The runtime numbers what it makes, from 0. What has no number of its own would be left standing when the block wakes. */
  const made = new Set<number>();
  /** The elements that are open, each with the atom it stands in and what that atom's own tag says. */
  const open: { readonly tag: string; readonly atom: string; readonly settings: ReadonlyMap<string, string> }[] = [];
  const isOpen = (tag: string): boolean => open.some(one => one.tag === tag);
  const filled = new Set<string>();
  let started = false;
  let ended = false;
  let emptied = false;
  /** Holds what an element in an atom says it is to the reason there is for it: a setting of the atom's, whose words it says, or a behaviour. */
  const told = (part: SavedPart, settings: ReadonlyMap<string, string>, name: string, text: string): void => {
    const from = own(part.from, name);
    if (from !== undefined && text !== '' && !from.some(one => (settings.get(one) ?? '') !== '' && (text === settings.get(one) || text.startsWith(`${settings.get(one)}, `)))) refuse('says of an element what its atom does not say');
    if (!TELLS.test(name)) return;
    const needs = own(part.needs, name);
    if (needs?.some(set => set.every(one => (settings.get(one) ?? 'false') !== 'false')) === true || blocks.some(one => own(rules.behaved, name)?.includes(one.block) === true)) return;
    refuse('says what an element is, and nothing in it does');
  };
  /** Holds an element to the list, and gives the atom it stands in, with what that atom's own tag says. */
  const element = (tag: string, attributes: string): { readonly atom: string; readonly settings: ReadonlyMap<string, string> } => {
    const isRoot = !started;
    const inside = open.at(-1);
    if (NEVER.has(tag) || (isRoot && tag !== 'div')) refuse('has an element the drawer does not write');
    if (inside !== undefined) {
      const only = own(HOLDS, inside.tag);
      if ((only !== undefined && !only.includes(tag)) || (HELD.has(tag) && only === undefined)) refuse('has an element where a browser would move it');
      if (tag === 'li' && !LISTS.includes(inside.tag)) refuse('has an item that is in no list');
      if (open.length >= MOST_DEEP) refuse('is too deep');
      if (isShape(inside.tag) || SHAPES.has(tag) !== DRAWS.includes(inside.tag)) refuse('has an element a drawing does not hold, or a shape outside one');
      if (NOT_IN_ITSELF.some(one => one === tag || (/^h\d$/.test(one) && /^h\d$/.test(tag))) && open.some(one => one.tag === tag || (/^h\d$/.test(one.tag) && /^h\d$/.test(tag)))) refuse('has an element in one of its own kind');
      if (ENDS_P.has(tag) && isOpen('p')) refuse('has an element a paragraph cannot hold');
    }
    const said = new Map<string, string>();
    for (const [, name = '', raw = ''] of attributes.matchAll(ATTRIBUTE)) {
      if (said.has(name)) refuse('says an attribute twice');
      said.set(name, decoded(raw));
    }
    const atom = isRoot ? '' : said.has('data-ir-place') ? 'place' : said.get('data-ir-part') === '' ? 'part' : tag.startsWith('ir-') ? tag : (inside?.atom ?? '');
    if (atom.startsWith('ir-') && !atoms.has(atom)) refuse('has an atom its composition does not');
    const part = !isRoot && atom === '' ? undefined : own(own(rules.atoms, atom), tag);
    if (part === undefined) return refuse('has an element the drawer does not write there');
    if (atom === 'place' || said.get('data-ir-part') === '' || tag.startsWith('ir-')) {
      const number = said.get('data-ir-made') ?? '';
      if (!/^(?:0|[1-9][0-9]{0,5})$/.test(number) || made.has(Number(number))) refuse('has an element the drawer did not number');
      made.add(Number(number));
      if (!hides && !rules.hiding.atoms.includes(tag) && (said.has('hidden') || said.has('inert'))) refuse('has a part put away that nothing in it puts away');
    }
    const settings = atom === tag || atom === '' || atom === 'place' || atom === 'part' ? said : (inside?.settings ?? said);
    for (const [name, text] of said) {
      if (settings !== said) told(part, settings, name, text);
      const holds = own(part.attributes, name);
      if (holds === undefined) refuse('has an attribute the drawer does not write there');
      if (name === 'data-ir-place') {
        if (!places.has(text) || filled.has(text)) refuse('has a place the block does not have');
        filled.add(text);
        emptied = true;
        // The block's own element is held to exactly these, below.
      } else if (!isRoot || !['data-ir-block', 'data-ir-page', 'lang'].includes(name)) value(tag, part, settings, holds as Holds, text);
    }
    if (isRoot && (said.get('data-ir-block') !== block.id || said.get('data-ir-page') !== `block:${block.block}` || said.get('lang') !== language)) refuse('is of another block or language');
    started = true;
    return { atom, settings };
  };

  /** Where the one stylesheet may stand: first in the block's own element. */
  let first = -1;
  for (let at = 0; at < html.length; at = PIECE.lastIndex) {
    PIECE.lastIndex = at;
    const [, sheet, area, areaText = '', closes, opens, attributes = '', text] = PIECE.exec(html) ?? refuse('is not written as the drawer writes it');
    if (ended) refuse('has something after its own element');
    if (closes !== undefined) {
      if (open.pop()?.tag !== closes) refuse('closes an element that is not open');
      emptied = false;
      ended = open.length === 0;
      continue;
    }
    if (emptied) refuse('has something in a place that is for the site');
    if (sheet !== undefined) {
      if (at !== first || !new RegExp(rules.layoutPattern.replaceAll('{id}', () => block.id)).test(sheet)) refuse('has a stylesheet the drawer does not write');
    } else if (area !== undefined) {
      element('textarea', area);
      readable(decoded(areaText));
    } else if (opens !== undefined) {
      const isRoot = !started;
      const stands = element(opens, attributes);
      if (opens === 'textarea') refuse('has a text area that is not whole');
      if (!EMPTY.has(opens)) open.push({ tag: opens, ...stands });
      if (isRoot) first = PIECE.lastIndex;
    } else {
      const inside = open.at(-1) ?? refuse('has text outside its own element');
      if ((inside.tag === 'svg' || SHAPES.has(inside.tag) || (own(HOLDS, inside.tag) !== undefined && inside.tag !== 'option')) && (text as string).trim() !== '') refuse('has text where a browser would move it');
      readable(decoded(text as string));
    }
  }
  if (!ended) refuse('is not whole');
  if ([...made].some(one => one >= made.size)) refuse('leaves out an element the drawer made');
}
