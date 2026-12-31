/** The dial, the colour area and the gradient stops (0202, 0214) in a fake DOM. Run by `colour-controls.test.ts`. Prints one JSON line. */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLInputElement', 'Element', 'Node', 'Text', 'CustomEvent', 'Event', 'KeyboardEvent', 'MutationObserver', 'customElements', 'getComputedStyle'];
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

console.log(JSON.stringify({ turned, off, hue, grey, controls, clear, bad, system, first, added, removed, moved, joined, kept }));
process.exit(0);
