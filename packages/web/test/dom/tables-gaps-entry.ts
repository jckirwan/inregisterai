/** The page `tables-gaps.test.ts` loads in Chromium: the whole sample definition, for each test to draw blocks from. */
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import { defineBlocks } from '../../src/blocks/define.ts';
import { definition } from '../../src/definition.ts';
import { drawPage } from '../../src/render/render-page.ts';

registerOwnBlocks();
defineBlocks();

/** Draws these nodes as a page of their own. A node is written as the definition holds it, after the shorthand is read. */
(window as unknown as { draw: (composition: readonly object[]) => void }).draw = composition => {
  const page = { name: 'tables-gaps-page', level: 'page', kind: 'composition', route: '/tables-gaps', purpose: 'Test page.', frame: 'plain', composition };
  drawPage(document.querySelector('main') as HTMLElement, { definition: { ...definition, entries: { ...definition.entries, 'tables-gaps-page': page } } as never, page: 'tables-gaps-page', language: 'en' });
};
document.body.dataset.ready = 'true';
