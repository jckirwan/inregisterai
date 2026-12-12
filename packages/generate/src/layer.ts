/**
 * The cascade layer the blocks' rules sit in, on a site: the release's `blocks.css` and the brand stylesheet's classes (#78).
 *
 * A site's own styles are mostly in no layer, and a style in no layer beats every layered style, so a site's reset
 * (`button { background: transparent }`) would beat the blocks. So the blocks' declarations are `!important`, which in a layer
 * beats any style in no layer and any normal one. Custom properties are never made important, and neither are the properties
 * below: a block's code sets them on an element's own `style`, or a block's animation moves them, and an important rule would beat both.
 * No common reset or CSS framework sets them on a block's element. `display` and `order` are different: resets set them (a
 * `summary` is `list-item`, an `svg` is `block`), so they are important, and the blocks that set them on `style` (tabs,
 * the term list, the sortable list) set them important too. What was important before is kept in a first layer inside this one,
 * so it still wins (see `scopedToBlocks` in the release).
 */
export const BLOCKS_LAYER = 'inregister';

export const NOT_IMPORTANT: ReadonlySet<string> = new Set([
  'top',
  'left',
  'width',
  'translate',
  'rotate',
  'scale',
  'transform',
  'opacity',
  'transition',
  'grid-template-columns',
  'grid-row',
  'grid-column',
  'grid-auto-rows',
  'container-type',
  'container-name',
  'position-anchor',
  'anchor-name',
  'background-position-x',
]);

/** Whether a declaration of the blocks is made `!important`. */
export function madeImportant(property: string): boolean {
  return !property.startsWith('--') && !NOT_IMPORTANT.has(property);
}

/**
 * Rules written on one line each (`.ir-gap-4{gap:var(--space-4)}`), put in the blocks' layer with their declarations important.
 * For the brand stylesheet's classes, which a block's element carries beside the blocks' own.
 */
export function inBlocksLayer(rules: string): string {
  const layered = rules.replace(/\{([^{}]*)\}/g, (_, body: string) => {
    const declarations = body
      .split(';')
      .filter(one => one.trim() !== '')
      .map(one => {
        const property = one.slice(0, one.indexOf(':')).trim();
        return madeImportant(property) ? `${one}!important` : one;
      });
    return `{${declarations.join(';')}}`;
  });
  return `@layer ${BLOCKS_LAYER} {\n${layered}}\n`;
}
