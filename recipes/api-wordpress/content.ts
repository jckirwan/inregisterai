/**
 * Turns WordPress's HTML into the structured rich text the `rich-text` atom draws, and the answer maps a site registers (0035).
 *
 * It is an allowlist. Only words, and the addresses that pass the product's own checks, come out: never markup. It keeps
 * paragraphs, headings, lists three deep, links, bold, italic and pictures with alt text. Everything else is dropped and
 * said, as a `leftOut` note at its place and one warning for each kind. Its types are written out so it compiles on its own.
 */

/** As `RichPart` of the product. */
export interface Part {
  readonly text?: string;
  readonly bold?: boolean;
  readonly emphasis?: boolean;
  readonly link?: string;
  readonly break?: boolean;
  readonly leftOut?: string;
}

export interface Picture {
  readonly src: string;
  readonly alt: string;
  readonly width?: number;
  readonly height?: number;
}

/** As `RichBlock` of the product. */
export interface Block {
  readonly parts?: readonly Part[];
  readonly heading?: 2 | 3 | 4 | 5 | 6;
  readonly item?: 'bullets' | 'numbered';
  readonly depth?: 1 | 2 | 3;
  readonly picture?: Picture;
  readonly leftOut?: string;
}

/** The little of a DOM node this reads. A browser's `Node` fits it. */
export interface HtmlNode {
  readonly nodeType: number;
  readonly nodeValue: string | null;
  readonly localName?: string | null;
  readonly namespaceURI?: string | null;
  readonly childNodes: ArrayLike<HtmlNode>;
  getAttribute?(name: string): string | null;
}

export interface WordPressContentOptions {
  /** `isSafeAddress` from the product. A link it refuses is drawn as plain words. */
  readonly isSafeAddress: (address: string) => boolean;
  /** `pictureAddressProblem` from the product (0031). */
  readonly pictureAddressProblem: (src: string, hosts: readonly string[]) => string | undefined;
  /** The definition's `pictureHosts`: your WordPress's uploads host. */
  readonly pictureHosts: readonly string[];
  /**
   * Reads HTML and gives the body. The browser's `DOMParser` by default. A server has none: give one that follows the HTML
   * standard and runs no script, or this throws.
   */
  readonly parse?: (html: string) => HtmlNode;
  readonly warn?: (message: string) => void;
}

function browserParse(html: string): HtmlNode {
  const Parser = (globalThis as { DOMParser?: new () => { parseFromString(text: string, type: 'text/html'): { body: HtmlNode } } }).DOMParser;
  if (Parser === undefined) throw new Error('InRegisterAi: there is no DOMParser here, so WordPress HTML cannot be read. On a server give "parse" an HTML parser that runs no script.');
  // A parsed document is inert: no script runs and nothing is loaded.
  return new Parser().parseFromString(html, 'text/html').body;
}

