/** The page `last-behaviours.test.ts` loads in a browser: one case at a time, picked by the address. */
import optionList from '../../../../recipes/option-list/blocks/option-list.json';
import colourFields from '../../../../recipes/colour-fields/blocks/colour-fields.json';
import colourPanel from '../../../../recipes/colour-panel/blocks/colour-panel.json';
import choiceTags from '../../../../recipes/choice-tags/blocks/choice-tags.json';
import { expandCardComposition } from '../../../definition/src/shorthand.ts';
import { drawPage } from '../../src/render/render-page.ts';
import { useDefinition } from '../../src/defaults.ts';
import { definition as bundle } from '../../src/definition.ts';
import { defineBlocks } from '../../src/index.ts';

defineBlocks();

const button = (label: string, more: object = {}) => ({ button: { label, ...more } });
const option = (value: string, label: string, more: object = {}) => ({ option: { value, label, ...more } });
const cities = [option('ams', 'Amsterdam'), option('ath', 'Athens'), option('par', 'Paris'), option('por', 'Porto', { disabled: true, reason: 'Closed' }), option('pra', 'Prague')];

/** The hours of a day, as options. */
const HOURS = Array.from({ length: 24 }, (_, at) => String(at).padStart(2, '0')).map(hour => ({ option: { value: hour, label: hour } }));

