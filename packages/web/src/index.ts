/** The public surface of `@inregister/web`, as the product's own demos use it. */
export * from './public.ts';
// `register` is not offered here on purpose. A block gets in through its card, and the generator writes the call.
export { defineBlocks } from './blocks/define.ts';
// The sample definition. Importing it also makes it the one a page is drawn from when none is handed over.
export { definition } from './definition.ts';
