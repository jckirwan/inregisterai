/** Characters a heading may hold only to control how it breaks (word joiner, zero-width space), which a title must not carry. */
const INVISIBLE = /[⁠​﻿]/g;

/**
 * The words of a drawn page's own title: the text of its first rank 1 heading, or `undefined` when it has none yet.
 * A page's `<title>` is built from this, so each page is named by what it says it is (WCAG 2.4.2).
 */
export function pageHeading(root: ParentNode): string | undefined {
  const text = root.querySelector('h1')?.textContent?.replace(INVISIBLE, '').replace(/\s+/g, ' ').trim();
  return text === undefined || text === '' ? undefined : text;
}

/** The text for a document's `<title>`: the page's heading, then the site's name. With no heading, the site's name alone. */
export function documentTitle(heading: string | undefined, site: string): string {
  return heading === undefined ? site : `${heading} | ${site}`;
}
