/** Draws every page of the sample, and the test's own, on the "server", for `wake-in-place.test.ts`. Writes them as JSON to the file it is given. */
import '../../src/server/dom.ts';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { WebPageCard } from '../../src/definition.ts';
import { FIRST, controlsPage, withWakePage } from './wake-page.ts';

((await import(join(import.meta.dir, '..', '..', '..', '..', 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { renderPageToHtml } = await import('../../src/server/render-html.ts');
const { definition } = await import('../../src/definition.ts');

console.error = () => undefined;
const site = withWakePage(definition);
const { mocks } = loadDefinition(join(import.meta.dir, '..', '..', '..', '..', 'definition'));
const pages = Object.values(site.entries).filter((card): card is WebPageCard => card.level === 'page').map(card => {
  // The same answers for both drawings, as a site gives them.
  const data = Object.fromEntries(Object.entries(card.data ?? {}).map(([name, { call }]) => [name, mocks?.[call]]));
  return [card.name, { route: card.route, data, ...(card.name === controlsPage.name ? { content: FIRST } : {}), html: renderPageToHtml({ page: card.name, definition: site, data, ...(card.name === controlsPage.name ? { content: FIRST } : {}) }) }];
});
await Bun.write(process.argv[2] ?? '', JSON.stringify(Object.fromEntries(pages)));
