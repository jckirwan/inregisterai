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

/** The cards a page reaches, its own first, in the order they are met. A name with no card is left out. */
export function cardsReached(source: Pick<WebDefinition, 'entries'>, start: WebCard): WebCard[] {
  const seen = new Set<string>([start.name]);
  const order: WebCard[] = [start];
  for (let at = 0; at < order.length; at += 1) {
    const uses = new Set<string>();
    walk(order[at]?.composition ?? [], uses, new Set());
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
  const cards = cardsReached(source, page);
  const words = new Set<string>();
  for (const card of cards) walk(card.composition ?? [], new Set(), words);
  const spoken = ownValue(source.words, language) ?? {};
  const slices = Object.fromEntries(stateReads(page).map(path => path.split('.')[0] ?? '').map(name => [name, ownValue(source.contract.state, name)]));
  return JSON.stringify({
    cards: cards.slice().sort((a, b) => a.name.localeCompare(b.name)),
    words: Object.fromEntries([...words].sort().map(key => [key, ownValue(spoken, key)])),
    content: page.content === undefined ? undefined : ownValue(ownValue(source.content, page.content.key), language),
    manifest: { defaultLanguage: source.manifest.defaultLanguage, rightToLeft: source.manifest.rightToLeft, brands: source.manifest.brands },
    // Icons are drawn from the bundle, so a live change to one redraws the open pages. A bundle with none leaves this out.
    icons: source.icons,
    // Images are drawn from the bundle too, and their alt text is shared words, so a swapped logo or a changed alt redraws open pages.
    images: source.images,
    imageWords: Object.fromEntries(Object.values(source.images?.items ?? {}).flatMap(image => (image.alt === undefined ? [] : [[image.alt, ownValue(spoken, image.alt)] as const]))),
    slices,
  });
}

/**
 * Why a definition from outside (a registry, storage) cannot be drawn, in one plain sentence, or `undefined` when it can.
 * A site asks this before it swaps to one, so a bad definition never reaches a page: it checks the parts a drawing reads
 * are there, and that every block or composition a card uses has a card in the shared list.
 */
export function whyNotDrawable(value: unknown): string | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return 'the definition is not an object';
  const source = value as Partial<WebDefinition>;
  for (const part of ['manifest', 'entries', 'words', 'content', 'contract'] as const) {
    const held = source[part];
    if (typeof held !== 'object' || held === null) return `the definition has no "${part}"`;
  }
  const entries = source.entries as WebDefinition['entries'];
  const missing = new Set<string>();
  for (const card of Object.values(entries)) {
    // Only the nodes of the composition tree: a `use` elsewhere (a behaviour's, say) names something other than a card.
    const visit = (nodes: unknown): void => {
      if (!Array.isArray(nodes)) return;
      for (const node of nodes as Array<{ use?: unknown; slots?: Record<string, unknown>; otherwise?: unknown }>) {
        if (typeof node !== 'object' || node === null) continue;
        if (typeof node.use === 'string' && ownValue(entries, node.use) === undefined) missing.add(node.use);
        for (const list of Object.values(node.slots ?? {})) visit(list);
        visit(node.otherwise);
      }
    };
    visit(card?.composition);
  }
  if (missing.size === 0) return undefined;
  const named = [...missing].slice(0, 5).map(name => `"${name}"`).join(', ');
  return `the shared list has no entry named ${named}${missing.size > 5 ? ` and ${missing.size - 5} more` : ''}`;
}
