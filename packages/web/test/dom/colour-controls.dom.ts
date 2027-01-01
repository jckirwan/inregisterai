/** The dial, the colour area and the gradient stops (0202, 0214) in a fake DOM. Run by `colour-controls.test.ts`. Prints one JSON line. */
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLInputElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'matchMedia', 'HTMLTextAreaElement', 'HTMLSelectElement', 'HTMLButtonElement', 'HTMLImageElement', 'PointerEvent', 'ShadowRoot', 'Document', 'DocumentFragment'];
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineBlocks } = await import('../../src/blocks/define.ts');
defineBlocks();

const tick = (): Promise<void> => new Promise(done => setTimeout(done, 20));
const heard: Record<string, unknown>[] = [];
const picked: Record<string, unknown>[] = [];
const made = async (name: string, attributes: Record<string, string>): Promise<HTMLElement> => {
  const element = document.createElement(name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  element.addEventListener('change', event => heard.push((event as CustomEvent<Record<string, unknown>>).detail));
  element.addEventListener('pick', event => picked.push((event as CustomEvent<Record<string, unknown>>).detail));
  document.body.append(element);
  await tick();
  return element;
};
const press = (element: Element | null | undefined, key: string): void => void element?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
const last = (): Record<string, unknown> => heard.at(-1) ?? {};

const dial = await made('ir-dial', { field: 'angle', name: 'angle', label: 'Angle', max: '359', wrap: 'true', value: '359' });
const range = dial.querySelector('input') as HTMLInputElement;
press(range, 'ArrowRight');
const turned = { controls: dial.querySelectorAll('input').length, type: range.type, name: range.name, value: range.value };
dial.setAttribute('disabled', 'true');
const off = range.getAttribute('name');

const ring = await made('ir-colour-area', { shape: 'ring', label: 'Hue', value: '#ff0000' });
press(ring.querySelector('[role="slider"]'), 'ArrowRight');
const hue = ring.querySelector('[role="slider"]')?.getAttribute('aria-valuenow');

const square = await made('ir-colour-area', { label: 'Shade', saturationlabel: 'S', brightnesslabel: 'B', value: 'hsl(120, 50%, 50%)', format: 'hsl' });
press(square.querySelector('[role="slider"]'), 'Home');
const grey = last()['value'];
const controls = square.querySelectorAll('input, button, select').length;

const strip = await made('ir-colour-area', { shape: 'strip', channel: 'alpha', label: 'Opacity', format: 'hexa', value: '#336699' });
press(strip.querySelector('[role="slider"]'), 'Home');
const clear = last()['value'];

const bad = (await made('ir-colour-area', { shape: 'chip', label: '', badwords: 'Not a colour', value: 'nope' })).querySelector('[role="alert"]')?.textContent;
const system = (await made('ir-colour-field', { name: 's', field: 's', value: 'rgb(51, 102, 153)' })).querySelector('input')?.value;

const gradient = await made('ir-gradient-field', { label: 'G', stoplabel: 'Stop' });
await tick();
const thumbs = (): Element[] => [...gradient.querySelectorAll('[role="slider"]')];
const first = [thumbs().length, picked[0]?.['value']];
press(thumbs()[0], 'Insert');
const added = [thumbs().length, last()['value']];
press(thumbs()[1], 'Delete');
press(thumbs()[1], 'Delete');
const removed = [thumbs().length, last()['value']];
press(thumbs()[0], 'ArrowRight');
const moved = last()['value'];
// What an add button does with `more`, and a remove button with `key`.
const stops = last()['stops'] as { key: string }[];
gradient.setAttribute('value', JSON.stringify([...stops, ...(last()['more'] as unknown[])]));
await tick();
const joined = [thumbs().length, last()['value']];
gradient.setAttribute('value', JSON.stringify(stops.slice(0, 1)));
await tick();
const kept = thumbs().length;

// The gradient-editor recipe, on a page of its own: drawn here, and taken over from what was drawn before the page was handed over.
const { loadDefinition } = await import('@inregister/definition');
const { webBundle } = await import('../../../generate/src/web.ts');
const { drawPage } = await import('../../src/render/render-page.ts');
const copy = mkdtempSync(join(tmpdir(), 'gradient-'));
cpSync(join(ROOT, 'definition'), copy, { recursive: true });
cpSync(join(ROOT, 'recipes', 'gradient-editor', 'blocks', 'gradient-editor.json'), join(copy, 'compositions', 'gradient-editor.json'));
const built = webBundle(loadDefinition(copy));
rmSync(copy, { recursive: true, force: true });
const words = Object.fromEntries(['label', 'stoplabel', 'addlabel', 'removelabel', 'addreason', 'removereason', 'wordslabel', 'huelabel', 'arealabel', 'saturationlabel', 'brightnesslabel', 'typedlabel', 'badwords'].map(name => [name, name]));
const editor = async (host: HTMLElement, props: Record<string, unknown>): Promise<void> => {
  const page = { name: 'editor-page', level: 'page', kind: 'composition', route: '/editor-page', purpose: 'Test page.', frame: 'plain', composition: [{ use: 'gradient-editor', props: { name: 'g', ...props }, text: words }] };
  drawPage(host, { definition: { ...built, entries: { ...(built.entries as object), 'editor-page': page } } as never, page: 'editor-page', language: 'en' });
  await tick();
  await tick();
};
const push = async (host: HTMLElement, name: string): Promise<void> => {
  ([...host.querySelectorAll('button')].find(one => one.textContent?.includes(name)) as HTMLElement).click();
  await tick();
};
const read = (host: HTMLElement) => ({
  stops: host.querySelectorAll('ir-gradient-field [role="slider"]').length,
  off: [...host.querySelectorAll('ir-button')].map(one => (one.querySelector('button')?.getAttribute('aria-disabled') === 'true' ? (one.querySelector('[data-ir-reason]')?.textContent ?? '') : '')),
});
const fresh = (): HTMLElement => {
  const host = document.createElement('div');
  document.body.replaceChildren(host);
  return host;
};

let host = fresh();
await editor(host, {});
const two = read(host);
await push(host, 'addlabel');
const three = read(host);
await push(host, 'removelabel');
const again = read(host);
const full = fresh();
await editor(full, { value: Array.from({ length: 32 }, (_, at) => ({ at: at * 3, colour: '#000000' })) });
const most = read(full);

// As a server's page arrives: the elements are there and upgrade first, and the page is handed over later.
host = fresh();
await editor(host, {});
const drawn = host.innerHTML;
host = fresh();
host.innerHTML = drawn;
await tick();
await editor(host, {});
await push(host, 'addlabel');
const taken = read(host);

console.log(JSON.stringify({ two, three, again, most, taken, turned, off, hue, grey, controls, clear, bad, system, first, added, removed, moved, joined, kept }));
process.exit(0);
