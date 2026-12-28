/**
 * Draws each page of the site into its own HTML file, after the bundle is built. A visitor then sees the page, with the styles
 * it uses, before any script has run (record 0144). The browser's React and the runtime take over what is there.
 *
 * It is the same `App` the browser runs, with the page inside it drawn by the product's own server drawing. A page is drawn as
 * it first looks: in the first brand and language, with its calls still on their way.
 */
// The server document is global only while the atoms are defined. Keep these three first, in this order.
import '../../packages/web/src/server/scope-open.ts';
import { definition, documentTitle, pageHeading } from '@inregister/web';
import '../../packages/web/src/server/scope-close.ts';
import { registerOwnBlocks } from '../../generated/web/registered.ts';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderToString } from 'react-dom/server';
import { Provider } from 'react-redux';
import { htmlFileFor, pageRoutes } from '../../packages/web/mock/routes.ts';
import { earlyPress } from '../../packages/web/src/server/early-press.ts';
import { firstStyles } from '../../packages/web/src/server/first-styles.ts';
import { renderPageToHtml } from '../../packages/web/src/server/render-html.ts';
import { withServerDom } from '../../packages/web/src/server/scope.ts';
import { carriedByTheSite } from './src/own-address.ts';

// Drawing follows no registry: the pages are the ones this build holds.
delete process.env['INREGISTER_URL'];
const { App } = await import('./src/App.tsx');
const { HOME_TITLE, SITE } = await import('./src/PageView.tsx');
const { store } = await import('./src/store.ts');
registerOwnBlocks();

/**
 * Atoms that draw themselves a second time, beside what is there, when they wake on a page a server drew. A page that holds one
 * is sent empty and drawn in the browser, as every page was before. Take an atom out once it takes over what a server drew.
 */
const DRAWN_TWICE = /<ir-(?:disclosure|select|option|suggestions)[\s>]/;

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url));
const shell = readFileSync(here('./dist/index.html'), 'utf8');
const carried = readdirSync(here('./dist/assets/files'));
const text = (words: string): string => words.replace(/[&<>]/g, char => `&#${char.charCodeAt(0)};`);

const LINK = /<link\b[^>]*href="(\/static\/[^"]+\.css)"[^>]*>/;
const TITLE = /<title>[^<]*<\/title>/;
const href = LINK.exec(shell)?.[1];
if (href === undefined || !shell.includes('<div id="root"></div>') || !TITLE.test(shell)) throw new Error('dist/index.html is not the empty page the bundler writes.');
const css = readFileSync(here(`./dist${href}`), 'utf8');

let drawn = 0;
for (const route of pageRoutes()) {
  const file = here(`./dist/${htmlFileFor(route)}`);
  const page = carriedByTheSite(renderPageToHtml({ definition, route, language: 'en' }), definition.fonts?.base ?? '', carried);
  const heading = withServerDom(() => pageHeading(Object.assign(document.createElement('div'), { innerHTML: page })));
  const title = `<title>${text(route === '/' ? HOME_TITLE : documentTitle(heading, SITE))}</title>`;
  mkdirSync(dirname(file), { recursive: true });
  if (DRAWN_TWICE.test(page)) {
    writeFileSync(file, shell.replace(TITLE, () => title));
    console.log(`${route} is left to the browser: it holds an atom that does not take over what a server drew.`);
    continue;
  }
  const html = renderToString(
    <Provider store={store}>
      <App built={{ route, html: page }} />
    </Provider>,
  );
  const { tags } = firstStyles({ html, sheets: [{ href, css }], brand: 'a' });
  // Each is put in by a function, since a `$` in a page's words or styles would mean something in a plain replacement.
  const written = shell
    .replace(TITLE, () => title)
    .replace(LINK, () => `${tags}${earlyPress()}`)
    .replace('<div id="root"></div>', () => `<div id="root">${html}</div>`);
  writeFileSync(file, written);
  drawn += 1;
}
console.log(`Drew ${drawn} of ${pageRoutes().length} pages into dist/.`);
process.exit(0);
