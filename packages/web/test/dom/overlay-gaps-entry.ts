/** The page `overlay-gaps.test.ts` loads in a browser: one case at a time, picked by the address. */
import searchSelect from '../../../../recipes/search-select/blocks/search-select.json';
import tourStep from '../../../../recipes/tour-step/blocks/tour-step.json';
import { expandCardComposition } from '../../../definition/src/shorthand.ts';
import { drawPage } from '../../src/render/render-page.ts';
import { useDefinition } from '../../src/defaults.ts';
import { definition as bundle } from '../../src/definition.ts';
import { defineBlocks } from '../../src/index.ts';

defineBlocks();

const button = (label: string, more: object = {}) => ({ button: { label, ...more } });
const opens = (handle: string) => button('Open', { 'on press': { open: handle } });
const option = (value: string, label: string) => ({ option: { value, label } });
const windowWords = { handle: 'w', title: 'Window', closelabel: 'Close', modal: false, backdrop: 'none', body: [button('Inside')] };
const floating = (place: string) => ({ 'floating-window': { handle: 'w', place, title: 'Window', movelabel: 'Move', closelabel: 'Close', body: [{ text: { text: 'Words' } }] } });

/** The cards a case needs of its own. */
const own = [
  {
    name: 'x-preview',
    level: 'block',
    kind: 'composition',
    purpose: 'A link that shows a preview.',
    local: { open: { shape: 'boolean', start: false, purpose: 'Whether the preview is shown.' } },
    composition: [
      { stack: { gap: 2, children: [
        { link: { to: '/other', label: 'Profile', handle: 'who', behaviours: [{ disclose: { open: '@local.open', panel: '@handle.card' } }], 'on expand': { set: { 'local.open': '@event.open' } } } },
        { card: { emphasis: 'overlay', handle: 'card', behaviours: [{ 'anchor-position': { anchor: '@handle.who', active: '@local.open' } }, { dismiss: { active: '@local.open', besides: '@handle.who' } }, { 'focus-restore': { active: '@local.open' } }], 'on dismiss': { set: { 'local.open': false } }, children: [button('View issue')] } },
      ] } },
    ],
  },
  {
    name: 'x-held',
    level: 'block',
    kind: 'composition',
    purpose: 'A popover the page holds.',
    local: { on: { shape: 'boolean', start: false, purpose: 'Whether it is shown.' } },
    composition: [
      button('Outside', { 'on press': { set: { 'local.on': true } } }),
      { popover: { label: 'Held', shown: '@local.on', panelwidth: '3xl', body: [{ text: { text: 'Held words' } }], 'on openchange': { set: { 'local.on': '@event.open' } } } },
    ],
  },
];

const links = [{ link: { to: '/t', label: 'Here' } }, { link: { to: '/b', label: 'There' } }];
const cases: Record<string, unknown[]> = {
  sheet: [opens('w'), { 'snap-sheet': { handle: 'w', title: 'Sheet', sizelabel: 'Height', lesslabel: 'Less', morelabel: 'More', closelabel: 'Close', body: [] } }],
  move: [opens('w'), floating('center')],
  place: [opens('w'), floating('bottom-end')],
  drawer: [opens('w'), button('After'), { drawer: windowWords }],
  dialog: [opens('w'), button('After'), { dialog: windowWords }],
  kept: [opens('w'), button('After'), { drawer: { ...windowWords, outside: false } }],
  tour: [{ 'tour-step': { open: true, title: 'Step', text: 'Words', next: 'Next', close: 'Close', target: [button('Target')] } }],
  preview: [{ 'x-preview': {} }, button('After')],
  nav: [{ row: { gap: 3, behaviours: [{ 'slide-mark': { look: 'line' } }], children: [{ 'nav-disclosure': { label: 'Start', links } }, { 'nav-disclosure': { label: 'Guides', links } }] } }],
  picked: [{ 'search-select': { name: 'q', label: 'Country', placeholder: 'Pick', search: 'Search', value: 'nz', options: [option('au', 'Australia'), option('nz', 'New Zealand'), option('jp', 'Japan')] } }],
  held: [{ 'x-held': {} }],
  under: [
    opens('b'),
    { overlay: { handle: 'b', label: 'First', side: 'bottom', height: 'half', giveway: true, drawback: true, body: [button('Second', { 'on press': { open: 'c' } })] } },
    { overlay: { handle: 'c', label: 'Second', side: 'bottom', height: 'half', stacking: true, body: [] } },
  ],
};

const name = new URL(location.href).searchParams.get('case') ?? 'sheet';
const problems: string[] = [];
const entries: Record<string, unknown> = { ...bundle.entries };
const written = { name: 't-page', level: 'page', kind: 'composition', route: '/t', purpose: 'Test page.', frame: 'plain', composition: cases[name] };
for (const card of [searchSelect, tourStep, ...own, written]) entries[card.name] = expandCardComposition(card as never, entries as never, problems) as never;
const definition = { ...bundle, entries };
useDefinition(definition as never);
const target = document.createElement('div');
document.body.append(target);
drawPage(target, { definition: definition as never, page: 't-page' });
Reflect.set(window, 'problems', problems);
document.body.dataset.ready = 'true';
