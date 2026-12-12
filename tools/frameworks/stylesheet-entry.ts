/** The script of the stylesheet check's document (`stylesheet.ts`): define the blocks, draw each page into its element, then say so. */
import { defineBlocks, renderPage } from '../../packages/web/src/index.ts';

defineBlocks();
for (const target of document.querySelectorAll<HTMLElement>('[data-draw]')) renderPage(target, { page: target.dataset['draw'] ?? '' });
// The blocks finish drawing on the next turns (icons, measured sizes), so wait a little before the page is measured.
setTimeout(() => Reflect.set(window, 'drawn', true), 300);
