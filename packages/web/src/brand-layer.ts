/** What the copied brand stylesheet and the live one share. */

/** One selector of a block of settings: the root's own, or one brand's. The default brand's block and print's list several. */
const SELECTOR = String.raw`(?::root, :host|:root:not\(\[data-brand\]\)|:host\(:not\(\[data-brand\]\)\)|\[data-brand="[^"\n]*"\]|:host\(\[data-brand="[^"\n]*"\]\))`;
const SETTINGS = new RegExp(String.raw`^(?:${SELECTOR},\n)*${SELECTOR} \{\n[\s\S]*?\n\}$`, 'gm');

/**
 * Every block of settings in a brand sheet, moved into the `inregister` layer: a custom property the site declares under
 * the same name is then the site's, in its dark look too.
 */
export const layerRootSettings = (css: string): string => css.replace(SETTINGS, block => `@layer inregister {\n${block}\n}`);

/** Set on a constructed sheet that holds the registry's newer brand, so it is not taken for a second copy (0051). */
export const LIVE_SHEET: unique symbol = Symbol.for('inregister.live-brand') as never;

/** What runs after a brand sheet is adopted by script, which the page gives no sign of. */
export const BRAND_COPIES: unique symbol = Symbol.for('inregister.brand-copies') as never;
