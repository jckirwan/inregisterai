/** The runtime, as `wake-turns.test.ts` lets it in: a server's page is drawn over with `drawPage`, its atoms waking a few at a time. */
import { definition, drawPage } from '../../src/index.ts';
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import { withTurnsPages } from './turns-page.ts';

registerOwnBlocks();
const site = withTurnsPages(definition);
Reflect.set(window, 'draw', (page: string, content?: unknown) => {
  drawPage(document.querySelector('#page') as HTMLElement, { page, definition: site, content, language: 'en', inSteps: true });
});
