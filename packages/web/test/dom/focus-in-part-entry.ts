/** The page `focus-in-part.test.ts` loads in Chromium: the same controls twice, in the page and in a part with a shadow root of its own (issue 454). */
import { expandCardComposition } from '../../../definition/src/shorthand.ts';
import { useDefinition } from '../../src/defaults.ts';
import { definition as bundle } from '../../src/definition.ts';
import { defineBlocks, drawPage, installBlocksStylesheet } from '../../src/index.ts';

const text = async (path: string): Promise<string> => (await fetch(path)).text();
installBlocksStylesheet({ css: await text('/atoms.css'), brands: await text('/brands.css') });
defineBlocks();

const button = (label: string, press?: object) => ({ button: { label, ...(press === undefined ? {} : { 'on press': press }) } });

/** Every control, its words starting with `where`, so each copy is found by name. */
const controls = (where: string) => [
  button(`${where} first`, { open: `${where}-window` }),
  button(`${where} middle`),
  { menu: { label: `${where} menu`, items: [button(`${where} rename`, { open: `${where}-window` }), button(`${where} copy`)] } },
  { popover: { label: `${where} popover`, body: [button(`${where} inside`), button(`${where} inside too`)] } },
  { 'sortable-list': { label: `${where} steps`, moveuplabel: 'Up', movedownlabel: 'Down', positionlabel: 'Position', oflabel: 'of', entries: ['a', 'b', 'c'].map(key => ({ key, label: `${where} ${key}` })) } },
  { combobox: { name: `${where}-city`, label: `${where} city`, autoselect: true, result: 'choice', results: 'choices', children: ['Auckland', 'Napier'].map(city => ({ option: { value: city, label: city } })) } },
  { 'text-field': { name: `${where}-floating`, label: `${where} floating`, labelplace: 'inside' } },
  { select: { name: `${where}-pick`, label: `${where} pick`, labelplace: 'inside', placeholder: 'Pick one', children: [{ option: { value: 'x', label: 'X' } }] } },
  { button: { label: `${where} off`, icon: 'search', iconalone: true, disabled: true, reason: `${where} reason` } },
  { 't-note': { where } },
  { dialog: { handle: `${where}-window`, title: `${where} window`, closelabel: `${where} close`, body: [button(`${where} one`), button(`${where} two`)] } },
  button(`${where} last`),
];

/** A note whose own button starts its clock, so focus is in it from the start. */
const note = {
  name: 't-note',
  level: 'block',
  kind: 'composition',
  purpose: 'Test note.',
  props: { where: 'string' },
  local: { on: { shape: 'boolean', start: false }, gone: { shape: 'boolean', start: false } },
  composition: [
    {
      stack: {
        behaviours: [{ 'timed-dismiss': { active: '@local.on' } }],
        'on dismiss': { set: { 'local.on': false, 'local.gone': true } },
        children: [button('Start the clock', { set: { 'local.on': true } }), { text: { text: 'Time is up', when: '@local.gone' } }],
      },
    },
  ],
};

const written = {
  name: 't-page',
  level: 'page',
  kind: 'composition',
  route: '/t',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    ...controls('page'),
    button('Open holder', { open: 'holder' }),
    { dialog: { handle: 'holder', title: 'Holder', closelabel: 'Close holder', body: [button('Before'), { stack: { part: true, children: [button('Held one'), button('Held two')] } }, button('After')] } },
    { stack: { part: true, children: controls('part') } },
  ],
};

const problems: string[] = [];
const entries: Record<string, unknown> = { ...bundle.entries };
for (const card of [note, written]) entries[card.name] = expandCardComposition(card as never, entries as never, problems);
if (problems.length > 0) throw new Error(problems.join('\n'));
const definition = { ...bundle, entries } as never;
useDefinition(definition);
const target = document.createElement('div');
document.body.append(target);
drawPage(target, { definition, page: 't-page' });
document.body.dataset['ready'] = 'true';
