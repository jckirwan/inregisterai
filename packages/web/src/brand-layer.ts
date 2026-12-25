/** What the copied brand stylesheet and the live one share. */

/**
 * The settings a brand sheet puts at `:root, :host`, moved into the `inregister` layer: a custom property the site declares
 * under the same name is then the site's.
 */
export const layerRootSettings = (css: string): string => css.replace(/^:root, :host \{\n[\s\S]*?\n\}$/m, block => `@layer inregister {\n${block}\n}`);

/** Set on a constructed sheet that holds the registry's newer brand, so it is not taken for a second copy (0051). */
export const LIVE_SHEET: unique symbol = Symbol.for('inregister.live-brand') as never;
