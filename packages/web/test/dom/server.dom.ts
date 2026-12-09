/**
 * Drawing a page on a server. Run in its own process by `server.test.ts`. Prints one JSON line with what it saw.
 */
import '../../src/server/dom.ts';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
await import(join(ROOT, 'generated', 'web', 'registered.ts'));
const { renderPageToHtml } = await import('../../src/server/render-html.ts');
const { generate } = await import('../../../generate/src/index.ts');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse(generate(sample).find(file => file.path === 'web/definition.json')?.content ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };
const card = (n: number): unknown => ({ use: 'card', slots: { body: [{ use: 'text', text: { text: { $bind: `content.items.${n}` } } }] } });
const page = {
  name: 'wall-page',
  level: 'page',
  kind: 'composition',
  route: '/wall',
  purpose: 'Test page.',
  content: { key: 'wall', handedIn: true, shape: { type: 'object', properties: { title: { type: 'string' }, items: { type: 'array', items: { type: 'string' } } }, required: ['title', 'items'] } },
  composition: [
    {
      use: 'container',
      container: 'page',
      props: { max: 'xl' },
      slots: {
        body: [
          { use: 'heading', props: { rank: 1 }, text: { text: { $bind: 'content.title' } } },
          { use: 'masonry', props: { columns: '1 @3xl/page:2 @6xl/page:3', fill: 'in-turn' }, slots: { items: [card(0), card(1), card(2)] } },
        ],
      },
    },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, [page.name]: page } };
const html = renderPageToHtml({ definition: definition as never, page: 'wall-page', content: { title: 'The wall', items: ['One', 'Two', 'Three'] } });
await new Promise(resolve => setTimeout(resolve, 10));

console.log(
  JSON.stringify({
    hasTitle: html.includes('<h1') && html.includes('The wall'),
    words: ['One', 'Two', 'Three'].every(word => html.includes(word)),
    container: html.includes('container-name: page') || html.includes('container-name:page'),
    baseRule: html.includes('[data-ir-server="s1"]{grid-template-columns:repeat(1,minmax(0,1fr))}'),
    twoColumns: html.includes('@container page (min-width: 48rem){[data-ir-server="s1"]{grid-template-columns:repeat(2,minmax(0,1fr))}'),
    threeColumns: html.includes('@container page (min-width: 72rem)'),
    inTurn: html.includes('[data-ir-server="s1"]>:nth-child(3n+2){grid-column:2}'),
    noPlacement: !html.includes('grid-row:') && !html.includes('grid-auto-rows'),
  }),
);
