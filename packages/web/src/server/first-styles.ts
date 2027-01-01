/**
 * The styles a page drawn on a server needs for its first paint, and nothing else (record 0144).
 *
 * A browser paints nothing until every stylesheet in the head has arrived. The atoms' sheet and the brands' sheet hold every
 * atom and every setting, and one page uses a small part of them. `firstStyles` keeps that part, to be written into the page
 * itself. The whole sheets follow without holding up the paint, take over together, and the first styles go.
 *
 * What is kept is decided by what the drawn page holds, never by what it looks like: a rule goes only when it needs a class, an
 * element name or an attribute no element has, or another brand. So states such as hover and focus, screen sizes and the
 * reader's own settings all keep theirs, and a state that comes later is styled by the whole sheets.
 */

/** A piece of a stylesheet: a declaration or a statement, or a block with a prelude and pieces inside it. */
type Piece = string | { readonly prelude: string; readonly inside: readonly Piece[] };

/** Whether the bracket at `at` holds an address written with no quotes, which holds anything but its own closing bracket. */
const bareAddress = (css: string, at: number): boolean => css.charAt(at) === '(' && /url$/i.test(css.slice(Math.max(0, at - 3), at)) && !/^\s*["']/.test(css.slice(at + 1, at + 40));

/** Where a string, a bracket or an escape that starts at `at` ends, so what is in it is never read as CSS. */
function past(css: string, at: number): number {
  const char = css.charAt(at);
  if (char === '\\') return at + 2;
  if (char === '"' || char === "'") {
    let end = at + 1;
    while (end < css.length && css.charAt(end) !== char) end += css.charAt(end) === '\\' ? 2 : 1;
    return end + 1;
  }
  if (char === '(' || char === '[') {
    const close = char === '(' ? ')' : ']';
    const bare = bareAddress(css, at);
    let end = at + 1;
    while (end < css.length && css.charAt(end) !== close) end = bare && css.charAt(end) !== '\\' ? end + 1 : past(css, end);
    return end + 1;
  }
  return at + 1;
}

/** Without its comments, but for one that keeps two values apart. A comment mark inside a string or an address is left alone. */
function uncommented(css: string): string {
  let out = '';
  let from = 0;
  for (let at = 0; at < css.length; ) {
    if (css.startsWith('/*', at)) {
      const end = css.indexOf('*/', at + 2);
      out += css.slice(from, at);
      from = at = end === -1 ? css.length : end + 2;
      if (/[^\s:;,{}()]$/.test(out) && /[^\s:;,{}()]/.test(css.charAt(at))) out += '/**/';
    } else at = (css.charAt(at) === '(' && !bareAddress(css, at)) || css.charAt(at) === '[' ? at + 1 : past(css, at);
  }
  return out + css.slice(from);
}

function read(css: string, start: number, end: { at: number }): Piece[] {
  const out: Piece[] = [];
  let from = start;
  let at = start;
  const say = (): void => {
    const text = css.slice(from, at).trim();
    if (text !== '') out.push(text);
  };
  while (at < css.length) {
    const char = css.charAt(at);
    if (char === ';' || char === '}') {
      say();
      at += 1;
      from = at;
      if (char === '}') break;
    } else if (char === '{') {
      const prelude = css.slice(from, at).trim();
      const inside = read(css, at + 1, end);
      out.push({ prelude, inside });
      at = from = end.at;
    } else at = past(css, at);
  }
  if (at >= css.length) say();
  end.at = at;
  return out;
}

/** A selector list, or any list with commas, split at the commas that are in no bracket and no string. */
function listed(text: string): string[] {
  const out: string[] = [];
  let from = 0;
  let at = 0;
  while (at < text.length) {
    if (text.charAt(at) === ',') {
      out.push(text.slice(from, at).trim());
      at += 1;
      from = at;
    } else at = past(text, at);
  }
  out.push(text.slice(from).trim());
  return out;
}

const unescaped = (name: string): string => name.replace(/\\(?:([0-9a-fA-F]{1,6})\s?|([\s\S]))/g, (_, hex: string | undefined, char: string | undefined) => (hex === undefined ? (char ?? '') : String.fromCodePoint(Number.parseInt(hex, 16))));

interface Needs {
  readonly classes: readonly string[];
  /** Element names and attribute names. */
  readonly elements: readonly string[];
  readonly attributes: readonly string[];
  readonly brands: readonly string[];
  /** Only a shadow root's own host can match it. */
  readonly host: boolean;
}

/** What an element must have to match a selector: what is written outside every `:is()`, `:not()` and the like. */
function needs(selector: string): Needs {
  const classes: string[] = [];
  const brands: string[] = [];
  const elements: string[] = [];
  const attributes: string[] = [];
  for (let at = 0; at < selector.length; ) {
    const char = selector.charAt(at);
    // An element's name starts a compound: at the start, or after a combinator.
    if (/[a-z]/i.test(char) && (at === 0 || /[\s>+~]/.test(selector.charAt(at - 1)))) {
      const name = /^[a-z][\w-]*(?![\w\\|-])/i.exec(selector.slice(at));
      if (name !== null) {
        elements.push(name[0].toLowerCase());
        at += name[0].length;
        continue;
      }
    }
    if (char === '.') {
      const name = /^\.((?:\\[0-9a-fA-F]{1,6}\s?|\\[\s\S]|[\w-]|[^\0-\x7f])+)/.exec(selector.slice(at));
      if (name !== null) {
        classes.push(unescaped(name[1] as string));
        at += name[0].length;
        continue;
      }
    }
    const next = past(selector, at);
    if (char === '[') {
      const brand = /^\[\s*data-brand\s*=\s*["']?([^"'\]\s]+)/.exec(selector.slice(at, next));
      if (brand !== null) brands.push(brand[1] as string);
      const attribute = /^\[\s*([\w-]+)\s*(?:[\]=]|[~^$*|]=)/.exec(selector.slice(at, next));
      if (attribute !== null) attributes.push((attribute[1] as string).toLowerCase());
    }
    at = next;
  }
  return { classes, elements, attributes, brands, host: /^:host\b/.test(selector) };
}

const ENTITIES: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const plain = (text: string): string =>
  text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (whole, hex: string | undefined, number: string | undefined, name: string | undefined) =>
    hex !== undefined ? String.fromCodePoint(Number.parseInt(hex, 16)) : number !== undefined ? String.fromCodePoint(Number(number)) : (ENTITIES[(name ?? '').toLowerCase()] ?? whole),
  );

/** Every value of an attribute in the drawn HTML, however it is written. What only looks like one keeps a rule or two more. */
const values = (html: string, attribute: string): string[] => Array.from(html.matchAll(new RegExp(`[\\s"'/]${attribute}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'gi')), match => plain(match[1] ?? match[2] ?? match[3] ?? ''));

/** Every element name and attribute name in the drawn HTML. What is in a comment or a script only keeps a rule or two more. */
function present(html: string): { elements: Set<string>; attributes: Set<string> } {
  // The root and the body are the site's own, not in the drawn HTML, and a table gets a body the text does not say.
  const elements = new Set(['html', 'head', 'body', 'tbody']);
  // What is put on before the whole sheets come: by the site on the root, and by a press before the runtime (`early-press.ts`).
  const attributes = new Set(['class', 'style', 'lang', 'dir', 'data-brand', 'data-color-scheme', 'data-ir-canvas', 'open', 'hidden', 'aria-selected', 'data-ir-focus-quiet']);
  for (const tag of html.matchAll(/<([a-z][^\s/>]*)((?:"[^"]*"|'[^']*'|[^"'>])*)>/gi)) {
    elements.add((tag[1] as string).toLowerCase());
    for (const name of (tag[2] as string).matchAll(/([^\s"'/=]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?/g)) attributes.add((name[1] as string).toLowerCase());
  }
  return { elements, attributes };
}

const SETTING = /--[\w-]+/g;
const setting = (piece: string): string | undefined => /^(--[\w-]+)\s*:/.exec(piece)?.[1];
/** At-rules that hold style rules or declarations, and are gone through. Any other is kept whole, but for the ones named below. */
const GROUPS = /^@(?:media|supports|layer|container|scope|starting-style)\b/i;
/** A block with nothing left in it goes, but the first place a layer is named sets its order, so its name stays. */
const emptied = (prelude: string): readonly Piece[] => (/^@layer\s+\S/i.test(prelude) ? [prelude] : []);

/** The rules that something on the page can match. */
function matched(pieces: readonly Piece[], can: (selector: string) => boolean): Piece[] {
  const out: Piece[] = [];
  for (const piece of pieces) {
    if (typeof piece === 'string') {
      out.push(piece);
      continue;
    }
    const { prelude, inside } = piece;
    if (prelude.startsWith('@')) {
      if (/^@page\b/i.test(prelude) || /^@media\s+print\s*$/i.test(prelude)) continue;
      const kept = GROUPS.test(prelude) ? matched(inside, can) : inside;
      if (kept.length > 0) out.push({ prelude, inside: kept });
      else out.push(...emptied(prelude));
      continue;
    }
    const selectors = listed(prelude).filter(can);
    if (selectors.length === 0) continue;
    const kept = matched(inside, can);
    if (kept.length > 0) out.push({ prelude: selectors.join(','), inside: kept });
  }
  return out;
}

/** What the kept rules read: settings, and the names of animations. A setting counts only when something that is read reads it. */
function reads(sheets: readonly (readonly Piece[])[], html: string): { settings: Set<string>; words: string } {
  const settings = new Set<string>();
  const holds = new Map<string, Set<string>>();
  // The page reads settings and names animations too: in an element's own style, in a drawing's attributes, in a `<style>`.
  const words: string[] = [...values(html, 'style'), ...(html.match(/<style\b[^]*?<\/style/gi) ?? [])];
  const queue: string[] = Array.from(plain(html).matchAll(/var\(\s*(--[\w-]+)/g), match => match[1] as string);
  const walk = (pieces: readonly Piece[]): void => {
    for (const piece of pieces) {
      if (typeof piece !== 'string') {
        if (/^@(?:media|supports|container)\b/i.test(piece.prelude)) queue.push(...(piece.prelude.match(SETTING) ?? []));
        // A keyframe's own steps count as read. Which animations are kept is decided after.
        walk(piece.inside);
        continue;
      }
      const name = setting(piece);
      const read = (name === undefined ? piece : piece.slice(name.length)).match(SETTING) ?? [];
      if (name === undefined) queue.push(...read);
      else {
        const held = holds.get(name) ?? new Set<string>();
        for (const one of read) held.add(one);
        holds.set(name, held);
      }
      words.push(piece);
    }
  };
  for (const pieces of sheets) walk(pieces);
  for (let next = queue.pop(); next !== undefined; next = queue.pop()) {
    if (settings.has(next)) continue;
    settings.add(next);
    queue.push(...(holds.get(next) ?? []));
  }
  return { settings, words: words.join(';') };
}

/** Without the settings, registered settings and animations nothing kept reads. */
function onlyRead(pieces: readonly Piece[], settings: ReadonlySet<string>, animated: (name: string) => boolean): Piece[] {
  const out: Piece[] = [];
  for (const piece of pieces) {
    if (typeof piece === 'string') {
      const name = setting(piece);
      if (name === undefined || settings.has(name)) out.push(piece);
      continue;
    }
    const registered = /^@property\s+(--[\w-]+)/i.exec(piece.prelude)?.[1];
    if (registered !== undefined && !settings.has(registered)) continue;
    const frames = /^@(?:-\w+-)?keyframes\s+["']?([\w-]+)/i.exec(piece.prelude)?.[1];
    if (frames !== undefined && !animated(frames)) continue;
    const inside = onlyRead(piece.inside, settings, animated);
    if (inside.length > 0) out.push({ prelude: piece.prelude, inside });
    else out.push(...emptied(piece.prelude));
  }
  return out;
}

function written(pieces: readonly Piece[]): string {
  return pieces.map(piece => (typeof piece === 'string' ? `${piece};` : `${piece.prelude}{${written(piece.inside)}}`)).join('');
}

/** A sheet read once, for as long as its text is in use: a server draws many pages under the same two sheets. */
const known = new Map<string, readonly Piece[]>();
function parsed(css: string): readonly Piece[] {
  const held = known.get(css);
  if (held !== undefined) return held;
  const pieces = read(uncommented(css), 0, { at: 0 });
  // A server that follows its registry gets a new text with each change. The oldest goes, so they do not pile up.
  if (known.size >= 8) known.delete(known.keys().next().value as string);
  known.set(css, pieces);
  return pieces;
}

/** An address in a sheet is read from where the sheet is. Written into the page, it says so itself. */
function placed(text: string, href: string): string {
  const folder = href.replace(/[?#].*$/, '').replace(/[^/]*$/, '');
  const host = /^(?:[a-z][a-z\d+.-]*:)?\/\/[^/]*/i.exec(href)?.[0] ?? '';
  const from = (address: string): string => (address === '' || /^(?:#|\/\/|[a-z][a-z\d+.-]*:)/i.test(address) ? address : address.startsWith('/') ? host + address : folder + address);
  return text.replace(/(@import\s+)?("(?:\\[^]|[^"\\])*"|'(?:\\[^]|[^'\\])*')|(url\(\s*)(?:"((?:\\[^]|[^"\\])*)"|'((?:\\[^]|[^'\\])*)'|((?:\\[^]|[^)"'\\])*?))\s*\)/gi, (whole, imported: string | undefined, string: string | undefined, _url, double: string | undefined, single: string | undefined, bare: string | undefined) => {
    if (string !== undefined) return imported === undefined ? whole : `${imported}${string.charAt(0)}${from(string.slice(1, -1))}${string.charAt(0)}`;
    if (single !== undefined) return `url('${from(single)}')`;
    return double !== undefined ? `url("${from(double)}")` : `url(${from(bare ?? '')})`;
  });
}

/** The rules of these sheets that the drawn page uses, in the same order. `hrefs` says where each sheet is fetched from. */
export function usedStyles(html: string, sheets: readonly string[], brand?: string, hrefs: readonly string[] = []): string {
  const classes = new Set(values(html, 'class').flatMap(value => value.split(/\s+/)));
  const brands = new Set([...values(html, 'data-brand'), ...(brand === undefined ? [] : [brand])]);
  const { elements, attributes } = present(html);
  const can = (selector: string): boolean => {
    const need = needs(selector);
    return !need.host && need.classes.every(name => classes.has(name)) && need.elements.every(name => elements.has(name)) && need.attributes.every(name => attributes.has(name)) && (brand === undefined || need.brands.every(name => brands.has(name)));
  };
  const kept = sheets.map(css => matched(parsed(css), can));
  const { settings, words } = reads(kept, html);
  const names = new Set(words.match(/[\w-]+/g) ?? []);
  // The marks say "this is the whole sheet" to the runtime, which refuses a second one. These are not whole.
  settings.delete('--ir-release');
  settings.delete('--ir-brands');
  return kept
    .map((pieces, index) => {
      const css = written(onlyRead(pieces, settings, name => names.has(name)));
      return hrefs[index] === undefined ? css : placed(css, hrefs[index]);
    })
    .join('\n');
}

export interface FirstStylesOptions {
  /** The drawn page: what `renderPageToHtml` gave, and any other HTML of your own that is there at the first paint. */
  readonly html: string;
  /**
   * Every stylesheet the page has, in its order: the address the browser fetches it from, and its text. Most often the release's
   * `ir-atoms.css`, your `brands.css` and your own. `attributes` are any others its link had, such as `crossorigin`, `integrity`
   * or `data-ir-stylesheet`.
   */
  readonly sheets: readonly { readonly href: string; readonly css: string; readonly attributes?: Readonly<Record<string, string>> }[];
  /** The brand on the page's root. Given, the rules of the others are left out. */
  readonly brand?: string;
  /** For a page with a content security policy. */
  readonly nonce?: string;
}

export interface FirstStyles {
  /** Everything as tags, for the head of a page written as text. Put it in place of the links to your stylesheets. */
  readonly tags: string;
  /** For a framework that writes the head itself: what goes in `<style data-ir-first>`, */
  readonly css: string;
  /** what goes in a `<script>` right after it, */
  readonly script: string;
  /** and the addresses for `<noscript>`, as ordinary stylesheet links. */
  readonly hrefs: readonly string[];
}

/**
 * Fetches the whole sheets without holding up the paint, in the first styles' place, so the cascade's order stays. `s` is each
 * one's address and its link's attributes, and they carry the script's own nonce. They take over together, once all have come,
 * and the first styles go. If one does not come, the first styles stay, after the others, so what it would have said still
 * holds. It is text, not a function turned into text, so no site's bundler can put a helper of its own in it.
 */
const LOADER =
  "(s=>{let d=document,f=d.querySelector('style[data-ir-first]'),n=(d.currentScript||{}).nonce,w=s.length,m=0," +
  "l=s.map(([h,a])=>{let k=d.createElement('link');for(let x in a)k.setAttribute(x,a[x]);if(n)k.nonce=n;" +
  "k.rel='stylesheet';k.media='print';k.setAttribute('data-ir-whole','');k.setAttribute('fetchpriority','high');" +
  "k.onload=k.onerror=e=>{if(e.type=='error')m=1;if(--w)return;l.forEach((o,i)=>{o.media=s[i][1].media||'all';o.removeAttribute('data-ir-whole')});" +
  "if(f)m?l[l.length-1].after(f):f.remove();d.dispatchEvent(new Event('ir-styles'))};" +
  "k.href=h;return k});f?f.after(...l):d.head.append(...l)})";

const attribute = (text: string): string => text.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);

/** The styles of a page's first paint, and what brings the whole sheets after it. */
export function firstStyles({ html, sheets, brand, nonce }: FirstStylesOptions): FirstStyles {
  const hrefs = sheets.map(sheet => sheet.href);
  // Neither may end its own element early: `<\/` means the same in a CSS string, and `\u003c` in a JavaScript one.
  const css = usedStyles(html, sheets.map(({ css, attributes }) => (attributes?.['media'] === undefined ? css : `@media ${attributes['media']}{${css}}`)), brand, hrefs).replaceAll('</', '<\\/');
  const script = `${LOADER}(${JSON.stringify(sheets.map(({ href, attributes = {} }) => [href, attributes])).replaceAll('<', '\\u003c')})`;
  const pass = nonce === undefined ? '' : ` nonce="${attribute(nonce)}"`;
  const links = sheets.map(({ href, attributes = {} }) => `<link rel="stylesheet" href="${attribute(href)}"${Object.entries(attributes).map(([name, value]) => ` ${name}="${attribute(value)}"`).join('')}${pass}>`).join('');
  return { css, script, hrefs, tags: `<style data-ir-first${pass}>${css}</style><script${pass}>${script}</script><noscript>${links}</noscript>` };
}