const HTML = 'http://www.w3.org/1999/xhtml';
/** Dropped whole, words and all. */
const DROPPED = new Set(['script', 'style', 'iframe', 'frame', 'frameset', 'object', 'embed', 'applet', 'svg', 'math', 'template', 'noscript', 'noembed', 'noframes', 'plaintext', 'xmp', 'form', 'input', 'button', 'select', 'textarea', 'video', 'audio', 'source', 'canvas', 'link', 'meta', 'base', 'title', 'head', 'dialog']);
/** Blocks rich-text has no place for. */
const NOT_DRAWN = new Set(['blockquote', 'pre', 'table', 'hr', 'dl']);
/** Wrappers: their insides are read, and they end a paragraph. */
const WRAPPERS = new Set(['div', 'section', 'article', 'main', 'aside', 'header', 'footer', 'nav', 'figure', 'figcaption', 'center']);
const BLOCKS = new Set([...WRAPPERS, ...NOT_DRAWN, 'p', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
/** Elements whose look is nothing, so nothing is lost. */
const PLAIN = new Set(['span', 'font']);
/** Deeper than this is not an article, and would only spend the stack. */
const DEEPEST = 60;
/** `[name attr="x"]` or `[/name]`: a shortcode whose plugin did not turn it into HTML. */
const SHORTCODE = /\[\/[a-z][\w-]{0,60}\]|\[[a-z][\w-]{0,60}\s{1,20}[\w-]{1,60}=[^\]]{0,500}\]/i;

interface Look {
  readonly bold?: boolean;
  readonly emphasis?: boolean;
  readonly link?: string;
}

interface Reading {
  readonly options: WordPressContentOptions;
  note(what: string): string;
  once(message: string): void;
}

/** What one paragraph, heading or list item gathers. Pictures inside it follow it. */
interface Gathered {
  readonly parts: Part[];
  readonly after: Block[];
}

const gather = (): Gathered => ({ parts: [], after: [] });
const children = (node: HtmlNode): HtmlNode[] => Array.from(node.childNodes);
const attribute = (node: HtmlNode, name: string): string | null => node.getAttribute?.(name) ?? null;
const nameOf = (node: HtmlNode): string => String(node.localName ?? '').toLowerCase();

/** Why an element is dropped whole, or undefined when it is not. */
function dropped(node: HtmlNode): string | undefined {
  const name = nameOf(node).replace(/[^a-z0-9-]/g, '').slice(0, 40);
  if (node.namespaceURI != null && node.namespaceURI !== HTML) return `a "${name}" drawing or formula`;
  if (DROPPED.has(name)) return `a "${name}" element`;
  return attribute(node, 'hidden') === null ? undefined : 'something hidden';
}

/** Whitespace as a browser shows it: runs become one space, none at the ends of a line. */
function tidyParts(parts: readonly Part[]): Part[] {
  const out: Part[] = [];
  let atStart = true;
  const trimLast = (): void => {
    for (let index = out.length - 1; index >= 0; index -= 1) {
      const part = out[index] as Part;
      if (part.break === true) return;
      if (part.text === undefined) continue;
      const text = part.text.replace(/ $/, '');
      if (text === '') out.splice(index, 1);
      else out[index] = { ...part, text };
      return;
    }
  };
  for (const part of parts) {
    if (part.break === true) {
      trimLast();
      out.push(part);
      atStart = true;
    } else if (part.text === undefined) out.push(part);
    else {
      let text = part.text.replace(/[\t\n\f\r ]+/g, ' ');
      if (atStart) text = text.replace(/^ /, '');
      if (text === '') continue;
      out.push({ ...part, text });
      atStart = text.endsWith(' ');
    }
  }
  trimLast();
  while (out.at(-1)?.break === true) out.pop();
  while (out[0]?.break === true) out.shift();
  return out;
}

/** Ends a paragraph, heading or item: it, if it holds anything, then the pictures that were inside it. */
function end(into: Block[], held: Gathered, kind: Omit<Block, 'parts'> = {}): void {
  const parts = tidyParts(held.parts);
  if (parts.length > 0) into.push({ ...kind, parts });
  into.push(...held.after);
  held.parts.length = 0;
  held.after.length = 0;
}

function picture(node: HtmlNode, reading: Reading): Block {
  const src = (attribute(node, 'src') ?? '').trim();
  const alt = (attribute(node, 'alt') ?? '').trim();
  if (alt === '') return { leftOut: reading.note('a picture with no alt text') };
  const problem = src === '' ? 'is missing' : reading.options.pictureAddressProblem(src, reading.options.pictureHosts);
  if (problem !== undefined) return { leftOut: reading.note(`a picture whose address ${problem}`) };
  const size = (name: string): number | undefined => (/^[1-9]\d{0,5}$/.test(attribute(node, name) ?? '') ? Number(attribute(node, name)) : undefined);
  const width = size('width');
  const height = size('height');
  return { picture: { src, alt, ...(width === undefined ? {} : { width }), ...(height === undefined ? {} : { height }) } };
}

function inline(node: HtmlNode, held: Gathered, look: Look, depth: number, reading: Reading): void {
  if (node.nodeType === 3) {
    const text = node.nodeValue ?? '';
    if (SHORTCODE.test(text)) reading.once('InRegisterAi: WordPress text holds what looks like a shortcode. It is drawn as words. Turn on its plugin, or take it out in WordPress.');
    if (text !== '') held.parts.push({ text, ...look });
    return;
  }
  // Comments, the block editor's among them, say nothing to a reader.
  if (node.nodeType !== 1) return;
  const name = nameOf(node);
  const gone = dropped(node);
  if (gone !== undefined) {
    held.parts.push({ leftOut: reading.note(gone) });
    return;
  }
  if (depth > DEEPEST) {
    held.parts.push({ leftOut: reading.note('content nested too deeply') });
    return;
  }
  if (name === 'br') {
    held.parts.push({ break: true });
    return;
  }
  if (name === 'img') {
    if (look.link !== undefined) held.parts.push({ leftOut: reading.note('the link round a picture') });
    held.after.push(picture(node, reading));
    return;
  }
  if (NOT_DRAWN.has(name)) {
    held.parts.push({ leftOut: reading.note(`a "${name}" element`) });
    return;
  }
  let next = look;
  if (name === 'strong' || name === 'b') next = { ...look, bold: true };
  else if (name === 'em' || name === 'i') next = { ...look, emphasis: true };
  else if (name === 'a') {
    const href = attribute(node, 'href')?.trim();
    if (href !== undefined && href !== '') {
      if (reading.options.isSafeAddress(href)) next = { ...look, link: href };
      else held.parts.push({ leftOut: reading.note('a link to an address that is not allowed') });
    }
  } else if (BLOCKS.has(name)) held.parts.push({ break: true });
  else if (!PLAIN.has(name)) held.parts.push({ leftOut: reading.note(`the look of a "${name.replace(/[^a-z0-9-]/g, '').slice(0, 40)}" element`) });
  for (const child of children(node)) inline(child, held, next, depth + 1, reading);
}

function list(node: HtmlNode, level: number, into: Block[], depth: number, reading: Reading): void {
  const item = nameOf(node) === 'ol' ? 'numbered' : 'bullets';
  if (level > 3) reading.once('InRegisterAi: WordPress content has a list more than 3 deep. Its items are drawn at depth 3.');
  const drawn = Math.min(level, 3) as 1 | 2 | 3;
  const kind = { item, ...(drawn === 1 ? {} : { depth: drawn }) } as const;
  const isList = (one: HtmlNode): boolean => one.nodeType === 1 && (nameOf(one) === 'ul' || nameOf(one) === 'ol') && dropped(one) === undefined;
  for (const child of children(node)) {
    if (isList(child) && depth <= DEEPEST) {
      list(child, level + 1, into, depth + 1, reading);
      continue;
    }
    if (child.nodeType !== 1) {
      if (child.nodeType === 3 && (child.nodeValue ?? '').trim() !== '') into.push({ leftOut: reading.note('words in a list outside its items') });
      continue;
    }
    if (nameOf(child) !== 'li' || dropped(child) !== undefined) {
      into.push({ leftOut: reading.note(dropped(child) ?? 'something in a list that is not an item') });
      continue;
    }
    const held = gather();
    for (const inner of children(child)) {
      if (isList(inner) && depth <= DEEPEST) {
        end(into, held, kind);
        list(inner, level + 1, into, depth + 1, reading);
      } else inline(inner, held, {}, depth + 1, reading);
    }
    end(into, held, kind);
  }
}

function blocks(nodes: readonly HtmlNode[], into: Block[], depth: number, reading: Reading): void {
  const loose = gather();
  for (const node of nodes) {
    const name = node.nodeType === 1 ? nameOf(node) : '';
    const gone = node.nodeType === 1 ? dropped(node) : undefined;
    if (node.nodeType === 1 && (gone !== undefined || NOT_DRAWN.has(name) || (depth > DEEPEST && BLOCKS.has(name)))) {
      end(into, loose);
      into.push({ leftOut: reading.note(gone ?? (NOT_DRAWN.has(name) ? `a "${name}" element` : 'content nested too deeply')) });
    } else if (!BLOCKS.has(name)) inline(node, loose, {}, depth, reading);
    else {
      end(into, loose);
      const heading = /^h([1-6])$/.exec(name);
      if (name === 'ul' || name === 'ol') list(node, 1, into, depth + 1, reading);
      else if (WRAPPERS.has(name)) blocks(children(node), into, depth + 1, reading);
      else {
        const held = gather();
        for (const child of children(node)) inline(child, held, {}, depth + 1, reading);
        const level = heading === null ? undefined : Number(heading[1]);
        if (level === 1) reading.once('InRegisterAi: WordPress content has a level 1 heading. The page has its own, so it is drawn at level 2.');
        end(into, held, level === undefined ? {} : { heading: Math.max(2, level) as 2 | 3 | 4 | 5 | 6 });
      }
    }
  }
  end(into, loose);
}

/** WordPress HTML, such as `content.rendered`, as rich text. */
export function wordpressRichText(html: unknown, options: WordPressContentOptions): Block[] {
  if (typeof html !== 'string' || html.trim() === '') return [];
  const said = new Set<string>();
  const warn = options.warn ?? ((message: string) => console.warn(message));
  const once = (message: string): void => {
    if (said.has(message)) return;
    said.add(message);
    warn(message);
  };
  const reading: Reading = {
    options,
    once,
    note: what => {
      once(`InRegisterAi: WordPress content has ${what}, which rich-text does not draw. It is left out.`);
      return what;
    },
  };
  const out: Block[] = [];
  blocks(children((options.parse ?? browserParse)(html)), out, 0, reading);
  return out;
}

/** A title, a name or any other one line of WordPress HTML, as plain words with its entities read. */
export function wordpressText(html: unknown, options: Pick<WordPressContentOptions, 'parse'> = {}): string {
  if (typeof html !== 'string' || html === '') return '';
  let words = '';
  const read = (node: HtmlNode, depth: number): void => {
    if (node.nodeType === 3) words += node.nodeValue ?? '';
    else if (node.nodeType === 1 && depth <= DEEPEST && dropped(node) === undefined) {
      if (nameOf(node) === 'br') words += ' ';
      for (const child of children(node)) read(child, depth + 1);
    }
  };
  for (const node of children((options.parse ?? browserParse)(html))) read(node, 0);
  return words.replace(/[\t\n\f\r ]+/g, ' ').trim();
}

const record = (value: unknown): Readonly<Record<string, unknown>> => (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Readonly<Record<string, unknown>>) : {});

