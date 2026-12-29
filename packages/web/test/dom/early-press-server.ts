/** What a site's server does: draws the page to HTML, and the script for its head (issue 410). Prints one JSON line. */
// First: the server's document, which the blocks need before they are loaded.
import '../../src/server/dom.ts';
import { join } from 'node:path';
import { withTestPage } from './early-press-page.ts';

const { registerOwnBlocks } = (await import(join(import.meta.dir, '..', '..', '..', '..', 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void };
registerOwnBlocks();
const { renderPageToHtml } = await import('../../src/server/render-html.ts');
const { earlyPress } = await import('../../src/server/early-press.ts');
const { definition } = await import('../../src/definition.ts');
const { drawPage } = await import('../../src/render/render-page.ts');

const site = withTestPage(definition);
const drawn = document.createElement('div');
document.body.append(drawn);
drawPage(drawn, { definition: site, page: 't-page' });
const inBrowser = drawn.innerHTML;
drawn.remove();
console.log(JSON.stringify({ html: renderPageToHtml({ definition: site, page: 't-page', partStylesheets: ['/atoms.css', '/brands.css'] }), items: renderPageToHtml({ definition: site, page: 't-items', partStylesheets: ['/atoms.css'] }), script: earlyPress({ nonce: 'n1' }), inBrowser }));
