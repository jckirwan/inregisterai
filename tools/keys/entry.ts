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
Reflect.set(window, 'ready', true);
