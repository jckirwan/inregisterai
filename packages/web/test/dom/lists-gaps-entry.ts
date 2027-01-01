/** The page `lists-gaps.test.ts` loads in Chromium: the sample definition and the cards handed to it, drawn as a page. */
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import { defineBlocks } from '../../src/blocks/define.ts';
import { definition } from '../../src/definition.ts';
import { drawPage } from '../../src/render/render-page.ts';

registerOwnBlocks();
defineBlocks();

/** What the atoms raised, in order. */
const said: [string, unknown][] = [];
for (const type of ['rename', 'tick', 'select']) {
  document.addEventListener(type, event => {
    const detail = (event as CustomEvent).detail as unknown;
    if (detail !== null && typeof detail === 'object') said.push([type, detail]);
  }, true);
}
Object.assign(window, {
  said,
  draw: (composition: readonly object[], cards: Readonly<Record<string, unknown>>) => {
    const page = { name: 'lists-gaps-page', level: 'page', kind: 'composition', route: '/lists-gaps', purpose: 'Test page.', frame: 'plain', composition };
    drawPage(document.querySelector('main') as HTMLElement, { definition: { ...definition, entries: { ...definition.entries, ...cards, 'lists-gaps-page': page } } as never, page: 'lists-gaps-page', language: 'en' });
  },
});
document.body.dataset.ready = 'true';
