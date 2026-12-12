import type { ContentPicture } from '../blocks/image.ts';
import type { RichPart, RichParagraph, RichText } from '../blocks/rich-text.ts';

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
 * This is an adapter, kept apart from the atom: the atom knows nothing of Contentful. It keeps paragraphs,
 * words, bold, italic (as emphasis), links and line breaks. Everything else (headings, lists, quotes, tables,
 * embedded entries and assets, and marks such as underline or code) is dropped with one warning on the console
 * for each kind of thing dropped, so the person reading the console knows what the content used that the atom does not draw.
 * Words inside a dropped mark are kept. Words inside a dropped block are not.
 */
export function fromContentfulRichText(document: unknown, warn: (message: string) => void = message => console.warn(message)): RichText {
  const dropped = new Set<string>();
  const drop = (what: string): void => {
    if (dropped.has(what)) return;
    dropped.add(what);
    warn(`InRegisterAi: the Contentful rich text uses ${what}, which rich-text does not draw. It was left out.`);
  };

  if (!isNode(document) || document.nodeType !== 'document') {
    if (document !== undefined && document !== null) warn('InRegisterAi: this is not a Contentful rich text document. Nothing is drawn.');
    return [];
  }

  const paragraphs: RichParagraph[] = [];
  for (const block of children(document)) {
    if (block.nodeType === 'paragraph') paragraphs.push({ parts: inline(children(block), {}, drop) });
    else drop(`a "${block.nodeType}" block`);
  }
  // Contentful ends many documents with an empty paragraph. It is not drawn.
  return paragraphs.filter(paragraph => paragraph.parts.some(part => part.break === true || (part.text ?? '') !== ''));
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

/** The look carried down from an enclosing link. */
interface Carried {
  readonly link?: string;
}

const KEPT_MARKS: Readonly<Record<string, keyof Pick<RichPart, 'bold' | 'emphasis'>>> = { bold: 'bold', italic: 'emphasis' };

function inline(nodes: readonly ContentfulNode[], carried: Carried, drop: (what: string) => void): RichPart[] {
  const parts: RichPart[] = [];
  for (const node of nodes) {
    if (node.nodeType === 'text') parts.push(...words(node, carried, drop));
    else if (node.nodeType === 'hyperlink') {
      const uri = (node.data as { uri?: unknown } | undefined)?.uri;
      parts.push(...inline(children(node), typeof uri === 'string' ? { link: uri } : {}, drop));
    } else drop(`"${node.nodeType}"`);
  }
  return parts;
}

/** One text node, split at its line breaks. */
function words(node: ContentfulNode, carried: Carried, drop: (what: string) => void): RichPart[] {
  const text = typeof node.value === 'string' ? node.value : '';
  const look: { bold?: boolean; emphasis?: boolean } = {};
  for (const mark of Array.isArray(node.marks) ? (node.marks as readonly unknown[]) : []) {
    const type = (mark as { type?: unknown } | null)?.type;
    if (typeof type !== 'string') continue;
    const kept = KEPT_MARKS[type];
    if (kept === undefined) drop(`the "${type}" mark`);
    else look[kept] = true;
  }
  const parts: RichPart[] = [];
  text.split('\n').forEach((line, index) => {
    if (index > 0) parts.push({ break: true });
    if (line !== '') parts.push({ text: line, ...look, ...(carried.link === undefined ? {} : { link: carried.link }) });
  });
  return parts;
}
