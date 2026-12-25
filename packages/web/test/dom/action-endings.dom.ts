/**
 * How an action ends (0093): buttons that share one save are held together, one row of a long list at a time, and the steps
 * after an action run only when it worked. Drawn by `<ir-page>` and by `drawPage`, in a fake DOM (happy-dom). Run by
 * `action-endings.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'SubmitEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLDialogElement', 'HTMLFormElement', 'HTMLButtonElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
(await import('../../src/index.ts')).defineBlocks();
const { definePage } = await import('../../src/render/page-element.ts');
const { drawPage } = await import('../../src/render/render-page.ts');
const { createContractLayer } = await import('../../src/contract/layer.ts');
const { generate } = await import('../../../generate/src/index.ts');
const { loadDefinition } = await import('@inregister/definition');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };

const bind = (path: string): unknown => ({ $bind: path });
const COUNT = 300;
const marks = {
  name: 'row-marks',
  level: 'block',
  kind: 'composition',
  purpose: 'A star and a pass that change one row.',
  text: {},
  props: { row: { type: 'string' }, extra: { type: 'boolean' } },
  events: { star: { type: 'object', properties: {} }, pass: { type: 'object', properties: {} } },
  composition: [
    {
      use: 'row',
      behaviours: [{ use: 'hold-together' }],
      slots: {
        items: [
          { use: 'toggle-button', text: { label: 'Star' }, on: { change: { raise: 'star' } } },
          { use: 'button', text: { label: 'Pass' }, on: { press: { raise: 'pass' } } },
          { use: 'button', when: bind('props.extra'), text: { label: 'Late' } },
        ],
      },
    },
  ],
};
const page = (name: string, composition: readonly unknown[]) => ({ name, level: 'page', kind: 'composition', route: `/${name}`, purpose: 'Test page.', frame: 'plain', data: { list: { call: 'rows.list' } }, composition });
const args = { row: bind('row.id') };
const pages = [
  page('list-test', [{ use: 'stack', slots: { items: [{ use: 'row-marks', each: bind('data.list.rows'), as: 'row', key: bind('row.id'), props: { row: bind('row.id'), extra: bind('data.list.extra') }, on: { star: { action: 'rows.star', args }, pass: { action: 'rows.pass', args } } }] } }]),
  page('steps-test', [
    { use: 'button', text: { label: 'Save' }, on: { press: [{ action: 'rows.star', args: { row: 'one' } }, { action: 'rows.next' }] } },
    { use: 'button', text: { label: 'Unknown' }, on: { press: [{ action: 'rows.none' }, { action: 'rows.next' }] } },
  ]),
];

const calls: { name: string; input: unknown; settle(fails: boolean): void }[] = [];
const client = {
  call: (name: string, input: unknown): Promise<unknown> => new Promise((resolve, reject) => calls.push({ name, input, settle: fails => (fails ? reject(new Error('The API failed.')) : resolve({})) })),
};
const action = (call: string) => ({ purpose: 'Saves.', call });
const layer = createContractLayer({
  client: client as never,
  state: {},
  actions: { 'rows.star': action('rows.star'), 'rows.pass': action('rows.pass'), 'rows.next': action('rows.next') } as never,
  calls: { 'rows.star': {}, 'rows.pass': {}, 'rows.next': {} } as never,
});
const definition = { ...bundle, entries: { ...bundle.entries, 'row-marks': marks, ...Object.fromEntries(pages.map(one => [one.name, one])) } } as never;

// Each row says when it is read, so a walk over the list is seen.
let reads = 0;
const rows = Array.from({ length: COUNT }, (_, index) => ({
  get id() {
    reads += 1;
    return `row-${index}`;
  },
}));

definePage();
const element = document.createElement('ir-page') as InstanceType<typeof import('../../src/render/page-element.ts').IrPage>;
element.definition = definition;
element.setAttribute('route', '/list-test');
element.contract = layer;
element.data = { list: { rows, extra: false } };
document.body.append(element);

const wait = (ms = 0): Promise<void> => new Promise(done => setTimeout(done, ms));
await wait(50);
// A long page is drawn in steps (0121): it is whole once this mark has gone.
while (element.hasAttribute('data-ir-drawing')) await wait(10);

// Every redraw of every block, and every change to the page, by the row it is in.
const rowsDrawn = [...element.querySelectorAll('ir-row')];
const rowOf = (node: Node): number => rowsDrawn.findIndex(row => row.contains(node));
let redrawn: number[] = [];
for (const tag of ['ir-button', 'ir-toggle-button', 'ir-row', 'ir-stack']) {
  const proto = (customElements.get(tag) as unknown as { prototype: { update(): void } }).prototype;
  const update = proto.update;
  proto.update = function (this: HTMLElement) {
    redrawn.push(rowOf(this));
    update.call(this as never);
  };
}
let changed: number[] = [];
new MutationObserver(records => changed.push(...records.map(record => rowOf(record.target as unknown as Node)))).observe(element, { attributes: true, childList: true, characterData: true, subtree: true });

const button = (row: number, label: string): HTMLButtonElement => [...(rowsDrawn[row]?.querySelectorAll('button') ?? [])].find(one => one.textContent?.trim() === label) as HTMLButtonElement;
const look = (one: HTMLButtonElement) => ({ busy: one.getAttribute('aria-busy') === 'true', off: one.getAttribute('aria-disabled') === 'true', spinner: one.querySelector('[data-ir-ring]') !== null, faded: one.querySelector('.ir\\:opacity-0') !== null, reason: one.closest('ir-row')?.querySelector('[data-ir-reason]') !== null });
const only = (list: readonly number[]): number[] => [...new Set(list)].sort((one, two) => one - two);
const seen: Record<string, unknown> = { rows: rowsDrawn.length };

// The star of one row is pressed. Its pass is held; the next row works on its own.
reads = 0;
button(7, 'Pass').focus();
button(7, 'Star').click();
button(7, 'Pass').click();
const atOnce = calls.length;
await wait(250);
button(7, 'Pass').click();
button(7, 'Star').click();
seen['held'] = { atOnce, asked: calls.map(one => [one.name, one.input]), star: look(button(7, 'Star')), pass: look(button(7, 'Pass')), focus: document.activeElement === button(7, 'Pass'), next: look(button(8, 'Pass')) };
calls[0]?.settle(false);
await wait(20);
seen['freed'] = { star: look(button(7, 'Star')), pass: look(button(7, 'Pass')) };
seen['cost'] = { reads, redrawn: only(redrawn), draws: redrawn.length, changed: only(changed) };

// The other way round, and a save that fails lets go. The spinner is on the pressed button alone.
const from = calls.length;
button(3, 'Pass').click();
await wait(250);
seen['other'] = { star: look(button(3, 'Star')), pass: look(button(3, 'Pass')) };
// Two rows at once are held apart.
button(4, 'Star').click();
await wait(5);
calls[from]?.settle(true);
await wait(20);
button(3, 'Star').click();
await wait(5);
button(4, 'Pass').click();
await wait(5);
seen['failed'] = { star: look(button(3, 'Star')), asked: calls.slice(from).map(one => one.name) };
calls.slice(from).forEach(one => one.settle(false));
await wait(20);

// A button the page draws while the save is out is held too.
button(5, 'Star').click();
await wait(5);
element.data = { list: { rows, extra: true } };
// Drawing a button in every row takes a while here, and the brand's wait starts after it.
await wait(20);
await wait(250);
seen['late'] = look(button(5, 'Late'));
calls.at(-1)?.settle(false);
await wait(20);
seen['lateFreed'] = look(button(5, 'Late'));

// The page is left while a save is out: the rest of the row is let go, and the late answer changes nothing.
const star = button(9, 'Star');
const pass = button(9, 'Pass');
star.click();
await wait(250);
const before = look(pass);
element.setAttribute('route', '/steps-test');
await wait(30);
seen['left'] = { before, after: look(pass) };
calls.at(-1)?.settle(true);
await wait(20);

// Steps after an action: on `ir-page`, and on a page drawn by a framework through `drawPage`.
type Outcome = 'works' | 'fails';
const press = async (root: Element, label: string, ends?: Outcome): Promise<string[]> => {
  const start = calls.length;
  ([...root.querySelectorAll('button')].find(one => one.textContent?.trim() === label) as HTMLButtonElement).click();
  await wait(5);
  if (ends !== undefined) calls[start]?.settle(ends === 'fails');
  await wait(20);
  const asked = calls.slice(start);
  for (const one of asked) one.settle(false);
  await wait(20);
  return asked.map(one => one.name);
};
const stepsOn = async (root: Element) => ({ works: await press(root, 'Save', 'works'), fails: await press(root, 'Save', 'fails'), unknown: await press(root, 'Unknown') });
seen['page'] = await stepsOn(element);
const drawInto = (onAction: (request: Parameters<typeof layer.run>[0]) => void | Promise<unknown>): HTMLElement => {
  const target = document.createElement('div');
  document.body.append(target);
  drawPage(target, { definition, page: 'steps-test', onAction });
  return target;
};
seen['drawn'] = await stepsOn(drawInto(request => layer.run(request)));
// A host with no contract layer: a run that ends has worked, and one that throws has not.
const host = async (ends: () => void | Promise<unknown>): Promise<string[]> => {
  const asked: string[] = [];
  const target = drawInto(request => {
    asked.push(request.action);
    return ends();
  });
  await wait(5);
  ([...target.querySelectorAll('button')][0] as HTMLButtonElement).click();
  await wait(20);
  return asked;
};
seen['host'] = { nothing: await host(() => undefined), ends: await host(() => Promise.resolve()), throws: await host(() => Promise.reject(new Error('no'))) };

console.log(JSON.stringify({ ...seen, errors }));
process.exit(0);
