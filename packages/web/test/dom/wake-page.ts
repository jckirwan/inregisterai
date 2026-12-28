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

const PICTURE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="120"><rect width="200" height="120"/></svg>')}`;

/** The sample with the page, and a picture only this definition has: a page wakes with its own definition, not the site's default one. */
export const withWakePage = (definition: WebDefinition): WebDefinition =>
  ({
    ...definition,
    entries: { ...definition.entries, [wakePage.name]: wakePage },
    images: { ...definition.images, items: { ...definition.images?.items, 'wake-picture': { ...Object.values(definition.images?.items ?? {})[0], variants: { default: { url: PICTURE, width: 200, height: 120 } } } } },
  }) as unknown as WebDefinition;
