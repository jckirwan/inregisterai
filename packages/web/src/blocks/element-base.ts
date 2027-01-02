import { serverNote } from '../server/site-copy.ts';

/**
 * What an element class of the runtime extends. In a browser it is `HTMLElement`. With no DOM, as when a server's bundle
 * reads a site's registrations (`web/registered.ts`), there is none, so an empty class stands in: the import does not
 * fail, and nothing is ever made from it there. Where a release's server drawing has loaded first, its document's element is
 * the one, so that drawing can draw a site's own atoms too (#557).
 */
export const ElementBase = (typeof HTMLElement === 'undefined' ? (serverNote()?.HTMLElement ?? class {}) : HTMLElement) as typeof HTMLElement;
