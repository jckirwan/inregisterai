/** The page `menus.test.ts` loads in Chromium: what menus, toolbars, floating panels and pop-ups must do. */
import { expandCardComposition } from '../../../definition/src/shorthand.ts';
import { useDefinition } from '../../src/defaults.ts';
import { definition as bundle } from '../../src/definition.ts';
import { defineBlocks, drawPage, installBlocksStylesheet, overlayStack } from '../../src/index.ts';

const text = async (path: string): Promise<string> => (await fetch(path)).text();
installBlocksStylesheet({ css: await text('/atoms.css'), brands: await text('/brands.css') });
defineBlocks();

const button = (label: string, press?: object, more: object = {}) => ({ button: { label, ...more, ...(press === undefined ? {} : { 'on press': press }) } });
const card = (name: string, local: object, composition: unknown[], extra: object = {}) => ({ name, level: 'block', kind: 'composition', purpose: 'Test.', local, composition, ...extra });
const open = { open: { shape: 'boolean', start: false } };

/** A card removed by `when`, with a neighbour that is not the opener. */
const removed = card('t-removed', open, [
  button('removed opener', { set: { 'local.open': true } }),
  button('neighbour'),
  { card: { emphasis: 'overlay', when: '@local.open', behaviours: [{ 'focus-restore': { active: '@local.open', into: true } }], children: [button('removed close', { set: { 'local.open': false } })] } },
]);
/** An opener hidden while what it opened is shown, and drawn again after. */
const redrawn = card('t-redrawn', open, [
  { stack: { when: '@local.open', children: [], otherwise: [button('hidden opener', { set: { 'local.open': true } })] } },
  { card: { emphasis: 'overlay', behaviours: [{ 'focus-restore': { active: '@local.open', into: true } }], children: [button('redrawn close', { set: { 'local.open': false } })] } },
]);
/** The same, with the card removed by `when` too. */
const both = card('t-both', open, [
  { stack: { when: '@local.open', children: [], otherwise: [button('swap opener', { set: { 'local.open': true } })] } },
  button('swap neighbour'),
  { card: { emphasis: 'overlay', when: '@local.open', behaviours: [{ 'focus-restore': { active: '@local.open', into: true } }], children: [button('swap close', { set: { 'local.open': false } })] } },
]);
/** Focus goes into a text field with a button in its start slot: it must be the field. */
const field = card('t-field', open, [
  button('find', { set: { 'local.open': true } }),
  {
    card: {
      emphasis: 'overlay',
      behaviours: [{ 'focus-restore': { active: '@local.open', into: true, to: '@handle.box' } }],
      children: [{ 'text-field': { handle: 'box', name: 'q', label: 'Words', start: [button('before words')] } }],
    },
  },
]);

const menus = [
  {
    menu: {
      label: 'Actions',
      hover: true,
      ticks: 'bare',
      items: [
        button('Copy', undefined, { hint: 'Ctrl C', hintlook: 'key' }),
        button('Delete', undefined, { tone: 'danger', hint: 'Gone for good' }),
        button('Export', undefined, { disabled: true, reason: 'Save first' }),
        { checkbox: { name: 'grid', label: 'Grid' } },
        { menu: { side: 'end', label: 'More', trigger: { arrowplace: 'end', arrowicon: 'next' }, items: [button('Deep')] } },
      ],
    },
  },
  { menubar: { label: 'Editor', hover: true, menus: [{ menu: { label: 'File', items: [button('New file')] } }, { menu: { label: 'Edit', items: [button('Undo')] } }] } },
  { menu: { label: 'On focus', openonfocus: true, items: [button('Inside focus')] } },
  { tabs: { label: 'Sections', pressonly: true, tabs: [{ key: 'one', label: 'One' }, { key: 'two', label: 'Two' }], panels: [] } },
];

const more = [
  { toolbar: { label: 'Text style', tools: [button('Bold'), { row: { gap: 1, children: [button('Left'), button('Centre')] } }, { divider: { direction: 'down' } }, button('Undo tool')] } },
  { popover: { label: 'Pointed', pointed: true, gap: 6, body: [button('In pointed')] } },
  { 'context-menu': { label: 'File actions', atpointer: true, body: [{ text: { text: 'report.pdf, a long line of words to press on' } }], items: [button('Open file')] } },
  // `?offer=after` and `?offer=leaving` ask for it in the two other ways (0177).
  { 'popup-offer': { handle: 'offer', ...({ after: { after: 'short' }, leaving: { leaving: true } }[new URLSearchParams(location.search).get('offer') ?? ''] ?? { scrolled: 'half' }), title: 'An offer', closelabel: 'Close offer', body: [button('Take it')] } },
  { 'text-field': { name: 'typing', label: 'Typing' } },
];

const written = {
  name: 't-page',
  level: 'page',
  kind: 'composition',
  route: '/t',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [{ 't-removed': {} }, { 't-redrawn': {} }, { 't-both': {} }, { 't-field': {} }, ...menus, ...more, { stack: { children: Array.from({ length: 80 }, (_, i) => ({ text: { text: `line ${i}` } })) } }],
};

const problems: string[] = [];
const entries: Record<string, unknown> = { ...bundle.entries };
for (const one of [removed, redrawn, both, field, written]) entries[one.name] = expandCardComposition(one as never, entries as never, problems);
if (problems.length > 0) throw new Error(problems.join('\n'));
const definition = { ...bundle, entries } as never;
useDefinition(definition);
if (location.search !== '') document.documentElement.style.setProperty('--popup-wait-short', '1200ms');
const target = document.createElement('div');
document.body.append(target);
drawPage(target, { definition, page: 't-page' });
Reflect.set(window, 'test', { open: (handle: string) => overlayStack().open(handle) });
document.body.dataset['ready'] = 'true';
