/**
 * The rules a text field holds what is typed to (0104): the input's own attributes, and the page's words for a value that
 * does not fit. In a fake DOM (happy-dom). Run by `field-rules.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'SVGElement', 'DocumentFragment'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
(await import('../../src/index.ts')).defineBlocks();

document.body.innerHTML = '<ir-text-field label="Code" name="code" digits="true" minlength="6" maxlength="6" invalid="Six digits."></ir-text-field>';
const field = document.querySelector('ir-text-field') as unknown as HTMLElement;
const input = field.querySelector('input') as HTMLInputElement;
const typed = (value: string): string => {
  input.value = value;
  input.dispatchEvent(new window.Event('input') as unknown as Event);
  return input.validationMessage;
};
const attributes = Object.fromEntries(['pattern', 'inputmode', 'minlength', 'maxlength'].map(name => [name, input.getAttribute(name)]));
const letters = typed('abcdef');
const good = typed('123456');
input.setCustomValidity('Said elsewhere.');
const theirs = typed('654321');
console.log(JSON.stringify({ attributes, letters, good, theirs }));
