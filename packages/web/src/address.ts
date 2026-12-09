/**
 * An address a link may go to: `https:`, `http:`, `mailto:`, `tel:`, a path on this site, or a place on the page.
 * Anything else, such as `javascript:`, `data:` or an address starting `//`, is refused.
 */
export function isSafeAddress(address: string): boolean {
  return /^(?:https?:|mailto:|tel:|#|\/(?!\/))/i.test(address.trim());
}
