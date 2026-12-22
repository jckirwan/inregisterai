import { ownValue } from '../own.ts';
import { pictureAddressProblem } from '../address.ts';
import { currentDefinition } from '../defaults.ts';
import type { ContentPicture } from '../blocks/image.ts';
import type { RichBlock, RichHeading, RichListKind, RichPart, RichText } from '../blocks/rich-text.ts';

/** How `fromContentfulRichText` reports and what it asks of the app. */
export interface ContentfulOptions {
  /** Where to say what could not be drawn. The console by default. */
  readonly warn?: (message: string) => void;
  /**
   * Names the registered image for an embedded asset. It is given the node's `data.target` (a link with `sys.id`, or the
   * asset itself when the app has resolved it) and gives back the name of a registered image, or undefined when there is
   * none. A registered image is drawn by name from the assets registry (0014), and is tried first.
   */
  readonly image?: (target: unknown) => string | undefined;
  /**
   * The hosts a picture from content may come from (0031). An embedded asset the app has resolved, with no registered
   * image named for it, is drawn as a content picture when its address is `https:` on one of these hosts and it has a
   * description or title for its alt text. The definition's `pictureHosts` by default. Anything else is marked `leftOut`.
   */
  readonly pictureHosts?: readonly string[];
}

/**
 * Turns a Contentful asset into the picture the `image` block's `picture` takes: `{ src, alt, width, height }` (0031).
 *
 * The address is the file's `url`, made a full `https:` address when Contentful gives it without a scheme (`//host/path`).
 * The alt text is the asset's description, then its title. An asset with no file, or with neither, gives undefined and one
 * warning, so the page draws no picture rather than one a screen reader cannot name. The host must still be listed in
 * `pictureHosts`: the image block refuses any other.
 */
export function fromContentfulAsset(asset: unknown, warn: (message: string) => void = message => console.warn(message)): ContentPicture | undefined {
  const fields = record(record(asset)?.['fields']);
  const file = record(fields?.['file']);
  const url = typeof file?.['url'] === 'string' ? file['url'].trim() : '';
  if (url === '') {
    if (asset !== undefined && asset !== null) warn('InRegisterAi: this Contentful asset has no file address. No picture is drawn.');
    return undefined;
  }
  const alt = [fields?.['description'], fields?.['title']].find((words): words is string => typeof words === 'string' && words.trim() !== '');
  if (alt === undefined) {
    warn(`InRegisterAi: the Contentful asset at ${url} has no description or title for its alt text. No picture is drawn.`);
    return undefined;
  }
  const image = record(record(file?.['details'])?.['image']);
  const size = (value: unknown): number | undefined => (typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : undefined);
  const width = size(image?.['width']);
  const height = size(image?.['height']);
  return { src: url.startsWith('//') ? `https:${url}` : url, alt: alt.trim(), ...(width === undefined ? {} : { width }), ...(height === undefined ? {} : { height }) };
}

function record(value: unknown): Readonly<Record<string, unknown>> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Readonly<Record<string, unknown>>) : undefined;
}

/**
 * Turns a Contentful rich text document into the structured rich text the `rich-text` atom draws.
 *
 * This is an adapter, kept apart from the atom: the atom knows nothing of Contentful. It keeps paragraphs, headings,
 * bulleted and numbered lists (nested up to three deep), embedded pictures (a registered image the app names, or a
 * resolved asset on a host in `pictureHosts`, under 0031), words, bold, italic (as emphasis), links and line breaks.
 *
 * Nothing is dropped in silence. Everything else (quotes, tables, rules, embedded entries, links to entries, and marks
 * such as underline or code) is kept in the result as a `leftOut` note, in plain words, at the place it was. The atom
 * draws nothing for it, `contentProblems` reports each one by where it is, and one warning for each kind goes to `warn`.
 * Words inside a mark or a link that is left out are kept. Words inside a block that is left out are not.
 *
 * The second argument may be the `warn` function on its own, as before.
 */
