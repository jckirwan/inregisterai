import { ownValue } from '../own.ts';
import type { WebFonts } from '../definition.ts';

const escape = (text: string): string => text.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);

/** The origin of an absolute address, or undefined for a relative one or one on the page's own origin. */
function foreignOrigin(base: string, pageOrigin: string | undefined): string | undefined {
  if (!/^https?:\/\//i.test(base)) return undefined;
  try {
    const origin = new URL(base).origin;
    return origin === pageOrigin ? undefined : origin;
  } catch {
    return undefined;
  }
}

/**
 * The tags a page's head carries so the browser fetches a brand's first fonts before it parses the stylesheet:
 * a preload for each address in `fonts.preload[brand]` (at most two), and a preconnect first when the files live on
 * another origin. Gives an empty text for a bundle written before fonts, or a brand with none.
 * Put these before the stylesheet.
 */
export function fontHeadTags(fonts: WebFonts | undefined, brand: string, pageOrigin?: string): string {
  const urls = ownValue(fonts?.preload, brand) ?? [];
  if (fonts === undefined || urls.length === 0) return '';
  const origin = foreignOrigin(fonts.base, pageOrigin);
  const tags = origin === undefined ? [] : [`<link rel="preconnect" href="${escape(origin)}" crossorigin>`];
  for (const url of urls) tags.push(`<link rel="preload" href="${escape(url)}" as="font" type="font/woff2" crossorigin>`);
  return tags.join('\n');
}
