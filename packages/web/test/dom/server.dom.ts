/**
 * Drawing a page on a server. Run in its own process by `server.test.ts`. Prints one JSON line with what it saw.
 */
import '../../src/server/dom.ts';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { renderPageToHtml } = await import('../../src/server/render-html.ts');
const { generate } = await import('../../../generate/src/index.ts');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse(generate(sample).find(file => file.path === 'web/definition.json')?.content as string ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };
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
// Nothing is laid out on a server, so columns that follow a container have nothing to say about one there (issue 409).
const warned: string[] = [];
const warn = console.warn;
console.warn = (...said: unknown[]) => void warned.push(said.join(' '));
const columnsPage = { name: 'columns-page', level: 'page', kind: 'composition', route: '/columns', purpose: 'Test page.', composition: [{ use: 'columns', props: { columns: '1 @md:2' }, slots: { items: [{ use: 'divider' }] } }, { use: 'container', container: true, slots: { body: [{ use: 'columns', props: { columns: '1 @md:2' }, slots: { items: [{ use: 'divider' }] } }] } }] };
const columnsHtml = renderPageToHtml({ definition: { ...bundle, entries: { ...bundle.entries, [columnsPage.name]: columnsPage } } as never, page: 'columns-page' });
console.warn = warn;
const html = renderPageToHtml({ definition: definition as never, page: 'wall-page', content: { title: 'The wall', items: ['One', 'Two', 'Three'] } });
await new Promise(resolve => setTimeout(resolve, 10));

// A page is drawn with the icons of the definition handed to it, even when none was set with useDefinition.
const { useDefinition } = await import('../../src/defaults.ts');
const { definition: sampleBundle } = await import('../../src/definition.ts');
useDefinition({ ...sampleBundle, icons: undefined } as never);
const iconPage = { name: 'icon-page', level: 'page', kind: 'composition', route: '/icon', purpose: 'Test page.', composition: [{ use: 'icon', props: { name: 'x' } }] };
const iconBundle = { ...bundle, entries: { ...bundle.entries, [iconPage.name]: iconPage }, icons: { base: 'lucide', brands: {}, sets: { lucide: { style: 'line', viewBox: '0 0 24 24', flip: [], icons: { x: [['path', { d: 'M1 2h3' }]] } } } } };
const iconHtml = renderPageToHtml({ definition: iconBundle as never, page: 'icon-page' });

// A part (0051): in the light DOM by default, and as declarative shadow DOM with a link to each sheet when they are named.
const partPage = { name: 'part-page', level: 'page', kind: 'composition', route: '/part', purpose: 'Test page.', composition: [{ use: 'heading', props: { rank: 1 }, text: { text: { $bind: 'content.title' } } }, { use: 'stack', part: true, slots: { items: [{ use: 'text', text: { text: { $bind: 'content.title' } } }] } }] };
const partBundle = { ...bundle, entries: { ...bundle.entries, [partPage.name]: partPage } };
const lightPart = renderPageToHtml({ definition: partBundle as never, page: 'part-page', content: { title: 'Inside' } });
const shadowPart = renderPageToHtml({ definition: partBundle as never, page: 'part-page', content: { title: 'Inside' }, partStylesheets: ['/r/blocks.css', '/r/brands.css'] });
const template = /<div data-ir-part="" style="display: contents;" data-ir-made="\d+"><template shadowrootmode="open"><link rel="stylesheet" href="\/r\/blocks.css"><link rel="stylesheet" href="\/r\/brands.css"><ir-stack[^]*Inside[^]*<\/ir-stack><\/template><\/div>/;

// A server is given the address (0073): the fields the page keeps there are in the first HTML.
const filters = { purpose: 'What the list is narrowed by.', shape: { type: 'object', properties: { query: { type: 'string' } } }, initial: { query: '' }, address: { query: 'q' } };
const listPage = { name: 'list-page', level: 'page', kind: 'composition', route: '/list', purpose: 'Test page.', address: ['list'], composition: [{ use: 'text', text: { text: { $bind: 'state.list.query' } } }] };
const listBundle = { ...bundle, contract: { ...(bundle['contract'] as Record<string, unknown>), state: { list: filters } }, entries: { ...bundle.entries, [listPage.name]: listPage } };
const filtered = renderPageToHtml({ definition: listBundle as never, page: 'list-page', address: '?q=sea+view' });
const unfiltered = renderPageToHtml({ definition: listBundle as never, page: 'list-page' });

