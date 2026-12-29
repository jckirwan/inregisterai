import type { WebDefinition } from '@inregister/web';

/**
 * A registry writes the address of each font and picture file on its own origin, so that any site can load it. This site
 * carries the files it was built with, each named by the hash of its bytes, so it asks itself for those. A file registered
 * after the build is not among them, and keeps the registry's address.
 */
export function carriedByTheSite(text: string, registry: string, carried: readonly string[]): string {
  if (registry === '') return text;
  const files = new Set(carried);
  const start = `${registry}/assets/files/`;
  return text
    .split(start)
    .map((part, at) => (at === 0 ? part : `${files.has(/^[0-9a-f]{64}\.[a-z0-9]+/.exec(part)?.[0] ?? '') ? '/assets/files/' : start}${part}`))
    .join('');
}

/**
 * A short name for a brand stylesheet, which one that looks different all but never has: its length and a sum of its characters
 * (FNV-1a). The sheet's own mark (0051) is left out, since it is worked out before the files' addresses are made the site's own.
 */
export function nameOfBrands(css: string): string {
  const text = css.replace(/--ir-brands:[^;]*;/, '');
  let sum = 0x811c9dc5;
  for (let at = 0; at < text.length; at += 1) sum = Math.imul(sum ^ text.charCodeAt(at), 0x01000193);
  return `${text.length}-${(sum >>> 0).toString(36)}`;
}

/** The same definition, with its pictures' addresses put through `address`. Nothing else in it is changed. */
export function withPictures(definition: WebDefinition, address: (url: string) => string): WebDefinition {
  if (definition.images === undefined) return definition;
  return { ...definition, images: JSON.parse(address(JSON.stringify(definition.images))) as NonNullable<WebDefinition['images']> };
}
