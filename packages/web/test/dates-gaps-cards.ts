/** The cards `dates-gaps.test.ts` draws in Chromium: calendars, pickers of periods, time columns and the clock face. */

const button = (label: unknown, more: object = {}) => ({ button: { label, ...more } });
const words = { previouslabel: 'Previous', nextlabel: 'Next' };
const range = { startprompt: 'Pick the first', endprompt: 'Pick the last' };
/** A page holds no local values, so each case is a block that does, and a page that places it. */
const page = (name: string, local: object, composition: unknown[]) => ({ name, level: 'block', kind: 'composition', purpose: 'Test.', local, composition });
const text = (start = '') => ({ shape: 'string', start, purpose: 'Test.' });
const flag = (start = false) => ({ shape: 'boolean', start, purpose: 'Test.' });
const quarters = { firstquarter: 'Q1', secondquarter: 'Q2', thirdquarter: 'Q3', fourthquarter: 'Q4' };

/** A field for a range of quarters: a button that says them, and the calendar recipe under it. */
const quarter = page('t-quarter', { open: flag(), from: text('2026-Q3'), to: text() }, [
  { stack: { gap: 2, align: 'start', children: [
    button({ '@local.from': 'join', with: '@local.from as quarter', between: 'none' }, { when: '@local.to' }),
    button('@local.from as quarter', { handle: 'trigger', expands: true, behaviours: [{ disclose: { open: '@local.open', panel: '@handle.panel' } }], 'on expand': { set: { 'local.open': '@event.open' } } }),
    { card: { emphasis: 'overlay', handle: 'panel', behaviours: [{ 'anchor-position': { anchor: '@handle.trigger', active: '@local.open' } }], children: [
      { calendar: { unit: 'quarter', zoom: true, pick: 'range', start: '@local.from', end: '@local.to', when: '@local.open', ...words, ...range, ...quarters, 'on change': { set: { 'local.from': '@event.start', 'local.to': '@event.end' } } } },
    ] } },
    { text: { text: '@local.to as quarter' } },
  ] } },
]);

/**
 * Two columns of a time picker in a panel its button opens. Each column's chosen row comes from the field's value until one is
 * pressed, is brought to the top of its column, and the times outside 09:15 to 17:30 are marked.
 */
const chosen = (part: 'hour' | 'minute') => ({ [`@local.${part}`]: 'or', else: { '@local.value': 'date-part', part } });
const column = (part: 'hour' | 'minute') => ({
  'scroll-box': { label: part, boxheight: 'sm', behaviours: [{ 'roving-focus': { orientation: 'vertical' } }, { 'scroll-to': { key: chosen(part) } }], children: [
    { 'toggle-button': {
      each: `@local.${part}s as one`, key: '@one.key', label: '@one.key', pressed: { '@one.key': 'equals', to: chosen(part) },
      disabled: part === 'hour' ? { '@one.key': 'time-out', min: '09:15', max: '17:30' } : { '@one.number': 'time-out', min: '09:15', max: '17:30', hour: chosen('hour') },
      reason: 'Closed', 'on change': { set: { [`local.${part}`]: '@one.key' } },
    } },
  ] },
});
const numbers = (values: number[]) => ({ shape: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, number: { type: 'integer' } }, required: ['key', 'number'] } }, start: values.map(number => ({ key: String(number), number })), purpose: 'Test.' });
const columns = (open: string | undefined) => ({ row: { gap: 2, narrow: 'keep', align: 'start', ...(open === undefined ? {} : { when: open }), children: [column('hour'), column('minute')] } });
const time = page('t-time', { open: flag(), value: text('14:45'), hour: text(), minute: text(), hours: numbers(Array.from({ length: 24 }, (_, at) => at)), minutes: numbers([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]) }, [
  { stack: { gap: 2, align: 'start', children: [
    button('Times', { handle: 'trigger', expands: true, behaviours: [{ disclose: { open: '@local.open', panel: '@handle.panel' } }], 'on expand': { set: { 'local.open': '@event.open' } } }),
    { card: { emphasis: 'overlay', handle: 'panel', behaviours: [{ 'anchor-position': { anchor: '@handle.trigger', active: '@local.open' } }], children: [columns('@local.open')] } },
  ] } },
]);

