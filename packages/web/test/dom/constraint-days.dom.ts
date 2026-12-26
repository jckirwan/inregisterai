/**
 * `not-past` and `open-day` (0125, step 4): judged on an action's inputs and a slice, with days from a list or a reading
 * call, and shown by a page through `constraint.<name>`. In a fake DOM (happy-dom). Run by `constraints.test.ts`. Prints
 * one JSON line.
 */
import { Window } from 'happy-dom';
import { setSystemTime } from 'bun:test';

const window = new Window({ url: 'http://localhost/' });
for (const name of ['window', 'document', 'customElements', 'HTMLElement', 'Element', 'Node', 'CustomEvent', 'MutationObserver', 'CSSStyleSheet', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'Event', 'sessionStorage', 'localStorage'] as const) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
console.warn = () => undefined;
setSystemTime(new Date(2026, 2, 9, 12, 0));

const { createContractLayer } = await import('../../src/contract/layer.ts');
const { constraintDays } = await import('../../src/contract/days.ts');
const { resolveBind } = await import('../../src/render/resolve.ts');

const constraints = {
  'stay.from-today': { rule: 'not-past' },
  'stay.open': { rule: 'open-day', days: { call: 'closed.list' } },
  'stay.open-through': { rule: 'open-day', days: { call: 'closed.list' }, from: 'arrive' },
  'stay.holiday': { rule: 'open-day', days: [{ date: '2026-03-20', to: '2026-03-22' }] },
};
let asked = 0;
let sent = 0;
let answer: (value: unknown) => void = () => undefined;
const layer = createContractLayer({
  client: {
    call: (name: string) => {
      if (name !== 'closed.list') return (sent += 1), Promise.resolve({});
      asked += 1;
      return new Promise(resolve => (answer = resolve));
    },
  } as never,
  state: {} as never,
  constraints,
  actions: { 'stay.book': { purpose: 'x', call: 'stay.book', must: { arrive: ['stay.from-today', 'stay.open'], leave: ['stay.open-through', 'stay.holiday'] } } } as never,
  calls: {
    'stay.book': { purpose: 'x', backend: { method: 'POST', path: '/b' }, takes: { type: 'object', properties: { arrive: { type: 'string' }, leave: { type: 'string' } } }, returns: { type: 'object' } },
    'closed.list': { purpose: 'x', backend: { method: 'GET', path: '/c' }, returns: { type: 'array', items: { type: 'object', properties: { date: { type: 'string' }, reason: { type: 'string' } } } } },
  } as never,
});

const messageFor = (name: string): string => `said ${name}`;
const book = async (arrive: string, leave: string) => {
  const outcome = await layer.run({ action: 'stay.book', args: { arrive, leave }, messageFor });
  return { status: outcome.status, reason: (outcome as { reason?: string }).reason ?? null };
};

// Nothing has answered yet: the days refuse nothing, and nobody waits for them.
const early = await book('2026-03-11', '2026-03-13');
answer([{ date: '2026-03-12', reason: 'Painting' }]);
await new Promise(done => setTimeout(done, 10));
const past = await book('2026-03-08', '2026-03-10');
const closed = await book('2026-03-12', '2026-03-13');
const through = await book('2026-03-11', '2026-03-13');
const holiday = await book('2026-03-16', '2026-03-21');
const open = await book('2026-03-13', '2026-03-14');

const tree = constraintDays(constraints, name => `said ${name}`);
const scope = { vars: {}, constraints: tree } as never;
const bound = {
  days: resolveBind('constraint.stay.holiday.days', scope),
  today: resolveBind('constraint.stay.from-today.min', scope),
  none: resolveBind('constraint.stay.open.days', scope) ?? null,
};

// And a drawn page: a date field held to what the constraint holds it to.
const { join } = await import('node:path');
const { loadDefinition } = await import('@inregister/definition');
const { webBundle } = await import('../../../generate/src/web.ts');
const { defineBlocks } = await import('../../src/index.ts');
const { drawPage } = await import('../../src/render/render-page.ts');
const sample = loadDefinition(join(import.meta.dir, '..', '..', '..', '..', 'definition'));
const team = sample.entries['team-page'] as object;
const bundle = webBundle({
  ...sample,
  entries: { ...sample.entries, 'team-page': { ...team, data: {}, composition: [{ use: 'field-label', props: { for: 'arrive' }, text: { text: 'Arrive' } }, { use: 'date-field', props: { field: 'arrive', name: 'arrive', min: { $bind: 'constraint.stay.from-today.min' } } }] } },
  contract: { ...sample.contract, constraints },
} as never);
defineBlocks();
const target = document.body.appendChild(document.createElement('div'));
drawPage(target, { definition: bundle as never, page: 'team-page' });
const drawn = target.querySelector('input[name="arrive"]')?.getAttribute('min') ?? null;

console.log(JSON.stringify({ early, past, closed, through, holiday, open, asked, sent, bound, drawn }));
layer.close();
process.exit(0);