// A label inside its field is drawn raised over words the server knows (issue 375).
const namePage = { name: 'name-page', level: 'page', kind: 'composition', route: '/name', purpose: 'Test page.', composition: [{ use: 'text-field', props: { name: 'name', labelplace: 'inside', value: { $bind: 'content.title' } }, text: { label: 'Name' } }] };
const nameHtml = renderPageToHtml({ definition: { ...bundle, entries: { ...bundle.entries, [namePage.name]: namePage } } as never, page: 'name-page', content: { title: 'Ada' } });

// A secret is in no part of the HTML, whatever its control made of it (issue 434). Each field is given its own words, so one that
// is still there is named.
const field = (name: string, props: object, text: object = { label: 'Field' }): object => ({ use: 'text-field', props: { name, ...props }, text });
const secretPage = {
  name: 'secret-page',
  level: 'page',
  kind: 'composition',
  route: '/secret',
  purpose: 'Test page.',
  composition: [
    field('password', { kind: 'password', value: 'hush-password' }),
    // An input drops a line break, so what it holds is not what its atom was given.
    field('newline', { kind: 'password', value: 'hush-newline\n' }),
    field('unlabelled', { kind: 'password', value: 'hush-unlabelled' }, {}),
    field('empty', { kind: 'password', value: '\n' }),
    field('code', { autocomplete: 'one-time-code', value: 'hush-code' }),
    field('current', { autocomplete: 'current-password', value: 'hush-current\n' }),
    field('next', { autocomplete: 'section-a new-password', value: 'hush-next' }),
    field('card', { autocomplete: 'billing cc-number', value: 'hush-card' }),
    field('csc', { autocomplete: 'CC-CSC', value: 'hush-csc' }),
    field('expiry', { autocomplete: 'cc-exp', value: 'hush-expiry' }),
    field('plain', { autocomplete: 'email', value: 'shown@site.example' }),
  ],
};
const secretHtml = renderPageToHtml({ definition: { ...bundle, entries: { ...bundle.entries, [secretPage.name]: secretPage } } as never, page: 'secret-page' });
const fieldsWithValue = [...secretHtml.matchAll(/<ir-text-field [^>]*>/g)].filter(([tag]) => / value="/.test(tag)).map(([tag]) => / name="([^"]*)"/.exec(tag)?.[1]);

console.log(
  JSON.stringify({
    secretsLeft: secretHtml.match(/hush-[a-z]+/g) ?? [],
    secretFields: secretHtml.split('<ir-text-field ').length - 1,
    fieldsWithValue,
    plainInputKept: /<input[^>]* value="shown@site.example"/.test(secretHtml),
    insideLabelRaised: /<label[^>]*ir:top-0[^>]*>Name<\/label>/.test(nameHtml),
    columnsLeftToCss: columnsHtml.includes('data-ir-server="s2"') && !/<ir-columns[^>]*style=/.test(columnsHtml),
    columnsQuiet: columnsHtml.includes('<ir-columns') && warned.length === 0,
    addressDrawn: filtered.includes('sea view') && !unfiltered.includes('sea view'),
    iconDrawn: iconHtml.includes('<path') && iconHtml.includes('M1 2h3'),
    hasTitle: html.includes('<h1') && html.includes('The wall'),
    words: ['One', 'Two', 'Three'].every(word => html.includes(word)),
    container: html.includes('container-name: page') || html.includes('container-name:page'),
    baseRule: html.includes('[data-ir-server="s1"]{grid-template-columns:repeat(1,minmax(0,1fr))}'),
    twoColumns: html.includes('@container page (min-width: 48rem){[data-ir-server="s1"]{grid-template-columns:repeat(2,minmax(0,1fr))}'),
    threeColumns: html.includes('@container page (min-width: 72rem)'),
    inTurn: html.includes('[data-ir-server="s1"]>:nth-child(3n+2){grid-column:2}'),
    noPlacement: !html.includes('grid-row:') && !html.includes('grid-auto-rows'),
    partInLightDom: /<div data-ir-part="" style="display: contents;" data-ir-made="\d+"><ir-stack[^]*Inside/.test(lightPart) && !lightPart.includes('<template'),
    partAsDeclarativeShadow: template.test(shadowPart),
  }),
);
