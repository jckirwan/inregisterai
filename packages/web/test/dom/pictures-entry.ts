/** The page `pictures-browser.test.ts` loads in Chromium: the atoms, and one call that draws a composition with `drawPage`. */
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import { defineBlocks } from '../../src/blocks/define.ts';
import { expandCardComposition } from '../../../definition/src/shorthand.ts';
import { definition } from '../../src/definition.ts';
import { drawPage } from '../../src/render/render-page.ts';

registerOwnBlocks();
defineBlocks();

const heard: unknown[] = [];
Reflect.set(window, 'heard', heard);
/** The composition and any cards of the test's own, written in the shorthand, as a definition writes them. */
Reflect.set(window, 'put', (composition: readonly object[], entries: Record<string, object> = {}) => {
  const known = { ...definition.entries } as Record<string, unknown>;
  for (const [name, card] of Object.entries(entries)) known[name] = card;
  const long = (card: object): object => expandCardComposition(card as never, known as never) as object;
  for (const [name, card] of Object.entries(entries)) known[name] = long(card);
  const host = document.createElement('div');
  document.querySelector('main')?.replaceChildren(host);
  const page = long({ name: 'pictures', level: 'page', kind: 'composition', route: '/', purpose: 'Test page.', frame: 'plain', composition });
  drawPage(host, { definition: { ...definition, entries: { ...known, pictures: page } } as never, page: 'pictures', onAction: said => void heard.push(said) });
});
