import { ownValue } from '../own.ts';
import type { WebCard, WebDefinition } from '../definition.ts';
import { findPage } from '../lookup.ts';
import { stateReads } from './render-page.ts';

/**
 * What a page is drawn from, so an app can tell a change that matters to one page from a change that does not.
 *
 * `pageFingerprint` is a text. Two definitions give the same text for a page and a language when the page would be drawn
 * the same from either. It holds the page's own card, every card it reaches (the composites and blocks it names, and
 * the ones they name in turn), the words those cards ask for in the language, the page's content for that language,
 * the brand list and the parts of the manifest a drawing reads.
 */

/** Every card name a value uses, and every word key it asks for, found by walking it. */
function walk(value: unknown, uses: Set<string>, words: Set<string>): void {
  if (Array.isArray(value)) {
    for (const item of value) walk(item, uses, words);
    return;
  }
  if (typeof value !== 'object' || value === null) return;
  for (const [key, inner] of Object.entries(value)) {
    if (key === 'use' && typeof inner === 'string') uses.add(inner);
    else if (key === '$word' && typeof inner === 'string') words.add(inner);
    else walk(inner, uses, words);
  }
}

/** The cards a page reaches, its own first, in the order they are met. A name with no card is left out. The words they ask for go in `words`. */
export function cardsReached(source: Pick<WebDefinition, 'entries'>, start: WebCard, words = new Set<string>()): WebCard[] {
  const seen = new Set<string>([start.name]);
  const order: WebCard[] = [start];
  for (let at = 0; at < order.length; at += 1) {
    const uses = new Set<string>();
    walk(order[at]?.composition ?? [], uses, words);
    for (const name of uses) {
      const card = ownValue(source.entries, name);
      if (card === undefined || seen.has(name)) continue;
      seen.add(name);
      order.push(card);
    }
  }
  return order;
}

/** The text that says what a page is drawn from, or `undefined` when the definition has no such page. */
export function pageFingerprint(
  source: WebDefinition,
  where: { readonly page?: string | undefined; readonly route?: string | undefined; readonly language?: string | undefined },
): string | undefined {
  const page = findPage(source, where);
  if (page === undefined) return undefined;
  const language = where.language ?? source.manifest.defaultLanguage;
  const words = new Set<string>();
  const cards = cardsReached(source, page, words);
  const spoken = ownValue(source.words, language) ?? {};
  const slices = Object.fromEntries(stateReads(page).map(path => path.split('.')[0] ?? '').map(name => [name, ownValue(source.contract.state, name)]));
  return JSON.stringify({
    // By the letters alone: any fixed order will do, and a language's own order takes a slow phone 25 ms to load.
    cards: cards.slice().sort((a, b) => (a.name < b.name ? -1 : 1)),
    words: Object.fromEntries([...words].sort().map(key => [key, ownValue(spoken, key)])),
    // What a press is told when a constraint is not met (0125). No card asks for these by key.
    constraintWords: Object.entries(spoken).filter(([key]) => key.startsWith('constraint.')),
    content: page.content === undefined ? undefined : ownValue(ownValue(source.content, page.content.key), language),
    manifest: { defaultLanguage: source.manifest.defaultLanguage, defaultRegion: source.manifest.defaultRegion, rightToLeft: source.manifest.rightToLeft, brands: source.manifest.brands, screens: source.manifest.screens },
    // Icons are drawn from the bundle, so a live change to one redraws the open pages. A bundle with none leaves this out.
    icons: source.icons,
    // Images are drawn from the bundle too, and their alt text is shared words, so a swapped logo or a changed alt redraws open pages.
    images: source.images,
    imageWords: Object.fromEntries(Object.values(source.images?.items ?? {}).flatMap(image => (image.alt === undefined ? [] : [[image.alt, ownValue(spoken, image.alt)] as const]))),
    slices,
  });
}

// In a file of its own, which loads no block, so a server asks it too (0085).
export { whyNotDrawable } from './drawable.ts';
