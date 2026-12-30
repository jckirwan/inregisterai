/** The page `focus-in-part.test.ts` loads in Chromium: the same controls twice, in the page and in a part with a shadow root of its own (issues 454 and 457). */
import { expandCardComposition } from '../../../definition/src/shorthand.ts';
import { useDefinition } from '../../src/defaults.ts';
import { definition as bundle } from '../../src/definition.ts';
import { clickedRoute, defineBlocks, drawPage, installBlocksStylesheet, overlayStack } from '../../src/index.ts';

const text = async (path: string): Promise<string> => (await fetch(path)).text();
installBlocksStylesheet({ css: await text('/atoms.css'), brands: await text('/brands.css') });
defineBlocks();

const button = (label: string, press?: object) => ({ button: { label, ...(press === undefined ? {} : { 'on press': press }) } });

/** Every control, its words starting with `where`, so each copy is found by name. */
const controls = (where: string) => [
  button(`${where} first`, { open: `${where}-window` }),
  button(`${where} middle`),
  { menu: { label: `${where} menu`, items: [button(`${where} rename`, { open: `${where}-window` }), button(`${where} copy`), { checkbox: { name: `${where}-tick`, label: `${where} tick` } }] } },
  { popover: { label: `${where} popover`, body: [button(`${where} inside`), button(`${where} inside too`), { text: { text: `${where} words` } }] } },
  { 'sortable-list': { label: `${where} steps`, moveuplabel: 'Up', movedownlabel: 'Down', positionlabel: 'Position', oflabel: 'of', entries: ['a', 'b', 'c'].map(key => ({ key, label: `${where} ${key}` })) } },
  { combobox: { name: `${where}-city`, label: `${where} city`, autoselect: true, result: 'choice', results: 'choices', children: ['Auckland', 'Napier'].map(city => ({ option: { value: city, label: city } })) } },
  { 'text-field': { name: `${where}-floating`, label: `${where} floating`, labelplace: 'inside' } },
  { select: { name: `${where}-pick`, label: `${where} pick`, labelplace: 'inside', placeholder: 'Pick one', children: [{ option: { value: 'x', label: 'X' } }] } },
  { button: { label: `${where} off`, icon: 'search', iconalone: true, disabled: true, reason: `${where} reason` } },
  { 't-note': { where } },
  { dialog: { handle: `${where}-window`, title: `${where} window`, closelabel: `${where} close`, body: [button(`${where} one`, { open: `${where}-sure` }), button(`${where} two`)] } },
  { dialog: { handle: `${where}-sure`, stacking: true, title: `${where} sure`, closelabel: `${where} close sure`, body: [{ text: { text: `${where} sure words` } }] } },
  { 't-more': { where, more: `${where} more`, shown: `${where} shown`, links: `${where} links`, folded: `${where} folded` } },
  { table: { widths: 'narrow rest', cut: '1', caption: `${where} table`, headers: ['Note', 'Rest'].map(text => ({ text: { text } })), cells: [`${where} note ${'long '.repeat(40)}`, 'Short'].map(text => ({ text: { text } })) } },
  { link: { to: '/t', label: `${where} link` } },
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

/** A button that shows more, folded again by Escape, and a row folded behind a button on a narrow screen. */
const more = {
  name: 't-more',
  level: 'block',
  kind: 'composition',
  purpose: 'Test folds.',
  props: { more: 'string', shown: 'string', links: 'string', folded: 'string', where: 'string' },
  local: { more: { shape: 'boolean', start: false }, links: { shape: 'boolean', start: false } },
  composition: [
    { button: { label: '@props.more', behaviours: [{ disclose: { open: '@local.more', panel: '@handle.panel', escape: true } }], 'on expand': { set: { 'local.more': '@event.open' } } } },
    { stack: { handle: 'panel', children: [button('@props.shown')] } },
    { button: { label: '@props.links', handle: 'toggle' } },
    { row: { behaviours: [{ 'fold-when-narrow': { toggle: '@handle.toggle', open: '@local.links' } }], 'on expand': { set: { 'local.links': '@event.open' } }, children: [button('@props.folded')] } },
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
for (const card of [note, more, written]) entries[card.name] = expandCardComposition(card as never, entries as never, problems);
if (problems.length > 0) throw new Error(problems.join('\n'));
const definition = { ...bundle, entries } as never;
useDefinition(definition);
const target = document.createElement('div');
document.body.append(target);
drawPage(target, { definition, page: 't-page' });
const routes: string[] = [];
// What a site does with a press on a link: it asks which page to show, and shows it itself.
document.addEventListener('click', event => {
  const route = clickedRoute(definition, event);
  if (route === undefined) return;
  event.preventDefault();
  routes.push(route);
});
Reflect.set(window, 'test', { routes, open: (handle: string) => overlayStack().open(handle), close: (handle: string) => overlayStack().close(handle) });
document.body.dataset['ready'] = 'true';
