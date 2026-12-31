/**
 * Atoms given hostile or very large data, drawn in a fake DOM (happy-dom). Run in its own process by `security-atoms.test.ts`.
 * Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/here', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLImageElement', 'HTMLAnchorElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLButtonElement', 'HTMLTextAreaElement', 'HTMLSelectElement', 'HTMLDialogElement', 'HTMLDetailsElement', 'HTMLFormElement', 'SVGElement', 'DocumentFragment', 'CSS'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
Reflect.set(globalThis, 'matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
(await import('../../src/blocks/define.ts')).defineBlocks();
const { useDefinition, currentDefinition } = await import('../../src/defaults.ts');
const { definition } = await import('../../src/definition.ts');
const { toText } = await import('../../src/server/to-text.ts');
useDefinition({ ...definition, manifest: { ...definition.manifest, frameHosts: ['example.com'] } } as never);

const wait = (ms = 15): Promise<void> => new Promise(done => setTimeout(done, ms));
const put = async (tag: string, settings: Record<string, string>, props: Record<string, unknown> = {}): Promise<HTMLElement> => {
  const one = document.createElement(tag);
  for (const [name, value] of Object.entries(settings)) one.setAttribute(name, value);
  Object.assign(one, props);
  document.body.replaceChildren(one);
  await wait();
  return one;
};
const seen: Record<string, unknown> = { hosts: currentDefinition()?.manifest.frameHosts };

// A frame let do less is a new frame, since the loaded document keeps what it was given.
const embed = await put('ir-embed', { label: 'Map', src: 'https://example.com/a', runs: 'true', forms: 'true' });
const first = embed.querySelector('iframe')!;
embed.removeAttribute('runs');
await wait();
const second = embed.querySelector('iframe')!;
seen['embed'] = { replaced: first !== second, gone: !first.isConnected, sandbox: second.getAttribute('sandbox'), src: second.getAttribute('src'), frames: embed.querySelectorAll('iframe').length };
toText.now += 1;
const drawn = await put('ir-embed', { label: 'Map', src: 'https://example.com/a', runs: 'true' });
toText.now -= 1;
seen['server'] = drawn.querySelector('iframe')?.getAttribute('src') ?? null;

const tree = await put('ir-data-tree', { label: 'Files' }, { items: [{ value: 'a\ud800', label: 'Bad' }, { value: 'b', label: 'Good' }] });
seen['tree'] = tree.querySelectorAll('[role="treeitem"]').length;

const gradient = await put('ir-gradient-field', { label: 'Sky', name: 'sky', value: JSON.stringify(Array.from({ length: 500 }, (_, at) => ({ at: at % 100, colour: '#000000' }))) });
seen['stops'] = gradient.querySelectorAll('[data-ir-stop]').length;

const from = performance.now();
await put('ir-code-sample', { label: 'Code', code: 'a\nb', marked: Array.from({ length: 5000 }, () => '1-9999').join(',') });
seen['numbered'] = performance.now() - from < 2000;

const flows = await import('../../src/blocks/plot-shapes.ts');
const rows = Array.from({ length: 4000 }, (_, at) => ({ from: `n${at}`, to: `n${at + 1}`, v: 1 }));
const started = performance.now();
const made = flows.flows({ width: 600, height: 400, em: 12, rtl: false, rows, id: 'x', series: [{ value: 'v', colour: 1 }], labels: [], names: [], write: () => '' } as never, 'from', 'to');
seen['flows'] = { quick: performance.now() - started < 2000, spots: made.spots.length };

const schedule = await put('ir-schedule', { label: 'Bookings', start: '2026-06-01', follows: 'Follows', view: 'days' }, { events: [{ id: 'a', title: 'A', start: '2026-06-01T09:00' }, { id: 'b', title: 'B', start: '2026-06-02T09:00', after: Array.from({ length: 5000 }, () => 'a') }] });
seen['after'] = (schedule.querySelector('[data-ir-event="b"]')?.getAttribute('aria-description') ?? '').split(', ').length;

// Words said into a password field would be handed to the page, so dictation does not start on one.
let started_ = 0;
Object.assign(window, { SpeechRecognition: class { start(): void { started_ += 1; } stop(): void {} abort(): void {} } });
const { behaviour } = await import('../../src/behaviours/dictate.ts');
const dictation = (type: string): number => {
  const [button, password] = [document.createElement('button'), document.createElement('input')];
  password.type = type;
  document.body.replaceChildren(button, password);
  password.id = 'secret';
  const attached = behaviour.attach({ element: button, control: () => button, controlOf: () => password, raise: () => undefined, rightToLeft: () => false } as never) as { update(reads: object): void; detach(): void };
  const before = started_;
  attached.update({ field: 'secret' });
  button.click();
  attached.detach();
  return started_ - before;
};
seen['dictate'] = [dictation('text'), dictation('password')];

const window_ = document.createElement('ir-overlay');
const said = document.createElement('p');
said.id = 'a\nb';
window_.append(said);
window_.setAttribute('label', 'Window');
window_.setAttribute('describedby', said.id);
document.body.replaceChildren(window_);
await wait();
seen['describedby'] = window_.querySelector('dialog')?.getAttribute('aria-describedby') ?? null;

const points = Array.from({ length: 700_000 }, (_, at) => [at % 360, at % 80]);
const shapeRows = [{ where: { type: 'LineString', coordinates: points }, v: 1 }];
try {
  flows.map({ width: 600, height: 400, em: 12, rtl: false, rows: shapeRows, id: 'x', series: [{ value: 'v', colour: 1 }], labels: ['a'], names: [], write: () => '' } as never, { shape: 'where', mercator: false, zoom: 2, centre: 0 });
  seen['border'] = 'drawn';
} catch (error) {
  seen['border'] = String(error);
}

seen['errors'] = errors.filter(said => !said.includes('embed left out'));
console.log(JSON.stringify(seen));
process.exit(0);
