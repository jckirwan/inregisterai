import type { WebCard, WebDefinition, WebPageCard } from './definition.ts';

/**
 * Small questions asked of a definition. They take the definition as an argument and load nothing,
 * so they also work on a small definition made by a test.
 */

export function isPageCard(card: WebCard): card is WebPageCard {
  return card.level === 'page';
}

/** Finds a page by its name or by its route. */
export function findPage(source: Pick<WebDefinition, 'entries'>, where: { readonly page?: string | undefined; readonly route?: string | undefined }): WebPageCard | undefined {
  const pages = Object.values(source.entries).filter(isPageCard);
  if (where.page !== undefined) return pages.find(card => card.name === where.page);
  if (where.route !== undefined) return pages.find(card => card.route === where.route);
  return undefined;
}

/** Whether a language reads right to left. */
export function isRightToLeft(source: Pick<WebDefinition, 'manifest'>, language: string): boolean {
  return source.manifest.rightToLeft.includes(language);
}
