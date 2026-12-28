/** The runtime, as `early-press.test.ts` lets it in late: it takes the server's page in place, or in an `ir-page` it moved it to. */
import { defineBlocks, definePage, definition, drawPage, moveDrawnPage, overlayStack } from '../../src/index.ts';
import type { ActionRequest } from '../../src/index.ts';
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import { withTestPage } from './early-press-page.ts';

// As the file a site's `generate` writes: the blocks are known, and wake when the page is drawn.
registerOwnBlocks();
const site = withTestPage(definition);
const ran: string[] = [];
const onAction = (request: ActionRequest): void => void ran.push(request.action);

Reflect.set(window, 'test', {
  ran,
  opened: () => overlayStack().opened().map(id => id.replace(/^ir-(.*)-[0-9a-z]{11}$/, '$1')),
  define: () => defineBlocks(),
  take: (newer = false) => {
    const target = document.querySelector<HTMLElement>('[data-ir-page]');
    if (target !== null) drawPage(target, { definition: newer ? withTestPage(definition, true) : site, page: 't-page', onAction });
  },
  // A host that puts an element of its own where the server's page was, and draws there.
  replace: () => {
    const own = document.createElement('div');
    document.querySelector('[data-ir-page]')?.replaceWith(own);
    drawPage(own, { definition: site, page: 't-page', onAction });
  },
  // `guide` is the order the guide shows: the element is told what to draw only after the move.
  move: (how: 'whole' | 'apart' | 'guide') => {
    definePage();
    if (how === 'apart') Reflect.deleteProperty(Element.prototype, 'moveBefore');
    const from = document.querySelector('[data-ir-page]');
    const to = document.createElement('ir-page');
    if (from === null) return;
    to.setAttribute('page', 't-page');
    if (how !== 'guide') Object.assign(to, { definition: site });
    to.addEventListener('ir-action', event => onAction((event as CustomEvent<ActionRequest>).detail));
    from.after(to);
    moveDrawnPage(from, to);
    from.remove();
    Object.assign(to, { definition: site, data: {} });
  },
});
document.body.dataset['ready'] = 'true';
