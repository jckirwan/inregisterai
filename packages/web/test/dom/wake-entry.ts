/** The runtime, as `wake-in-place.test.ts` lets it in: the `ir-page` the server's drawing is in wakes where it is. */
import { definePage, definition } from '../../src/index.ts';
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import { withWakePage } from './wake-page.ts';

registerOwnBlocks();
Reflect.set(window, 'wake', (data: Record<string, unknown>) => {
  const page = document.querySelector('ir-page');
  if (page === null) throw new Error('No page to wake.');
  Object.assign(page, { definition: withWakePage(definition), data });
  definePage();
  // Values set before the element was known are its own properties, and hide the ones it answers to.
  for (const name of ['definition', 'data'] as const) {
    const value: unknown = Reflect.get(page, name);
    Reflect.deleteProperty(page, name);
    Reflect.set(page, name, value);
  }
});
