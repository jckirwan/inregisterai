/** The script of the stylesheet check's document (`stylesheet.ts`): define the blocks, draw each page into its element, then say so. */
import { defineBlocks, renderPage } from '../../packages/web/src/index.ts';
import { whenStill } from './still.ts';

defineBlocks();
// A part drawn inside a shadow root (`parts.ts`) has its page element there, out of reach of `document.querySelectorAll`.
const roots: ParentNode[] = [document, ...[...document.querySelectorAll('[data-part]')].flatMap(part => (part.shadowRoot === null ? [] : [part.shadowRoot]))];
for (const target of roots.flatMap(root => [...root.querySelectorAll<HTMLElement>('[data-draw]')])) renderPage(target, { page: target.dataset['draw'] ?? '' });
// The blocks finish drawing on the next turns (icons, measured sizes): the page is measured once it is still.
Reflect.set(window, 'whenStill', whenStill);
void whenStill().then(() => Reflect.set(window, 'drawn', true));
