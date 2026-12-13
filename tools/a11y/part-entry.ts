/**
 * The page the WCAG gate audits inside a shadow-root part (record 0051, the `part` section of `a11y.mjs`). It draws one sample
 * page, in one brand and language, inside `mountPart(host, { shadow: true })`, with the release's blocks stylesheet and the
 * site's brand stylesheet adopted there, and nothing on the page itself. `?plant` adds an image with no text inside the part:
 * the gate must find it, which proves it looks inside shadow roots.
 */
import { defineBlocks, mountPart, renderPage } from '../../packages/web/src/index.ts';

defineBlocks();
const asked = new URLSearchParams(location.search);
const route = asked.get('route') ?? '/';
const language = asked.get('lang') ?? 'en';
document.documentElement.lang = language;
const host = document.getElementById('part');
if (host === null) throw new Error('The part page has no #part element.');
host.setAttribute('data-brand', asked.get('brand') ?? 'a');
const text = (file: string): Promise<string> => fetch(file).then(answer => answer.text());
const part = mountPart(host, {
  shadow: true,
  css: text('blocks.css'),
  brands: text('brands.css'),
  draw: root => {
    renderPage(root, { route, language });
    if (asked.has('plant')) root.append(Object.assign(document.createElement('img'), { src: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' }));
  },
});
await part.ready;
document.title = `${route} in a shadow-root part`;
document.body.setAttribute('data-part-drawn', '');
