/** The page `field-shapes.test.ts` loads in Chromium: its one page, drawn by `drawPage` as a site draws it. */
import { defineBlocks } from '../../src/index.ts';
import { drawPage } from '../../src/render/render-page.ts';

defineBlocks();

const definition = await (await fetch('/definition.json')).json();
const host = document.createElement('div');
document.body.append(host);
drawPage(host, { page: location.pathname.slice(1), definition });
document.body.dataset.ready = 'true';