const weeks = page('t-weeks', { got: text(), from: text(), to: text() }, [
  { stack: { gap: 2, align: 'start', children: [
    { calendar: { pick: 'weeks', firstshown: '2027-03', zoom: true, firstday: 'monday', unavailable: '@local.closed', ...words, 'on change': { set: { 'local.got': { '@event.days': 'join', with: '', between: 'comma' } } } } },
    { text: { text: '@local.got', handle: 'got' } },
    { row: { gap: 2, children: [{ calendar: { pick: 'weekrange', firstshown: '2027-03', firstday: 'monday', unavailable: '@local.closed', ...words, ...range, 'on change': { set: { 'local.from': '@event.start', 'local.to': '@event.end' } } } }] } },
    { text: { text: { '@local.from': 'join', with: '@local.to' } } },
  ] } },
]);
Object.assign((weeks.local as Record<string, unknown>), { closed: { shape: [{ date: 'string', reason: 'string' }], start: [{ date: '2027-03-24', reason: 'Closed' }], purpose: 'Test.' } });

const first = page('t-first', { month: text(), bad: text() }, [
  { stack: { gap: 2, align: 'start', children: [
    { calendar: { unit: 'month', firstshown: '2028-01', unpick: true, zoom: true, titletone: 'text', presets: '@local.presets', ...words, 'on change': { set: { 'local.month': '@event.start' } } } },
    { text: { text: '@local.month' } },
    { calendar: { firstshown: '2027-05', unpick: true, error: '@local.bad', ...words, 'on change': { set: { 'local.bad': { '@event.start': 'match', to: '2027-05-04', then: 'Not that day', else: '' } } } } },
  ] } },
]);
Object.assign((first.local as Record<string, unknown>), { presets: { shape: [{ key: 'string', label: 'string', start: 'string' }], start: [{ key: 'a', label: 'March 2029', start: '2029-03' }], purpose: 'Test.' } });

const clock = page('t-clock', { view: text('hour'), hour: { shape: 'number', start: 3, purpose: 'Test.' } }, [
  { stack: { gap: 2, align: 'start', children: [
    { dial: { field: 'face', name: 'face', label: 'Time', look: 'clock', min: 1, max: 12, value: '@local.hour', 'on change': { set: { 'local.hour': '@event.value' } }, 'on done': { set: { 'local.view': 'minute' } } } },
    { text: { text: '@local.view' } },
  ] } },
]);

const held = page('t-content', {}, [
  { calendar: { firstshown: '2027-05', fullwidth: true, contentdates: '@local.dates', ...words, content: [{ tag: { each: '@local.events as one', key: '@one.key', label: '@one.title' } }] } },
]);
Object.assign((held.local as Record<string, unknown>), {
  events: { shape: [{ key: 'string', date: 'string', title: 'string' }], start: [{ key: 'a', date: '2027-05-04', title: 'Review' }, { key: 'b', date: '2027-05-04', title: 'Lunch' }, { key: 'c', date: '2027-06-08', title: 'Later' }], purpose: 'Test.' },
  dates: { shape: ['string'], start: ['2027-05-04', '2027-05-04', '2027-06-08'], purpose: 'Test.' },
});

const slots = page('t-slots', {}, [
  { stack: { gap: 2, children: [
    { 'field-label': { for: 'stay', text: 'Stay' } },
    { 'segment-field': { field: 'stay', name: 'from', endname: 'to', range: true, value: '2027-01-04', endvalue: '2027-01-08', startlabel: 'From', endlabel: 'To', emptylabel: 'Empty', 'slot end': [button('Pick')] } },
    { 'split-view': { start: 30, label: 'Width', narrowerlabel: 'Narrower', widerlabel: 'Wider', 'slot start': [{ text: { text: 'first pane' } }], end: [{ text: { text: 'second pane' } }] } },
  ] } },
]);

const BLOCKS = [quarter, time, weeks, first, clock, held, slots];
const PAGES = BLOCKS.map(({ name }) => ({ name: name.replace('t-', 'p-'), level: 'page', kind: 'composition', route: `/${name}`, purpose: 'Test page.', frame: 'plain', composition: [{ [name]: {} }] }));
export const CARDS = [...BLOCKS, ...PAGES];
