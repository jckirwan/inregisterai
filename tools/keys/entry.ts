/** The page the keyboard check loads in a real browser: the blocks, and a way to draw one test page by its card. */
import { defineBlocks } from '../../packages/web/src/index.ts';
import { definition } from '../../packages/web/src/definition.ts';
import { drawPage } from '../../packages/web/src/render/render-page.ts';

defineBlocks();
Reflect.set(window, 'mountPage', (page: { name: string }) => {
  const host = document.createElement('div');
  document.body.replaceChildren(host);
  drawPage(host, { definition: { ...definition, entries: { ...definition.entries, [page.name]: page } } as never, page: page.name });
});
// Draws a second page into its own host beside the first, so a test can take that host out of the page whole.
Reflect.set(window, 'mountBeside', (page: { name: string }, id: string) => {
  const host = document.createElement('div');
  host.id = id;
  document.body.append(host);
  drawPage(host, { definition: { ...definition, entries: { ...definition.entries, [page.name]: page } } as never, page: page.name });
});
Reflect.set(window, 'ready', true);