export function fromContentfulRichText(document: unknown, options: ContentfulOptions | ((message: string) => void) = {}): RichText {
  const settings: ContentfulOptions = typeof options === 'function' ? { warn: options } : options;
  const warn = settings.warn ?? ((message: string) => console.warn(message));
  const said = new Set<string>();
  const note = (what: string): string => {
    if (!said.has(what)) {
      said.add(what);
      warn(`InRegisterAi: the Contentful rich text uses ${what}, which rich-text does not draw. It is marked as left out.`);
    }
    return what;
  };

  if (!isNode(document) || document.nodeType !== 'document') {
    if (document !== undefined && document !== null) warn('InRegisterAi: this is not a Contentful rich text document. Nothing is drawn.');
    return [];
  }

  const hosts = settings.pictureHosts ?? currentDefinition()?.manifest.pictureHosts ?? [];
  const reading: Reading = { note, image: settings.image, hosts, warn, said };
  const blocks: RichBlock[] = [];
  for (const block of children(document)) blocks.push(...topBlock(block, reading));
  // Contentful ends many documents with an empty paragraph. It is not drawn.
  return blocks.filter(block => !isEmptyParagraph(block));
}

interface Reading {
  readonly note: (what: string) => string;
  readonly image: ContentfulOptions['image'];
  readonly hosts: readonly string[];
  readonly warn: (message: string) => void;
  readonly said: Set<string>;
}

interface ContentfulNode {
  readonly nodeType: string;
  readonly value?: unknown;
  readonly marks?: unknown;
  readonly data?: unknown;
  readonly content?: unknown;
}

function isNode(value: unknown): value is ContentfulNode {
  return typeof value === 'object' && value !== null && typeof (value as { nodeType?: unknown }).nodeType === 'string';
}

function children(node: ContentfulNode): ContentfulNode[] {
  return Array.isArray(node.content) ? (node.content as readonly unknown[]).filter(isNode) : [];
}

function isEmptyParagraph(block: RichBlock): boolean {
  const plain = block.heading === undefined && block.item === undefined && block.image === undefined && block.picture === undefined && block.leftOut === undefined;
  return plain && !(block.parts ?? []).some(part => part.break === true || part.leftOut !== undefined || (part.text ?? '') !== '');
}

const LISTS: Readonly<Record<string, RichListKind>> = { 'unordered-list': 'bullets', 'ordered-list': 'numbered' };

/** The deepest list rich-text draws. A list inside it is drawn at this depth. */
const DEEPEST = 3;

function topBlock(block: ContentfulNode, reading: Reading): RichBlock[] {
  if (block.nodeType === 'paragraph') return [{ parts: inline(children(block), {}, reading) }];
  const heading = /^heading-([1-6])$/.exec(block.nodeType);
  if (heading !== null) {
    const level = Number(heading[1]);
    if (level === 1) once(reading, 'InRegisterAi: the Contentful rich text has a level 1 heading. The page has its own, so it is drawn at level 2.');
    return [{ heading: Math.max(2, level) as RichHeading, parts: inline(children(block), {}, reading) }];
  }
  const kind = ownValue(LISTS, block.nodeType);
  if (kind !== undefined) return list(block, kind, 1, reading);
  if (block.nodeType === 'embedded-asset-block') return [picture(block, reading)];
  return [{ leftOut: reading.note(`a "${block.nodeType}" block`) }];
}

function once(reading: Reading, message: string): void {
  if (reading.said.has(message)) return;
  reading.said.add(message);
  reading.warn(message);
}

/** A list, as one item block for each list item, with the lists inside an item one deeper. */
function list(node: ContentfulNode, kind: RichListKind, depth: number, reading: Reading): RichBlock[] {
  if (depth > DEEPEST) once(reading, `InRegisterAi: the Contentful rich text has a list more than ${DEEPEST} deep. Its items are drawn at depth ${DEEPEST}.`);
  const drawnDepth = Math.min(depth, DEEPEST) as 1 | 2 | 3;
  const blocks: RichBlock[] = [];
  for (const item of children(node)) {
    if (item.nodeType !== 'list-item') {
      blocks.push({ leftOut: reading.note(`a "${item.nodeType}" inside a list`) });
      continue;
    }
    // The paragraphs of one item are one item, with a line break between them. Lists inside it follow, one deeper.
    const parts: RichPart[] = [];
    const inside: RichBlock[] = [];
    for (const child of children(item)) {
      const innerKind = ownValue(LISTS, child.nodeType);
      if (child.nodeType === 'paragraph') {
        if (parts.length > 0) parts.push({ break: true });
        parts.push(...inline(children(child), {}, reading));
      } else if (innerKind !== undefined) inside.push(...list(child, innerKind, depth + 1, reading));
      else inside.push({ leftOut: reading.note(`a "${child.nodeType}" inside a list item`) });
    }
    blocks.push({ item: kind, ...(drawnDepth === 1 ? {} : { depth: drawnDepth }), parts }, ...inside);
  }
  return blocks;
}

