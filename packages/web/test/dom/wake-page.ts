/** The page `wake-in-place.test.ts` draws both ways: each atom whose layout is worked out from a width, in a container or on the screen. */
import type { WebDefinition } from '../../src/definition.ts';

const words = (text: string): { text: { text: string } } => ({ text: { text } });
const card = (text: string): object => ({ use: 'card', slots: { body: [{ use: 'text', ...words(text) }, { use: 'button', props: { emphasis: 'text', icon: 'arrow-right' }, text: { label: 'See more' } }] } });
const cards = (count: number): object[] => Array.from({ length: count }, (_, index) => card('A few words that wrap when the column is narrow, and do not when it is wide. '.repeat((index % 3) + 1)));
const inContainer = (name: string | true, items: object[]): object => ({ use: 'container', container: name, props: { max: 'full' }, slots: { body: [{ use: 'stack', slots: { items } }] } });

export const wakePage = {
  name: 'wake-page',
  level: 'page',
  kind: 'composition',
  route: '/wake',
  purpose: 'Test page.',
  composition: [
    { use: 'row', props: { spread: 'center', narrow: 'wrap' }, slots: { items: [{ use: 'button', props: { icon: 'arrow-right' }, text: { label: 'The first of them' } }, { use: 'button', props: { emphasis: 'secondary' }, text: { label: 'The second' } }, { use: 'button', props: { emphasis: 'secondary' }, text: { label: 'The third' } }] } },
    inContainer(true, [{ use: 'columns', props: { columns: '1 @3xl:2 @6xl:3' }, slots: { items: cards(3) } }]),
    { use: 'columns', props: { proportions: '1:3', split: 'lg' }, slots: { items: [card('Beside.'), inContainer('main', [{ use: 'columns', props: { columns: '1 @2xl/main:2' }, slots: { items: cards(4) } }])] } },
    { use: 'columns', props: { columns: '1 md:2' }, slots: { items: cards(2) } },
    { use: 'columns', slots: { items: cards(3) } },
    inContainer('wall', [{ use: 'masonry', props: { columns: '1 @3xl/wall:2', fill: 'in-turn' }, slots: { items: [card('One.'), card('Two.'), card('Three.'), card('Four.')] } }]),
    { use: 'image', props: { name: 'wake-picture' } },
    { use: 'select', props: { name: 'size', value: 'm' }, slots: { options: [{ use: 'option', props: { value: 's' }, text: { label: 'Small' } }, { use: 'option', props: { value: 'm' }, text: { label: 'Medium' } }] } },
    { use: 'disclosure', text: { summary: 'More of it' }, slots: { body: [{ use: 'text', ...words('What was folded away.') }] } },
    { use: 'link', props: { to: '/wake' }, text: { label: 'This page' } },
    { use: 'link', props: { to: '/' }, text: { label: 'The first page' } },
  ],
};

const cells = (texts: readonly string[]): object[] => texts.map(text => ({ use: 'text', ...words(text) }));
const table = (caption: string, props: object, heads: readonly string[], rows: readonly string[]): object => ({ use: 'table', props, text: { caption }, slots: { headers: cells(heads), cells: cells(rows) } });
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Tables a server drew, each of which works something out as it wakes (issue 434). */
export const tablesPage = {
  name: 'wake-tables',
  level: 'page',
  kind: 'composition',
  route: '/wake-tables',
  purpose: 'Test page.',
  composition: [
    // The last row is short, so its last cell is empty.
    table('Plain', { widths: 'narrow wide', rowheader: true, sortcolumn: 1, direction: 'ascending' }, ['Name', 'Age'], ['Ada', '36', 'Grace', '85', 'Alan']),
    table('Fits', { stickyheads: true }, ['Name', 'Age'], ['Ada', '36', 'Grace', '85']),
    table('Wide', { stickyheads: true, stickycolumns: 1, nowrap: true }, MONTHS.map(month => `The whole of ${month}`), MONTHS.map(month => `What was sold in ${month}`)),
    {
      use: 'data-grid',
      props: { columns: [{ key: 'name', label: 'Name' }, { key: 'age', label: 'Age' }], rows: [{ key: 'a', cells: ['Jon', 14] }, { key: 'b', cells: ['Arya', 11] }], selectable: true, pagesize: 2 },
      text: { caption: 'Grid', selectlabel: 'Select row', selectalllabel: 'Select all rows', previouslabel: 'Previous page', nextlabel: 'Next page', pagesword: 'of', previousreason: 'First page', nextreason: 'Last page' },
    },
  ],
};

