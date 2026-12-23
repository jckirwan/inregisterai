/** What `site-helpers-browser.test.ts` runs in a browser: the page's own way of running a helper. */
import { runHelper } from '../../src/helpers.ts';

(window as unknown as { runHelper: typeof runHelper }).runHelper = runHelper;
