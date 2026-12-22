/**
 * A button inside a composition waits for its save (issue 368): the composition raises its event, the page ties that to an
 * action, and the run of the action comes back to the block that was pressed, through any depth of compositions.
 * Drawn by `<ir-page>` with a contract layer, in a fake DOM (happy-dom). Run by `composed-saves.test.ts`. Prints one JSON line.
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
const { createContractLayer } = await import('../../src/contract/layer.ts');
const { generate } = await import('../../../generate/src/index.ts');
const { loadDefinition } = await import('@inregister/definition');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };

const bind = (path: string): unknown => ({ $bind: path });
const plain = { shape: 'plain', required: true, purpose: 'Words.' };
const composition = (name: string, text: readonly string[], nodes: readonly unknown[], events: readonly string[] = ['saved']) => ({
  name,
  level: 'block',
  kind: 'composition',
  purpose: 'Test part.',
  text: Object.fromEntries(text.map(one => [one, plain])),
  local: { pressed: { shape: { type: 'boolean' }, start: false } },
  events: Object.fromEntries(events.map(one => [one, { type: 'object', properties: {} }])),
  composition: [{ use: 'stack', slots: { items: nodes } }],
});
const raise = { raise: 'saved' };
const mark = { set: { 'local.pressed': true } };
const labelled = { label: bind('text.label') };

const parts = [
  composition('one-button', ['label'], [{ use: 'button', text: labelled, on: { press: raise } }]),
  composition('one-toggle', ['label'], [{ use: 'toggle-button', text: labelled, on: { change: raise } }]),
  // Two deep, the raise one step of several.
  composition('two-deep', ['label'], [{ use: 'one-toggle', text: labelled, on: { saved: [mark, raise, mark] } }]),
  composition('three-deep', ['label'], [{ use: 'two-deep', text: labelled, on: { saved: raise } }]),
  // An action of its own first, then the raise: the press waits for both.
  composition('then-raise', ['label'], [{ use: 'button', text: labelled, on: { press: [{ action: 'rows.first' }, raise] } }]),
  composition('one-form', ['label'], [{ use: 'form', slots: { body: [{ use: 'button', props: { submits: true }, text: labelled }] }, on: { submit: raise } }]),
];
const uses = (use: string, label: string, tied = true) => ({ use, text: { label }, ...(tied ? { on: { saved: { action: 'rows.save' } } } : {}) });
const page = {
  name: 'saves-test',
  level: 'page',
  kind: 'composition',
  route: '/saves-test',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [uses('one-button', 'One'), uses('one-toggle', 'Toggle'), uses('two-deep', 'Two'), uses('three-deep', 'Three'), uses('then-raise', 'Then'), uses('one-form', 'Form'), uses('one-button', 'Quiet', false), uses('three-deep', 'Quiet deep', false)],
};

const calls: { name: string; settle(fails: boolean): void }[] = [];
const client = {
  call: (name: string): Promise<unknown> => new Promise((resolve, reject) => calls.push({ name, settle: fails => (fails ? reject(new Error('The API failed.')) : resolve({})) })),
};
const action = (call: string) => ({ purpose: 'Saves.', call });
const layer = createContractLayer({ client: client as never, state: {}, actions: { 'rows.save': action('rows.save'), 'rows.first': action('rows.first') } as never, calls: { 'rows.save': {}, 'rows.first': {} } as never });

definePage();
const element = document.createElement('ir-page') as InstanceType<typeof import('../../src/render/page-element.ts').IrPage>;
element.definition = { ...bundle, entries: { ...bundle.entries, [page.name]: page, ...Object.fromEntries(parts.map(one => [one.name, one])) } } as never;
element.setAttribute('route', page.route);
element.contract = layer;
document.body.append(element);

const wait = (ms = 0): Promise<void> => new Promise(done => setTimeout(done, ms));
await wait(20);
const button = (label: string): HTMLButtonElement => [...element.querySelectorAll('button')].find(one => one.textContent?.trim() === label) as HTMLButtonElement;
const busy = (label: string) => button(label).getAttribute('aria-busy') === 'true';

async function save(label: string, answers: readonly boolean[] = [false]): Promise<Record<string, unknown>> {
  const from = calls.length;
  button(label).click();
  await wait(220);
  const held = busy(label);
  // A second press while the first save is out.
  button(label).click();
  await wait(10);
  const asked = () => calls.slice(from).map(one => one.name);
  const second = asked();
  for (const [index, fails] of answers.entries()) {
    calls[from + index]?.settle(fails);
    await wait(10);
  }
  return { held, second, after: busy(label), asked: asked() };
}

const seen: Record<string, unknown> = {};
for (const label of ['One', 'Toggle', 'Two', 'Three', 'Form']) seen[label] = await save(label);
seen['failed'] = await save('Three', [true]);
seen['again'] = await save('Three');
seen['then'] = await save('Then', [false, false]);
// The first action fails. The button is free once everything has ended.
seen['thenFailed'] = await save('Then', [true, false]);
for (const label of ['Quiet', 'Quiet deep']) {
  const from = calls.length;
  button(label).click();
  await wait(220);
  seen[label] = { held: busy(label), calls: calls.length - from };
}
console.log(JSON.stringify({ ...seen, errors }));
process.exit(0);
