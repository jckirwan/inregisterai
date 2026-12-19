import { isSitePath as sitePath } from '@inregister/definition/address';

/**
 * An address a link may go to: `https:`, `http:`, `mailto:`, `tel:`, a path on this site, or a place on the page.
 * Anything else, such as `javascript:`, `data:` or an address starting `//`, is refused.
 */
export function isSafeAddress(address: string): boolean {
  const trimmed = address.trim();
  // A backslash or a control character after the first slash is read by a browser as another place ("/\\other.example").
  if (trimmed.startsWith('/') && /[\\\u0000-\u001f\u007f]/.test(trimmed)) return false;
  if (!/^(?:https?:|mailto:|tel:|#|\/(?!\/))/i.test(trimmed)) return false;
  // An http or https address that carries a name or a password is how a link hides where it goes ("https://bank.example@evil.example").
  if (/^https?:/i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return parsed.username === '' && parsed.password === '';
    } catch {
      return false;
    }
  }
  return true;
}

/**
 * Says why a picture's address from content may not be drawn, or undefined when it may (record 0031). It must be a full
 * `https:` address with no name or password and no port of its own, on one of `hosts` exactly. The check holds the same
 * rule at the door (`pictureAddressProblem` in the check's pictures.ts); this holds it for content handed in while the app runs.
 */
export function pictureAddressProblem(src: string, hosts: readonly string[]): string | undefined {
  let address: URL;
  try {
    address = new URL(src.trim());
  } catch {
    return 'is not a full address';
  }
  if (address.protocol !== 'https:') return `starts with "${address.protocol}", and only https: is allowed`;
  if (address.username !== '' || address.password !== '') return 'carries a name or a password';
  if (address.port !== '') return 'names a port of its own';
  if (!hosts.includes(address.hostname)) return hosts.length === 0 ? 'is on a host, and the definition lists no picture hosts' : `is on "${address.hostname}", which the definition does not list in pictureHosts`;
  return undefined;
}

/** A path on this site, by the one rule the check also holds (`@inregister/definition/address`). Wrapped, so a release's types need no other package. */
export const isSitePath = (value: string): boolean => sitePath(value);
