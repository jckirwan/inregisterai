/** The page `miss-tables.test.ts` loads in Chromium: the sample definition, and the cards a test adds to it. */
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import { defineBlocks } from '../../src/blocks/define.ts';
import { definition } from '../../src/definition.ts';
import { drawPage } from '../../src/render/render-page.ts';

registerOwnBlocks();
defineBlocks();

const heard: unknown[] = [];
(window as unknown as { heard: unknown[] }).heard = heard;

/** Draws these nodes as a page of their own, with these cards added to the definition. Both are written as the definition holds them. */
(window as unknown as { draw: (composition: readonly object[], entries: object, brand?: string) => void }).draw = (composition, entries) => {
  const page = { name: 'miss-tables-page', level: 'page', kind: 'composition', route: '/miss-tables', purpose: 'Test page.', frame: 'plain', composition };
  drawPage(document.querySelector('main') as HTMLElement, { definition: { ...definition, entries: { ...definition.entries, ...entries, 'miss-tables-page': page } } as never, page: 'miss-tables-page', language: 'en' });
};
document.body.dataset.ready = 'true';
