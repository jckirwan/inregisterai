/**
 * The page `lane-state-browser.test.ts` draws: the sample, with compositions that try the editor, a print asked for from another
 * composition, items dragged to a place, a rule across two inputs and an edit saved back onto an item.
 */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { webBundle } from '../../../generate/src/web.ts';

const words = {
  'try.name': 'Lane', 'try.go': 'Go', 'try.save': 'Save', 'try.title': 'Title', 'try.date': 'Date', 'try.time': 'Time', 'try.from': 'From', 'try.until': 'Until',
  'try.print': 'Print', 'try.data': 'Orders table', 'try.other': 'Not printed', 'try.zone': 'Drop here', 'try.body': 'Body', 'try.low': 'Below',
  'constraint.not-below': 'Pick a day on or after the start.',
};

const item = { type: 'object', properties: { key: { type: 'string' }, title: { type: 'string' }, start: { type: 'string' }, description: { type: 'string' } }, required: ['key', 'title', 'start'] };
const thing = { type: 'object', properties: { key: { type: 'string' }, name: { type: 'string' }, lane: { type: 'string' } }, required: ['key', 'name', 'lane'] };

const composition = (name: string, card: Record<string, unknown>): [string, unknown] => [`compositions/${name}.json`, { name, level: 'block', kind: 'composition', purpose: 'Tried in a test.', ...card }];

const FILES: Readonly<Record<string, unknown>> = Object.fromEntries([
  ['state/cal.json', {
    purpose: 'A calendar.',
    slices: { cal: { purpose: 'Events.', shape: { events: { type: 'array', items: item } }, initial: { events: [{ key: 'a', title: 'Review', start: '2026-03-09T09:30', description: 'Kept' }] }, keep: 'page' } },
    constraints: { 'cal.later': { rule: 'not-below', field: 'from' } },
    actions: {
      'cal.save': { purpose: 'Saves.', takes: { key: 'string', title: 'string', start: 'string' }, sets: { 'cal.events': { $change: { key: '@args.key', title: '@args.title', start: '@args.start' } } } },
      'cal.book': { purpose: 'Books.', takes: { 'from?': 'string', 'until?': 'string' }, must: { until: ['cal.later'] }, sets: {} },
    },
  }],
  composition('try-editor', {
    composition: [{ stack: [
      { row: [{ 'toggle-button': { label: '#try.low', behaviours: [{ 'format-text': { editor: '@handle.editor', command: 'subscript' } }] } }] },
      { 'rich-text-editor': { handle: 'editor', label: '#try.body' } },
    ] }],
  }),
  composition('try-tools', { events: { print: {} }, composition: [{ button: { label: '#try.print', 'on press': { raise: 'print' } } }] }),
  composition('try-print', {
    local: { asked: { shape: 'integer', start: 0 } },
    composition: [{ stack: [
      { 'try-tools': { 'on print': { set: { 'local.asked': { '@local.asked': 'plus', by: 1 } } } } },
      { text: { text: '#try.other' } },
      { stack: { behaviours: [{ 'print-when-asked': { asked: '@local.asked' } }], children: [{ text: { text: '#try.data' } }] } },
    ] }],
  }),
  composition('try-drop', {
    local: {
      list: { shape: { type: 'array', items: thing }, start: [{ key: 'a', name: 'Apple', lane: 'shelf' }] },
      lanes: { shape: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' } }, required: ['key'] } }, start: [{ key: 'shelf' }, { key: 'basket' }] },
      held: { shape: 'boolean', start: false },
    },
    composition: [{ stack: [
      { text: { text: '#try.zone', when: '@local.held' } },
      { stack: { each: '@local.lanes as lane', key: '@lane.key', handle: 'lane', behaviours: [{ 'move-between': { lane: '@lane.key', lanes: '@handle.lane' } }], 'on over': { set: { 'local.held': '@event.over' } }, 'on move': { set: { 'local.list': { '@local.list': 'changed', key: '@event.key', with: { lane: '@event.to' } } } }, children: [
        { text: { text: '@lane.key' } },
        { row: { each: { '@local.list': 'where', tests: [{ field: 'lane', is: 'equals', to: '@lane.key' }] }, as: 'one', key: '@one.key', children: [{ text: { text: '@one.name' } }] } },
      ] } },
    ] }],
  }),
  composition('try-edit', {
    props: { events: { type: 'array', items: item } },
    events: { save: { title: 'string', date: 'string', time: 'string' } },
    composition: [{ stack: [
      { text: { each: '@props.events as one', key: '@one.key', text: { '@one.title': 'join', with: ['@one.start', '@one.description'] } } },
      { form: { label: '#try.name', 'on submit': { raise: { save: { title: '@event.values.title', date: '@event.values.date', time: '@event.values.time' } } }, children: [{ stack: [
        { 'text-field': { name: 'title', value: 'Moved', label: '#try.title' } },
        { 'text-field': { name: 'date', value: '2026-03-11', label: '#try.date' } },
        { 'text-field': { name: 'time', value: '14:00', label: '#try.time' } },
        { button: { submits: true, label: '#try.save' } },
      ] }] } },
    ] }],
  }),
]);

const PAGE = [
  { 'try-editor': {} },
  { 'try-print': {} },
  { 'try-drop': {} },
  { 'try-edit': { events: '@state.cal.events', 'on save': { 'cal.save': { key: 'a', title: '@event.title', start: { '@event.date': 'date-at', time: '@event.time' } } } } },
  { form: { 'on submit': 'cal.book', children: [{ stack: [
    { 'text-field': { name: 'from', label: '#try.from' } },
    { 'text-field': { name: 'until', label: '#try.until' } },
    { button: { submits: true, label: '#try.go' } },
  ] }] } },
];

export function laneStateBundle(): unknown {
  const root = mkdtempSync(join(tmpdir(), 'ir-lane-state-def-'));
  for (const folder of ['definition', 'recipes', 'registered']) cpSync(join(import.meta.dir, '..', '..', '..', '..', folder), join(root, folder), { recursive: true });
  const put = (path: string, value: unknown): void => {
    mkdirSync(join(root, 'definition', path, '..'), { recursive: true });
    writeFileSync(join(root, 'definition', path), JSON.stringify(value));
  };
  for (const [path, value] of Object.entries(FILES)) put(path, value);
  put('pages/try-page.json', { name: 'try-page', level: 'page', kind: 'composition', route: '/try', purpose: 'Tried in a test.', activates: ['cal.save', 'cal.book'], composition: PAGE });
  put('words/en.json', { ...(JSON.parse(readFileSync(join(root, 'definition', 'words', 'en.json'), 'utf8')) as object), ...words });
  const bundle = webBundle(loadDefinition(join(root, 'definition')));
  rmSync(root, { recursive: true, force: true });
  return bundle;
}