/** The featured picture from `_embed`, if the post has one. */
function featured(post: Readonly<Record<string, unknown>>, reading: WordPressContentOptions): Block[] {
  const embedded = record(post['_embedded'])['wp:featuredmedia'];
  const media = record(Array.isArray(embedded) ? (embedded[0] as unknown) : undefined);
  const src = media['source_url'];
  const alt = media['alt_text'];
  if (typeof src !== 'string' || typeof alt !== 'string' || alt.trim() === '') return [];
  if (reading.pictureAddressProblem(src, reading.pictureHosts) !== undefined) return [];
  return [{ picture: { src, alt: alt.trim() } }];
}

/** The maps named in `contract.json`. Give them to the contract layer as `mappers`. */
export function wordpressMaps(options: WordPressContentOptions): Readonly<Record<'wp.postRows' | 'wp.article', (answer: unknown) => unknown>> {
  return {
    'wp.postRows': answer => {
      const { rows, total, pages } = record(answer);
      return {
        rows: (Array.isArray(rows) ? (rows as unknown[]) : []).map(one => {
          const post = record(one);
          return { key: String(post['id']), cells: [wordpressText(record(post['title'])['rendered'], options), String(post['date'] ?? '').slice(0, 10)] };
        }),
        total,
        pages,
      };
    },
    'wp.article': answer => {
      // WordPress answers a slug with a list. Empty is not found, and so is more than one: an empty slug lists every post.
      const list = Array.isArray(answer) ? (answer as unknown[]) : [];
      if (list.length !== 1) return { found: false, title: '', body: [] };
      const post = record(list[0]);
      const content = record(post['content']);
      const body = content['protected'] === true ? [{ leftOut: 'password protected content' }] : [...featured(post, options), ...wordpressRichText(content['rendered'], options)];
      return { found: true, title: wordpressText(record(post['title'])['rendered'], options), body };
    },
  };
}