/** The cards a case needs of its own. */
const own = [
  choiceTags,
  optionList,
  {
    name: 'x-drop',
    level: 'block',
    kind: 'composition',
    purpose: 'A place that takes cards dragged onto it.',
    local: { got: { shape: 'string', start: '', purpose: 'What was let go here.' }, over: { shape: 'string', start: '', purpose: 'Whether a card is over it.' } },
    composition: [
      { stack: { behaviours: [{ 'drop-files': { kinds: ['application/x-card', 'text/uri-list'] } }], 'on item': { set: { 'local.got': { '@event.kind': 'join', with: ['=', '@event.value'] } } }, 'on over': { set: { 'local.over': { '@event.over': 'match', to: true, then: 'over', else: 'out' } } },
        children: [{ button: { label: 'Here' } }, { text: { text: '@local.got', handle: 'got' } }, { text: { text: '@local.over' } }] } },
    ],
  },
  colourFields,
  colourPanel,
  {
    name: 'x-paint',
    level: 'block',
    kind: 'composition',
    purpose: 'A picker and the fields of one colour, kept by what holds them.',
    local: { paint: { shape: 'string', start: '#102030', purpose: 'The colour.' } },
    composition: [
      { 'colour-panel': { name: 'picked', value: '@local.paint', format: 'hex', label: 'Paint', arealabel: 'Shade', saturationlabel: 'Saturation', brightnesslabel: 'Brightness', huelabel: 'Hue', typedlabel: 'Typed', systemlabel: 'System', badwords: 'No colour', 'on change': { set: { 'local.paint': '@event.value' } } } },
      { 'colour-fields': { name: 'paint', value: '@local.paint', hex: 'Hex', red: 'Red', green: 'Green', blue: 'Blue', opacity: 'Opacity', 'on change': { set: { 'local.paint': '@event.value' } } } },
    ],
  },
  {
    name: 'x-hours',
    level: 'block',
    kind: 'composition',
    purpose: 'A column of hours that scrolls, standing and in a popover.',
    composition: [
      { 'scroll-box': { label: 'Hour', look: 'bare', boxheight: '2xs', tabstop: 'needed', children: [{ 'option-list': { label: 'Hour', value: '18', options: HOURS } }] } },
      { popover: { label: 'Time', body: [{ 'scroll-box': { label: 'Hours', look: 'bare', boxheight: '2xs', tabstop: 'needed', children: [{ 'option-list': { label: 'Hours', value: '18', options: HOURS } }] } }] } },
    ],
  },
  {
    name: 'x-hours-top',
    level: 'block',
    kind: 'composition',
    purpose: 'A column of hours that opens with the chosen one first.',
    composition: [{ 'scroll-box': { label: 'Hour', look: 'bare', boxheight: '2xs', tabstop: 'needed', children: [{ 'option-list': { label: 'Hour', value: '12', chosenat: 'top', options: HOURS } }] } }],
  },
  {
    name: 'x-chosen-tags',
    level: 'block',
    kind: 'composition',
    purpose: 'A field of tags that can each be chosen and taken away.',
    local: { tags: { shape: [{ key: 'string', label: 'string' }], start: [{ key: 'r', label: 'Red' }, { key: 'g', label: 'Green' }], purpose: 'Every tag.' } },
    composition: [
      { 'text-field': { name: 'tag', label: 'Colours', wraps: true, handle: 'field', behaviours: [{ 'tag-entry': { before: '@handle.tags' } }], 'on add': { set: { 'local.tags': { '@local.tags': 'added', with: '@event.items' } } },
        start: [{ 'choice-tags': { handle: 'tags', entries: '@local.tags', label: 'Chosen colours', removelabel: 'Remove', removed: 'Removed', empty: 'None' } }] } },
    ],
  },
  {
    name: 'x-kept',
    level: 'block',
    kind: 'composition',
    purpose: 'A field over a list that keeps its choice: what was typed goes when the list is put away.',
    local: {
      open: { shape: 'boolean', start: false, purpose: 'Whether the list is asked for.' },
      typed: { shape: 'string', start: 'Paris', purpose: 'The words in the field.' },
      words: { shape: 'string', start: 'Paris', purpose: 'The words of the choice.' },
      count: { shape: 'number', start: 0, purpose: 'How many choices fit.' },
    },
    composition: [
      { stack: { gap: 0, children: [
        { 'text-field': { name: 'city', label: 'City', expands: true, handle: 'field', behaviours: [{ 'live-value': { value: '@local.typed' } }], 'on value': { set: { 'local.typed': '@event.value' } } } },
        { stack: { look: 'options', gap: 0, handle: 'list', behaviours: [
          { filter: { typed: '@local.typed' } },
          { 'active-descendant': { field: '@handle.field', escapekeeps: true, open: { '@local.count': 'match', to: 0, then: false, else: '@local.open' } } },
          { 'anchor-position': { anchor: '@handle.field', active: { '@local.count': 'match', to: 0, then: false, else: '@local.open' }, samewidth: true } },
        ], 'on filtered': { set: { 'local.count': '@event.count' } }, 'on open': { set: { 'local.open': '@event.open', 'local.typed': { '@event.open': 'match', to: false, then: '@local.words', else: '@local.typed' } } }, 'on take': { set: { 'local.words': '@event.words', 'local.typed': '@event.words' } }, children: cities } },
      ] } },
    ],
  },
  {
    name: 'x-button-list',
    level: 'block',
    kind: 'composition',
    purpose: 'A select made of a button that keeps focus and a list.',
    props: { 'letters?': { type: 'boolean', description: 'A letter picks.' } },
    local: { open: { shape: 'boolean', start: false, purpose: 'Whether the list is shown.' }, words: { shape: 'string', start: 'Pick', purpose: 'The words of the choice.' } },
    composition: [
      { stack: { gap: 1, children: [
        { text: { text: 'Town', handle: 'name' } },
        { button: { label: '@local.words', expands: true, handle: 'trigger', behaviours: [{ disclose: { open: '@local.open', panel: '@handle.list' } }], 'on expand': { set: { 'local.open': '@event.open' } } } },
        { stack: { look: 'options', gap: 0, handle: 'list', behaviours: [{ 'active-descendant': { field: '@handle.trigger', labelledby: '@handle.name', open: '@local.open', lettertakes: '@props.letters' } }, { 'anchor-position': { anchor: '@handle.trigger', active: '@local.open' } }], 'on open': { set: { 'local.open': '@event.open' } }, 'on take': { set: { 'local.words': '@event.words' } }, children: cities } },
      ] } },
    ],
  },
];

