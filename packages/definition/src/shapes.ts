/**
 * Named shapes: a short name for a shape the product's own blocks take, so a map or a call can say it gives
 * `"rich-text"` without spelling out the whole tree.
 *
 * The list is fixed by the product. A definition cannot add to it, so a name means the same thing in every definition,
 * every release and every registry. The loader turns a name into its spelled-out shape before anything else sees it,
 * so the check, `generate` and the runtime meet exactly what they would have met had the tree been written out.
 */
import type { Schema } from './types.ts';

/** A picture from content (0031): a path on this site or a full `https:` address on a listed host, its alt text, and its size when known. */
const PICTURE: Schema = {
  type: 'object',
  properties: { src: { type: 'string' }, alt: { type: 'string' }, width: { type: 'number' }, height: { type: 'number' } },
  required: ['src', 'alt'],
};

/** One part of a block of rich text: words that may be bold, have emphasis or a link, or a line break. */
const RICH_PART: Schema = {
  type: 'object',
  properties: {
    text: { type: 'string' },
    bold: { type: 'boolean' },
    emphasis: { type: 'boolean' },
    underline: { type: 'boolean' },
    strike: { type: 'boolean' },
    code: { type: 'boolean' },
    key: { type: 'boolean' },
    mark: { type: 'boolean' },
    sub: { type: 'boolean' },
    sup: { type: 'boolean' },
    wash: { type: 'string' },
    tone: { type: 'string' },
    link: { type: 'string' },
    opens: { enum: ['here', 'new'] },
    break: { type: 'boolean' },
    leftOut: { type: 'string' },
  },
  required: [],
};

/** The cells of one row of a table inside rich text, each a list of parts. */
const RICH_CELLS: Schema = { type: 'array', items: { type: 'array', items: RICH_PART } };

/** What the `rich-text` block's `value` takes: a list of blocks, each a paragraph, heading, list item, quotation, code, rule, table or picture. */
const RICH_TEXT: Schema = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      parts: { type: 'array', items: RICH_PART },
      heading: { enum: [2, 3, 4, 5, 6] },
      item: { enum: ['bullets', 'numbered'] },
      depth: { enum: [1, 2, 3] },
      image: { type: 'string' },
      picture: PICTURE,
      quote: { type: 'boolean' },
      align: { enum: ['center', 'end', 'justify'] },
      code: { type: 'string' },
      language: { enum: ['javascript', 'typescript', 'json', 'css', 'html', 'shell', 'python', 'sql'] },
      rule: { type: 'boolean' },
      table: { type: 'object', properties: { caption: { type: 'string' }, head: RICH_CELLS, rows: { type: 'array', items: RICH_CELLS } }, required: ['rows'] },
      leftOut: { type: 'string' },
    },
    required: [],
  },
};

/** Freezes a shape all the way down, so no reader can change what a name means. */
function frozen<T>(value: T): T {
  if (typeof value === 'object' && value !== null) for (const inner of Object.values(value)) frozen(inner);
  return Object.freeze(value);
}

/** Every named shape, by name. Fixed by the product. */
export const NAMED_SHAPES: Readonly<Record<string, Schema>> = frozen({ 'rich-text': structuredClone(RICH_TEXT), picture: structuredClone(PICTURE) });

/** The spelled-out shape for a name, as a fresh copy, or `undefined` when the product has no shape by that name. */
export function namedShape(name: string): Schema | undefined {
  return Object.hasOwn(NAMED_SHAPES, name) ? (structuredClone(NAMED_SHAPES[name]) as Schema) : undefined;
}
