/**
 * The styles a page drawn on a server needs for its first paint, and nothing else (record 0144).
 *
 * A browser paints nothing until every stylesheet in the head has arrived. The atoms' sheet and the brands' sheet hold every
 * atom and every setting, and one page uses a small part of them. `firstStyles` keeps that part, to be written into the page
 * itself. The whole sheets follow without holding up the paint, take over together, and the first styles go.
 *
 * What is kept is decided by what the drawn page holds, never by what it looks like: a rule goes only when it needs a class no
 * element has, or another brand. So states such as hover and focus, screen sizes and the reader's own settings all keep theirs.
 */

/** A piece of a stylesheet: a declaration or a statement, or a block with a prelude and pieces inside it. */
type Piece = string | { readonly prelude: string; readonly inside: readonly Piece[] };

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
    // An address may be written with no quotes, and then holds anything but its own closing bracket.
    const bare = char === '(' && /url$/i.test(css.slice(Math.max(0, at - 3), at)) && !/^\s*["']/.test(css.slice(at + 1, at + 40));
    let end = at + 1;
    while (end < css.length && css.charAt(end) !== close) end = bare && css.charAt(end) !== '\\' ? end + 1 : past(css, end);
    return end + 1;
  }
  return at + 1;
}

/** Without its comments. A comment mark inside a string is left alone. */
function uncommented(css: string): string {
  let out = '';
  let from = 0;
  for (let at = 0; at < css.length; ) {
    if (css.startsWith('/*', at)) {
      const end = css.indexOf('*/', at + 2);
      out += css.slice(from, at);
      from = at = end === -1 ? css.length : end + 2;
    } else at = css.charAt(at) === '(' || css.charAt(at) === '[' ? at + 1 : past(css, at);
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
  readonly brands: readonly string[];
  /** Only a shadow root's own host can match it. */
  readonly host: boolean;
}

/** What an element must have to match a selector: what is written outside every `:is()`, `:not()` and the like. */
function needs(selector: string): Needs {
  const classes: string[] = [];
  const brands: string[] = [];
  for (let at = 0; at < selector.length; ) {
    const char = selector.charAt(at);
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
    }
    at = next;
  }
  return { classes, brands, host: /^:host\b/.test(selector) };
}

const ENTITIES: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const plain = (text: string): string =>
  text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (whole, hex: string | undefined, number: string | undefined, name: string | undefined) =>
    hex !== undefined ? String.fromCodePoint(Number.parseInt(hex, 16)) : number !== undefined ? String.fromCodePoint(Number(number)) : (ENTITIES[(name ?? '').toLowerCase()] ?? whole),
  );

/** Every value of an attribute in the drawn HTML. */
const values = (html: string, attribute: string): string[] => Array.from(html.matchAll(new RegExp(`\\s${attribute}=(?:"([^"]*)"|'([^']*)')`, 'g')), match => plain(match[1] ?? match[2] ?? ''));

const SETTING = /--[\w-]+/g;
const setting = (piece: string): string | undefined => /^(--[\w-]+)\s*:/.exec(piece)?.[1];
/** At-rules that hold style rules or declarations, and are gone through. Any other is kept whole, but for the ones named below. */
const GROUPS = /^@(?:media|supports|layer|container|scope|starting-style)\b/i;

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
  // An element's own style reads settings and names animations too.
  const words: string[] = values(html, 'style');
  const queue: string[] = words.flatMap(style => style.match(SETTING) ?? []);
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

/** The rules of these sheets that the drawn page uses, in the same order. */
export function usedStyles(html: string, sheets: readonly string[], brand?: string): string {
  const classes = new Set(values(html, 'class').flatMap(value => value.split(/\s+/)));
  const brands = new Set([...values(html, 'data-brand'), ...(brand === undefined ? [] : [brand])]);
  const can = (selector: string): boolean => {
    const need = needs(selector);
    return !need.host && need.classes.every(name => classes.has(name)) && (brand === undefined || need.brands.every(name => brands.has(name)));
  };
  const kept = sheets.map(css => matched(parsed(css), can));
  const { settings, words } = reads(kept, html);
  const names = new Set(words.match(/[\w-]+/g) ?? []);
  // The marks say "this is the whole sheet" to the runtime, which refuses a second one. These are not whole.
  settings.delete('--ir-release');
  settings.delete('--ir-brands');
  return kept.map(pieces => written(onlyRead(pieces, settings, name => names.has(name)))).join('\n');
}

export interface FirstStylesOptions {
  /** The drawn page: what `renderPageToHtml` gave, and any other HTML of your own that is there at the first paint. */
  readonly html: string;
  /**
   * Every stylesheet the page has, in its order: the address the browser fetches it from, and its text. Most often the release's
   * `ir-atoms.css`, your `brands.css` and your own.
   */
  readonly sheets: readonly { readonly href: string; readonly css: string }[];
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
 * Fetches the whole sheets without holding up the paint, in the first styles' place, so the cascade's order stays. They take
 * over together, once all have come, and the first styles go. If one does not come, the first styles stay. It is written into
 * the page as text, so it reads nothing from this file.
 */
function loader(hrefs: readonly string[]): void {
  const first = document.querySelector('style[data-ir-first]');
  let waiting = hrefs.length;
  let missed = false;
  const links = hrefs.map(href => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.media = 'print';
    link.setAttribute('data-ir-whole', '');
    link.setAttribute('fetchpriority', 'high');
    link.onload = link.onerror = event => {
      if (typeof event !== 'string' && event.type === 'error') missed = true;
      waiting -= 1;
      if (waiting > 0) return;
      for (const one of links) {
        one.media = 'all';
        one.removeAttribute('data-ir-whole');
      }
      if (!missed) first?.remove();
      document.dispatchEvent(new Event('ir-styles'));
    };
    link.href = href;
    return link;
  });
  if (first === null) document.head.append(...links);
  else first.after(...links);
}

const attribute = (text: string): string => text.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);

/** The styles of a page's first paint, and what brings the whole sheets after it. */
export function firstStyles({ html, sheets, brand, nonce }: FirstStylesOptions): FirstStyles {
  const hrefs = sheets.map(sheet => sheet.href);
  // Neither may end its own element early: `<\/` means the same in a CSS string, and `\u003c` in a JavaScript one.
  const css = usedStyles(html, sheets.map(sheet => sheet.css), brand).replaceAll('</', '<\\/');
  const script = `(${loader.toString()})(${JSON.stringify(hrefs).replaceAll('<', '\\u003c')})`;
  const pass = nonce === undefined ? '' : ` nonce="${attribute(nonce)}"`;
  const links = hrefs.map(href => `<link rel="stylesheet" href="${attribute(href)}">`).join('');
  return { css, script, hrefs, tags: `<style data-ir-first${pass}>${css}</style><script${pass}>${script}</script><noscript>${links}</noscript>` };
}
