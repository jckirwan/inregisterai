/**
 * A path on this site: one `/` first (not `//`), then no backslash, space or control character, which a browser reads as
 * another place or strips out ("/\\other.example", "/\t/other.example"). The one rule, held by the check at the door
 * (`path` format) and by the page drawer's helpers while the app runs.
 */
export const isSitePath = (value: string): boolean => /^\/(?![/\\])[^\s\\\u0000-\u001f\u007f]*$/.test(value);
