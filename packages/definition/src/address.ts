/**
 * A path on this site: one `/` first (not `//`), then no backslash, space or control character, which a browser reads as
 * another place or strips out ("/\\other.example", "/\t/other.example"). The one rule, held by the check at the door
 * (`path` format) and by the page drawer's helpers while the app runs.
 */
export const isSitePath = (value: string): boolean => /^\/(?![/\\])[^\s\\\u0000-\u001f\u007f]*$/.test(value);

/** How one field of a slice is written in the page's address (0073). */
export interface AddressField {
  readonly field: string;
  /** The name in the address, such as `q`. */
  readonly name: string;
  /** What a yes or no field reads and writes. */
  readonly yes: string;
  readonly no: string;
}

/** A slice's `address`, with the short form (a name alone) written out. Anything not well formed is left out: the check names it. */
export function addressFields(address: unknown): AddressField[] {
  if (typeof address !== 'object' || address === null || Array.isArray(address)) return [];
  return Object.entries(address as Record<string, unknown>).flatMap(([field, written]): AddressField[] => {
    const long = typeof written === 'string' ? { name: written } : typeof written === 'object' && written !== null ? (written as { name?: unknown; yes?: unknown; no?: unknown }) : {};
    if (typeof long.name !== 'string' || long.name === '') return [];
    const word = (given: unknown, otherwise: string): string => (typeof given === 'string' && given !== '' ? given : otherwise);
    return [{ field, name: long.name, yes: word('yes' in long ? long.yes : undefined, '1'), no: word('no' in long ? long.no : undefined, '0') }];
  });
}
