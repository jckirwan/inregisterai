/** The page `wake-turns.test.ts` draws on a server and wakes: the atoms that draw in a turn of their own (issue 445). */
import type { WebDefinition } from '../../src/definition.ts';

const given = (name: string): { $bind: string } => ({ $bind: `content.${name}` });
const node = { value: { type: 'string' }, label: { type: 'string' } };
const tree = { type: 'array', items: { type: 'object', properties: node } };

export const turnsPage = {
  name: 'wake-turns',
  level: 'page',
  kind: 'composition',
  route: '/turns',
  purpose: 'Test page.',
  content: {
    key: 'turns',
    handedIn: true,
    shape: {
      type: 'object',
      properties: {
        events: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, title: { type: 'string' }, start: { type: 'string' }, end: { type: 'string' } } } },
        rows: { type: 'array', items: { type: 'object', properties: { month: { type: 'string' }, sales: { type: 'number' } } } },
        series: { type: 'array', items: { type: 'object', properties: { value: { type: 'string' } } } },
        items: tree,
        picked: { type: 'array', items: { type: 'string' } },
      },
      required: ['events', 'rows', 'series', 'items', 'picked'],
    },
  },
  composition: [
    { use: 'schedule', props: { events: given('events'), start: '2026-06-01', from: 8, to: 12 }, text: { label: 'Plan' } },
    { use: 'schedule', part: true, props: { events: given('events'), start: '2026-06-01', from: 8, to: 12 }, text: { label: 'Apart' } },
    { use: 'plot', props: { rows: given('rows'), x: 'month', series: given('series') }, text: { label: 'Sales' } },
    { use: 'plot', props: { rows: given('rows'), x: 'month', series: given('series'), look: 'radar' }, text: { label: 'Round' } },
    { use: 'data-tree', props: { items: given('items'), endrows: ['a'] }, text: { label: 'Folders' }, slots: { ends: [{ use: 'badge', text: { label: 'New' } }] } },
    { use: 'form', props: { name: 'choose' }, slots: { body: [{ use: 'data-tree', props: { items: given('items'), drop: true, name: 'folder', select: 'one', selected: given('picked') }, text: { label: 'Folder', placeholder: 'Choose' } }] } },
  ],
};

export const otherPage = { name: 'wake-other', level: 'page', kind: 'composition', route: '/other', purpose: 'Test page.', composition: [{ use: 'text', text: { text: 'Another page' } }] };

export const FIRST = {
  events: [
    { id: 'a', title: 'Planning', start: '2026-06-01T09:00', end: '2026-06-01T10:00' },
    { id: 'b', title: 'Review', start: '2026-06-01T10:30', end: '2026-06-01T11:30' },
  ],
  rows: [{ month: 'Jan', sales: 3 }, { month: 'Feb', sales: 5 }, { month: 'Mar', sales: 4 }],
  series: [{ value: 'sales' }],
  items: [{ value: 'a', label: 'Apples' }, { value: 'b', label: 'Bananas' }, { value: 'c', label: 'Cherries' }],
  picked: ['b'],
};
export const LATER = { ...FIRST, events: [FIRST.events[0]!, { ...FIRST.events[1]!, title: 'Retro' }], picked: ['c'] };

export const withTurnsPages = (definition: WebDefinition): WebDefinition => ({ ...definition, entries: { ...definition.entries, [turnsPage.name]: turnsPage, [otherPage.name]: otherPage } }) as unknown as WebDefinition;
