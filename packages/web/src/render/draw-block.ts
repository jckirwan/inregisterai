/**
 * Draws one composition into an element, or takes over the one a server drew there (0149). For a page that is the site's own,
 * such as a post with a few blocks in its words. A page of the definition is drawn with `drawPage`.
 */
import { defaultDefinition } from '../defaults.ts';
import type { WebDefinition } from '../definition.ts';
import { blockAsPage, blockProblems, isBlockId } from './block-page.ts';
import type { GivenBlock } from './block-page.ts';
import { drawPage } from './render-page.ts';
import type { RenderPageOptions } from './render-page.ts';

/** What a block is drawn with, beside its values: the same for every block of a post. */
export type BlockSettings = Pick<RenderPageOptions, 'language' | 'region' | 'onAction' | 'definition' | 'overlays' | 'inSteps'>;

export interface BlockOnPage extends GivenBlock {
  /**
   * The block's id, once on the page, such as `post-7-2`: a lower-case letter, then letters, digits and `-`. Every id made for the
   * block starts from it. Give the browser the one the server was given.
   */
  readonly id: string;
}

export type DrawBlockOptions = BlockOnPage & BlockSettings;

/** Where a drawn block says its id, on its root. */
export const BLOCK = 'data-ir-block';

/** The options the page drawer takes for a block. What does not fit its card is said on the console, and it is still drawn. */
export function pageOptions(source: WebDefinition, { id, block, props, text, slots, ...settings }: DrawBlockOptions): RenderPageOptions {
  if (!isBlockId(id)) throw new Error('A block needs an id of its own on the page: a lower-case letter, then letters, digits and "-", at most 64.');
  const given: GivenBlock = { block, ...(props === undefined ? {} : { props }), ...(text === undefined ? {} : { text }), ...(slots === undefined ? {} : { slots }) };
  const page = blockAsPage(source, given);
  for (const { at, problem } of blockProblems(source, given)) console.error(`InRegisterAi: the block "${block}" (${id})${at === '' ? '' : `: ${at}`} ${problem}.`);
  return { ...settings, ...page, at: id };
}

/**
 * Draws a block into `target`. Over the HTML `renderBlockToHtml` made with the same values, it keeps every atom's element. Called
 * again with other values or another definition, only what now reads differently changes. A composition reads no shared state,
 * so there is nothing else to keep it up to date with.
 */
export function drawBlock(target: HTMLElement, options: DrawBlockOptions): void {
  drawPage(target, pageOptions(options.definition ?? defaultDefinition(), options));
  if (target.getAttribute(BLOCK) !== options.id) target.setAttribute(BLOCK, options.id);
}

/**
 * Draws many blocks of one page, each into the element with its id in `data-ir-block`. They share what is in `settings`, so one
 * contract layer's `run` answers every one. A block that cannot be drawn is said, and the others are drawn.
 */
export function drawBlocks(blocks: readonly BlockOnPage[], settings: BlockSettings = {}, root: ParentNode = document): void {
  const targets = new Map([...root.querySelectorAll<HTMLElement>(`[${BLOCK}]`)].reverse().map(one => [one.getAttribute(BLOCK), one]));
  const drawn = new Set<string>();
  for (const one of blocks) {
    const target = targets.get(one.id);
    try {
      if (target === undefined) throw new Error(`InRegisterAi: no element on the page has ${BLOCK}="${one.id}", so that block is not drawn.`);
      if (drawn.has(one.id)) throw new Error(`InRegisterAi: two blocks have the id "${one.id}". The second is not drawn.`);
      drawn.add(one.id);
      drawBlock(target, { ...settings, ...one });
    } catch (error) {
      console.error(error);
    }
  }
}
