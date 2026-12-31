/** Tags in a field, mentions, masks and file faces (0194), in a fake DOM. Run by `typing.test.ts`. Prints one JSON line. */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'SVGElement', 'DocumentFragment', 'matchMedia', 'InputEvent'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { behaviour: tagEntry } = await import('../../src/behaviours/tag-entry.ts');
const { behaviour: mentions } = await import('../../src/behaviours/mentions.ts');

const make = <T extends HTMLElement = HTMLElement>(name: string, set: Record<string, string> = {}, inside: Element = document.body): T => {
  const element = document.createElement(name) as T;
  for (const [key, value] of Object.entries(set)) element.setAttribute(key, value);
  inside.append(element);
  return element;
};
const context = (element: HTMLElement, control: () => HTMLElement, raise: (event: string, detail?: Record<string, unknown>) => void, items: () => unknown[] = () => []) =>
  ({ element, control, controlOf: (one: HTMLElement) => one.querySelector<HTMLElement>('input, textarea') ?? one, items, cells: () => [], raise, motion: () => 0, lessMotion: () => true, time: (_: string, other: number) => other, announce: () => {}, rightToLeft: () => false }) as never;
const key = (target: Element, name: string): void => void target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
const typed = (field: HTMLInputElement | HTMLTextAreaElement, words: string): void => {
  field.value = words;
  field.setSelectionRange?.(words.length, words.length);
  field.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
};
const seen: Record<string, unknown> = {};
const tick = (): Promise<void> => new Promise(done => setTimeout(done, 30));

// Tags.
const holder = make('div');
const box = make<HTMLInputElement>('input', {}, holder);
let added: { entries: string[]; items: { key: string }[] }[] = [];
const attached = tagEntry.attach(context(holder, () => box, (event, detail) => void (event === 'add' && added.push(detail as never))));
attached.update({ split: ' ' });
typed(box, 'a a');
key(box, ' ');
seen['split'] = [added[0]?.entries, new Set(added[0]?.items.map(item => item.key)).size];
added = [];
attached.update({ leaving: true });
typed(box, 'later');
box.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
seen['leaving'] = added[0]?.entries;
added = [];
attached.update({ closed: true });
typed(box, 'no');
key(box, 'Enter');
seen['closed'] = added.length;

// A mask that restores, and a number that steps.
const colour = make('ir-text-field', { label: 'Colour', name: 'c', mask: '******', maskletters: 'abcdef', restore: 'true', invalid: 'Six letters or digits', value: 'ff0000' });
await tick();
const hex = colour.querySelector('input') as HTMLInputElement;
typed(hex, 'ff');
hex.dispatchEvent(new FocusEvent('blur'));
seen['restored'] = [hex.value, colour.querySelector('[role="status"]')?.textContent];
const amount = make('ir-text-field', { label: 'Amount', name: 'a', format: 'thousands', decimals: '2', step: '0.5', value: '10' });
await tick();
const number = amount.querySelector('input') as HTMLInputElement;
key(number, 'ArrowUp');
seen['spun'] = [number.getAttribute('role'), number.value, number.getAttribute('aria-valuenow')];

// File faces.
const boxed = make('ir-file-field', { field: 'f', name: 'f', drawn: 'box', placeholder: 'Pick a file' });
await tick();
const face = boxed.querySelector('[data-ir-file-face="box"]');
seen['box'] = [face?.querySelector('span')?.textContent, face?.querySelector('input[type="file"]') !== null];
const area = make('ir-file-field', { field: 'g', name: 'g', drawn: 'area', button: 'Drop or choose', hint: 'PDF only' });
await tick();
const spans = [...(area.querySelectorAll('[data-ir-file-face="area"] > span') as unknown as Iterable<HTMLElement>)];
seen['area'] = [spans[0]?.textContent, spans[1]?.textContent, (area.querySelector('input')?.getAttribute('aria-describedby') ?? '').includes(spans[1]?.id ?? '-')];

// Mentions.
const around = make('div');
const words = make<HTMLTextAreaElement>('textarea', { id: 'words' }, around);
const list = make('div', { id: 'names' }, around);
const ada = make('ir-option', { value: 'ada', label: 'Ada' }, list);
const items = () => [{ element: ada, control: ada, key: 'ada' }];
mentions.attach(context(list, () => list, () => {}, items)).update({ field: 'words' });
typed(words, 'hi @a');
key(words, 'Enter');
const put = words.value;
words.setSelectionRange(put.length - 1, put.length - 1);
key(words, 'Backspace');
seen['mention'] = [put, words.value];

console.log(JSON.stringify({ ...seen, errors }));
