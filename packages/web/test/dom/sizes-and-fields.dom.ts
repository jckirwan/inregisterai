/**
 * Field words and settings, and the brand's button and field sizes (#228), drawn in a real DOM (happy-dom).
 * Run in its own process by `sizes-and-fields.test.ts`. It prints one JSON line with what it saw, so the test can check it.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLButtonElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
defineRegistered();

function block(tag: string, attributes: Readonly<Record<string, string>> = {}): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  document.body.append(element);
  return element;
}

function option(value: string, label: string): HTMLElement {
  const element = document.createElement('ir-option');
  element.setAttribute('value', value);
  element.setAttribute('label', label);
  element.dataset.irSlot = 'options';
  return element;
}

const wait = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 100));

// A text field with a placeholder word and a starting value.
const field = block('text-field', { label: 'Name', name: 'name', placeholder: 'Ada Lovelace', value: 'Grace' });
await wait();
const input = field.querySelector('input') as HTMLInputElement;
const start = { placeholder: input.placeholder, value: input.value };
// A person types; a change to another setting keeps what they typed.
input.value = 'typed';
field.setAttribute('placeholder', 'Someone');
await wait();
const kept = { placeholder: input.placeholder, value: input.value };
// A new starting value from the page is handed over.
field.setAttribute('value', 'Hopper');
await wait();
const handed = input.value;
field.removeAttribute('placeholder');
await wait();
const noPlaceholder = input.hasAttribute('placeholder');

// A select with a placeholder word and no value starts on the placeholder, which cannot be picked.
const select = document.createElement('ir-select');
select.setAttribute('field', 'size');
select.setAttribute('name', 'size');
select.setAttribute('placeholder', 'Choose a size');
select.append(option('s', 'Small'), option('m', 'Medium'));
document.body.append(select);
await wait();
const native = select.querySelector('select') as HTMLSelectElement;
const first = native.options[0];
const placeholderOption = { count: native.options.length, text: first?.textContent ?? '', value: first?.value ?? null, disabled: first?.disabled ?? false, selected: native.value };
// With a value, the value is picked and the placeholder stays first.
const picked = document.createElement('ir-select');
picked.setAttribute('field', 'size2');
picked.setAttribute('name', 'size2');
picked.setAttribute('placeholder', 'Choose a size');
picked.setAttribute('value', 'm');
picked.append(option('s', 'Small'), option('m', 'Medium'));
document.body.append(picked);
await wait();
const pickedNative = picked.querySelector('select') as HTMLSelectElement;
const withValue = { count: pickedNative.options.length, value: pickedNative.value };
// With no placeholder, no empty choice is added.
const plain = document.createElement('ir-select');
plain.setAttribute('field', 'size3');
plain.setAttribute('name', 'size3');
plain.append(option('s', 'Small'));
document.body.append(plain);
await wait();
const plainCount = (plain.querySelector('select') as HTMLSelectElement).options.length;

// The maxwidth step lands on the block, on every block that takes it.
const widths: Record<string, boolean> = {};
for (const tag of ['text-field', 'select', 'number-field', 'date-field', 'time-field', 'file-field', 'text-area', 'slider', 'button', 'card']) {
  const attributes: Record<string, string> = { maxwidth: 'narrow', label: 'L', field: `w-${tag}`, name: `w-${tag}` };
  const made = block(tag, attributes);
  await wait();
  widths[tag] = made.classList.contains('ir-maxwidth-narrow');
}

// A button reads the brand's button height and padding; a density step sets the height alone.
const plainButton = block('button', { label: 'Save' });
const roomyButton = block('button', { label: 'Save', density: 'roomy' });
const compactButton = block('button', { label: 'Save', density: 'compact' });
await wait();
const classes = (element: HTMLElement, tag: string): string[] => [...(element.querySelector(tag)?.classList ?? [])];
const buttons = { plain: classes(plainButton, 'button'), roomy: classes(roomyButton, 'button'), compact: classes(compactButton, 'button') };
const fieldClasses = { text: classes(field, 'input'), date: classes(block('date-field', { field: 'd', name: 'd' }), 'input') };

console.log(JSON.stringify({ start, kept, handed, noPlaceholder, placeholderOption, withValue, plainCount, widths, buttons, fieldClasses }));
