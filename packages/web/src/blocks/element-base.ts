/**
 * What an element class of the runtime extends. In a browser it is `HTMLElement`. With no DOM, as when a server's bundle
 * reads a site's registrations (`web/registered.ts`), there is none, so an empty class stands in: the import does not
 * fail, and nothing is ever made from it there.
 */
export const ElementBase = (typeof HTMLElement === 'undefined' ? class {} : HTMLElement) as typeof HTMLElement;