const given = (name: string): { $bind: string } => ({ $bind: `content.${name}` });
/** Controls whose values come from the page's content, so a page can wake knowing better than its HTML (issue 420). */
export const controlsPage = {
  name: 'wake-controls',
  level: 'page',
  kind: 'composition',
  route: '/wake-controls',
  purpose: 'Test page.',
  content: { key: 'controls', handedIn: true, shape: { type: 'object', properties: { word: { type: 'string' }, size: { type: 'string' }, on: { type: 'boolean' }, off: { type: 'boolean' }, share: { type: 'number' }, note: { type: 'string' }, secret: { type: 'string' } }, required: ['word', 'size', 'on', 'off', 'share', 'note', 'secret'] } },
  composition: [
    { use: 'text-field', props: { name: 'word', value: given('word') }, text: { label: 'Word' } },
    { use: 'text-field', props: { name: 'typed', value: given('word') }, text: { label: 'Typed' } },
    { use: 'text-field', props: { name: 'pass', kind: 'password', value: given('secret') }, text: { label: 'Password' } },
    { use: 'text-field', props: { name: 'code', autocomplete: 'one-time-code', value: given('secret') }, text: { label: 'Code' } },
    { use: 'text-area', props: { name: 'note', field: 'note', value: given('note') } },
    { use: 'select', props: { name: 'size', field: 'size', value: given('size') }, slots: { options: ['s', 'm', 'l'].map(value => ({ use: 'option', props: { value }, text: { label: value } })) } },
    { use: 'select', props: { name: 'none', field: 'none', value: '' }, slots: { options: ['s', 'm'].map(value => ({ use: 'option', props: { value }, text: { label: value } })) } },
    { use: 'switch', props: { name: 'on', checked: given('on') }, text: { label: 'On' } },
    { use: 'checkbox', props: { name: 'ticked', checked: given('on') }, text: { label: 'Ticked' } },
    { use: 'radio', props: { name: 'pick', value: 'a', checked: given('on') }, text: { label: 'A' } },
    { use: 'radio', props: { name: 'pick', value: 'b', checked: given('off') }, text: { label: 'B' } },
    { use: 'slider', props: { name: 'share', field: 'share', value: given('share') } },
    { use: 'slider', props: { name: 'bare', field: 'bare' } },
  ],
};
export const FIRST = { word: 'old', size: 'm', on: true, off: false, share: 20, note: '\nold <b>', secret: 'hush-hush' };
export const LATER = { word: 'new', size: 'l', on: false, off: true, share: 80, note: 'new', secret: 'hush-hush' };

const PICTURE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="120"><rect width="200" height="120"/></svg>')}`;

/** The sample with the page, and a picture only this definition has: a page wakes with its own definition, not the site's default one. */
export const withWakePage = (definition: WebDefinition): WebDefinition =>
  ({
    ...definition,
    entries: { ...definition.entries, [wakePage.name]: wakePage, [tablesPage.name]: tablesPage, [controlsPage.name]: controlsPage },
    images: { ...definition.images, items: { ...definition.images?.items, 'wake-picture': { ...Object.values(definition.images?.items ?? {})[0], variants: { default: { url: PICTURE, width: 200, height: 120 } } } } },
  }) as unknown as WebDefinition;