const cases: Record<string, unknown[]> = {
  tags: [{ 'x-chosen-tags': {} }],
  column: [{ 'x-hours': {} }],
  columntop: [{ 'x-hours-top': {} }],
  colours: [{ 'x-paint': {} }],
  dragged: [{ 'x-drop': {} }],
  typed: [
    { stack: { gap: 1, behaviours: [{ 'grid-list': { label: 'Files', typeahead: true } }], children: ['Budget', 'Brief', 'Notes'].map(name => ({ row: { gap: 2, key: name, children: [{ text: { text: name } }, { button: { label: `Open ${name}` } }, { 'text-field': { name, field: name, label: 'Note' } }] } })) } },
  ],
  kept: [{ 'x-kept': {} }],
  group: [{ row: { gap: 2, children: ['One', 'Two', 'Three'].map(label => ({ popover: { label, group: 'tools', body: [button(`${label} first`), button(`${label} last`)] } })) } }, button('After')],
  alone: [{ row: { gap: 2, children: ['One', 'Two'].map(label => ({ popover: { label, body: [button(`${label} first`)] } })) } }],
  covers: [{ stack: { gap: 4, align: 'start', children: ['One', 'Two'].map(label => ({ popover: { label, group: 'tools', panelwidth: '3xl', body: [button(`${label} first`), button(`${label} last`)] } })) } }],
  letters: [{ 'listbox-select': { label: 'Town', placeholder: 'Pick', lettertakes: true, options: cities } }, { 'x-button-list': { letters: true } }],
  opens: [{ 'listbox-select': { label: 'Town', placeholder: 'Pick', options: cities } }],
  bars: [{ stack: { gap: 2, children: [['At once'], ['Short', 'short'], ['Long', 'long']].map(([label, stay]) => ({ 'scroll-box': { label, scrollbar: 'hover', ...(stay === undefined ? {} : { scrollbarstays: stay }), body: [{ text: { text: 'Words' } }] } })) } }],
  labels: [{ stack: { gap: 3, children: [
    { 'text-field': { name: 'a', label: 'Name', labelplace: 'beside' } },
    { 'text-field': { name: 'b', label: 'Price', labelplace: 'beside', start: [{ text: { text: '$' } }] } },
    { 'text-field': { name: 'c', label: 'Code', labelplace: 'beside', characters: 8 } },
    { 'text-area': { name: 'd', field: 'd', label: 'Notes', labelplace: 'beside' } },
    { select: { name: 'e', field: 'e', label: 'Town', labelplace: 'beside', options: cities } },
    { 'number-field': { name: 'f', field: 'f', label: 'How many', labelplace: 'beside' } },
    { 'date-field': { name: 'g', field: 'g', label: 'Day', labelplace: 'beside' } },
    { 'time-field': { name: 'h', field: 'h', label: 'Hour', labelplace: 'beside' } },
    { 'segment-field': { name: 'i', field: 'i', label: 'Date', emptylabel: 'empty', labelplace: 'beside' } },
    { 'text-field': { name: 'j', label: 'Off', labelplace: 'beside', disabled: true, reason: 'Closed for now' } },
  ] } }],
  marked: [{ row: { gap: 3, behaviours: [{ 'slide-mark': { look: 'line', marks: 'open' } }], children: [{ link: { to: '/t', label: 'Here' } }, { 'nav-disclosure': { label: 'Start', links: [{ link: { to: '/b', label: 'There' } }] } }] } }],
  named: [{ 'x-button-list': {} }],
};

const name = new URL(location.href).searchParams.get('case') ?? 'kept';
const problems: string[] = [];
const entries: Record<string, unknown> = { ...bundle.entries };
const written = { name: 't-page', level: 'page', kind: 'composition', route: '/t', purpose: 'Test page.', frame: 'plain', composition: cases[name] };
for (const card of [...own, written]) entries[card.name] = expandCardComposition(card as never, entries as never, problems) as never;
const definition = { ...bundle, entries };
useDefinition(definition as never);
const target = document.createElement('div');
document.body.append(target);
drawPage(target, { definition: definition as never, page: 't-page' });
Reflect.set(window, 'problems', problems);
document.body.dataset.ready = 'true';