/**
 * An embedded asset: a registered image when the app names one, else a content picture when the app has resolved the
 * asset and its host is listed (0031), else a note that it is left out.
 */
function picture(node: ContentfulNode, reading: Reading): RichBlock {
  const target = (node.data as { target?: unknown } | undefined)?.target;
  const name = reading.image?.(target);
  if (typeof name === 'string' && name !== '') return { image: name };
  const id = (target as { sys?: { id?: unknown } } | undefined)?.sys?.id;
  const which = typeof id === 'string' ? ` (asset ${JSON.stringify(id)})` : '';
  const resolved = typeof (target as { fields?: unknown } | undefined)?.fields === 'object';
  if (resolved) {
    let why = '';
    const found = fromContentfulAsset(target, message => (why = message));
    if (found !== undefined) {
      const problem = pictureAddressProblem(found.src, reading.hosts);
      if (problem === undefined) return { picture: found };
      return { leftOut: reading.note(`an embedded picture${which} whose address ${problem}`) };
    }
    return { leftOut: reading.note(`an embedded picture${which} that cannot be drawn: ${why.replace(/^InRegisterAi: /, '')}`) };
  }
  once(reading, 'InRegisterAi: give fromContentfulRichText an "image" option that names the registered image for each embedded picture, or resolve the asset so a picture on a host in pictureHosts can be drawn from content.');
  return { leftOut: reading.note(`an embedded picture${which} with no registered image named for it`) };
}

/** The look carried down from an enclosing link. */
interface Carried {
  readonly link?: string;
}

const KEPT_MARKS: Readonly<Record<string, keyof Pick<RichPart, 'bold' | 'emphasis'>>> = { bold: 'bold', italic: 'emphasis' };

function inline(nodes: readonly ContentfulNode[], carried: Carried, reading: Reading): RichPart[] {
  const parts: RichPart[] = [];
  for (const node of nodes) {
    if (node.nodeType === 'text') parts.push(...words(node, carried, reading));
    else if (node.nodeType === 'hyperlink') {
      const uri = (node.data as { uri?: unknown } | undefined)?.uri;
      parts.push(...inline(children(node), typeof uri === 'string' ? { link: uri } : {}, reading));
    } else {
      // A link to an entry or an asset keeps its words. Something embedded in a line has none.
      parts.push({ leftOut: reading.note(`"${node.nodeType}" in a line`) }, ...inline(children(node), carried, reading));
    }
  }
  return parts;
}

/** One text node, split at its line breaks. */
function words(node: ContentfulNode, carried: Carried, reading: Reading): RichPart[] {
  const text = typeof node.value === 'string' ? node.value : '';
  const look: { bold?: boolean; emphasis?: boolean; leftOut?: string } = {};
  const lost: string[] = [];
  for (const mark of Array.isArray(node.marks) ? (node.marks as readonly unknown[]) : []) {
    const type = (mark as { type?: unknown } | null)?.type;
    if (typeof type !== 'string') continue;
    const kept = ownValue(KEPT_MARKS, type);
    if (kept === undefined) lost.push(reading.note(`the "${type}" mark`));
    else look[kept] = true;
  }
  if (lost.length > 0) look.leftOut = lost.join(' and ');
  const parts: RichPart[] = [];
  text.split('\n').forEach((line, index) => {
    if (index > 0) parts.push({ break: true });
    if (line !== '') parts.push({ text: line, ...look, ...(carried.link === undefined ? {} : { link: carried.link }) });
  });
  return parts;
}
