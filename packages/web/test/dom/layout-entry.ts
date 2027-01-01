/** The page the layout browser tests load in Chromium: draws one page of a definition the test sends, as a site does. */
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import { defineBlocks } from '../../src/blocks/define.ts';
import { drawPage } from '../../src/render/render-page.ts';

registerOwnBlocks();
defineBlocks();

(window as unknown as { draw: (definition: never) => void }).draw = definition => {
  drawPage(document.querySelector('main') as HTMLElement, { definition, page: 'layout-page', language: 'en' });
};
document.body.dataset.ready = 'true';
