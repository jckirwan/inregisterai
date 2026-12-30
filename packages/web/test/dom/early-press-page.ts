/** The page `early-press.test.ts` draws on a server and hands to the runtime in a browser (issue 410). */
import { expandCardComposition } from '../../../definition/src/shorthand.ts';
import type { WebDefinition } from '../../src/definition.ts';

const button = (label: string, press: unknown, more: Record<string, unknown> = {}) => ({ button: { label, 'on press': press, ...more } });
const lines = (count: number) => Array.from({ length: count }, (_, at) => ({ text: { text: `Line ${at + 1}` } }));

/** Fields a reader may type in early (issue 440). The two sets have the same names, so each is known by its place too. */
const asked = (label: string) => [
  { 'text-field': { name: 'seat', label: `Seat ${label}` } },
  { 'text-field': { name: 'pass', kind: 'password', label: `Password ${label}` } },
  { 'text-field': { name: 'code', autocomplete: 'one-time-code', label: `Code ${label}` } },
];

/** A composition whose use hears the press of the button inside it. */
const wrapped = { name: 't-wrapped', level: 'block', kind: 'composition', purpose: 'A button.', slots: ['main'], composition: [{ stack: { children: [{ outlet: 'main' }] } }] };

/** The sample's set of tabs, which keeps its own choice. */
const tabs = (name: string, more: Record<string, unknown> = {}) => ({
  'tab-set': { title: name, tabs: [1, 2, 3].map(at => ({ key: `k${at}`, label: `${name} ${at}`, body: `Panel ${name} ${at}` })), 'on choose': `t.chose-${name}`, ...more },
});

const written = {
  name: 't-page',
  level: 'page',
  kind: 'composition',
  route: '/t',
  purpose: 'Test page.',
  composition: [
    { heading: { rank: 1, text: 'Early' } },
    button('Open edit', { open: 'edit' }),
    button('Open as list', [{ open: 'edit' }]),
    button('Open and save', ['t.save', { open: 'edit' }]),
    button('Save', 't.save'),
    button('Open shut', { open: 'edit' }, { disabled: true, reason: 'Not now' }),
    button('Open keys', { open: 'edit' }, { behaviours: [{ shortcut: { keys: 'Mod+K' } }] }),
    button('Open words', { open: 'words' }),
    button('Open long', { open: 'long' }),
    button('Open unseen', { open: 'unseen' }),
    { 't-wrapped': { 'on press': 't.count', main: [button('Open heard', { open: 'edit' })] } },
    {
      dialog: {
        handle: 'edit',
        title: 'Edit',
        closelabel: 'Close edit',
        body: [{ 'text-field': { name: 'first', label: 'First' } }, button('Sure', { open: 'sure' }), button('Send', 't.send'), button('Done', { close: 'edit' })],
      },
    },
    { dialog: { handle: 'sure', stacking: true, title: 'Sure?', closelabel: 'Close sure', body: [{ text: { text: 'Words' } }] } },
    { dialog: { handle: 'words', title: 'Words', closelabel: 'Close words', firstfocus: 'body', body: [{ 'text-field': { name: 'word', label: 'Word' } }] } },
    button('Open tabbed', { open: 'tabbed' }),
    { dialog: { handle: 'tabbed', title: 'Tabbed', closelabel: 'Close tabbed', resettabs: true, body: [tabs('inside')] } },
    tabs('beside'),
    tabs('counted', { 'on press': 't.count' }),
    { drawer: { handle: 'long', title: 'Long', closelabel: 'Close long', body: lines(80) } },
    { dialog: { handle: 'unseen', title: 'Unseen', closelabel: 'Close unseen', when: '@state.t.never', body: [{ text: { text: 'Words' } }] } },
    ...lines(60),
    button('Open last', { open: 'edit' }),
    ...lines(30),
    { stack: { enter: 'rise', children: [{ text: { text: 'Arrives' } }] } },
    { stack: { part: true, children: [{ stack: { enter: 'rise', children: [{ text: { text: 'Arrives apart' } }] } }, button('Open apart', { open: 'apart' }), { dialog: { handle: 'apart', title: 'Apart', closelabel: 'Close apart', body: [{ 'text-field': { name: 'apart', label: 'Apart' } }] } }, button('Beside apart', 't.beside')] } },
    { stack: { part: true, children: asked('apart') } },
    ...asked('here'),
  ],
};

/** The same presses inside atoms whose behaviour works over what they hold, which may act on a press too (issue 524). */
const held = (name: string) => [
  button(`${name} item`, { open: 'window' }),
  { stack: { children: [{ stack: { children: [button(`${name} deeper`, { open: 'window' })] } }] } },
  { stack: { part: true, children: [button(`${name} part`, { open: 'window' }), { stack: { part: true, children: [button(`${name} nested part`, { open: 'window' }), tabs(`${name} tabs`)] } }] } },
];
const items = {
  name: 't-items',
  level: 'page',
  kind: 'composition',
  route: '/t-items',
  purpose: 'Test page.',
  composition: [
    { heading: { rank: 1, text: 'Items' } },
    { dialog: { handle: 'window', title: 'Window', closelabel: 'Close window', body: [{ text: { text: 'Words' } }] } },
    { stack: { label: 'Menu', behaviours: ['menu-role'], children: held('Menu') } },
    { stack: { part: true, children: [{ stack: { label: 'Apart', behaviours: ['menu-role'], children: held('Apart') } }] } },
    // One that works on its own atom alone answers no press inside it.
    { stack: { behaviours: ['skip-offscreen'], children: held('Quiet') } },
  ],
};

/** With `newer`, the page has one more line at its end than the one the server drew, so the server's page cannot be adopted. */
export function withTestPage(bundle: WebDefinition, newer = false): WebDefinition {
  const problems: string[] = [];
  const cards = { ...bundle.entries } as Record<string, never>;
  const block = expandCardComposition(wrapped as never, cards as never, problems);
  const page = expandCardComposition((newer ? { ...written, composition: [...written.composition, ...lines(1)] } : written) as never, { ...cards, 't-wrapped': block } as never, problems);
  const inItems = expandCardComposition(items as never, cards as never, problems);
  if (problems.length > 0) throw new Error(problems.join('\n'));
  return { ...bundle, entries: { ...bundle.entries, 't-wrapped': block, 't-page': page, 't-items': inItems } } as unknown as WebDefinition;
}
