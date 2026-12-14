/**
 * The mixed checkbox, drawn and used in a real DOM (happy-dom).
 * Run in its own process by `interactive-blocks.test.ts`. It prints one JSON line with what it saw, so the test can check it.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'KeyboardEvent', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
defineRegistered();

/** Makes a block with settings, and puts it on the page. */
function block(tag: string, attributes: Readonly<Record<string, string>> = {}, parent: Element = document.body): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  parent.append(element);
  return element;
}

/** Makes a block that is not on the page yet, marked with the slot it fills, the way the page drawer hands blocks over. */
function slotted(tag: string, attributes: Readonly<Record<string, string>>, slot?: string): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (slot !== undefined) element.dataset.irSlot = slot;
  return element;
}

const wait = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 60));

/** Presses a key on whatever has focus, or on the given element. */
function press(key: string, on: Element | null = document.activeElement): boolean {
  const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  (on ?? document.body).dispatchEvent(event as unknown as Event);
  return event.defaultPrevented;
}

const focused = (): string => document.activeElement?.textContent ?? '';
const attr = (element: Element | null | undefined, name: string): string | null => element?.getAttribute(name) ?? null;

// The menu is a composition (0053): composed-menu.test.ts draws and uses it.

// The drawer is a composition (0056): composed-windows.test.ts draws and uses it.

// The tabs are a composition now (#174): their checks are in tabs-sortable.dom.ts.

// ---- checkbox, mixed ----
const mixed = block('checkbox', { label: 'Select all', mixed: 'true' });
const plain = block('checkbox', { label: 'Plain' });
await wait();
const mixedInput = mixed.querySelector('input') as HTMLInputElement;
const mixedState = { before: mixedInput.indeterminate, plain: (plain.querySelector('input') as HTMLInputElement).indeterminate, ariaChecked: attr(mixedInput, 'aria-checked') };
mixed.setAttribute('checked', 'true');
const mixedKept = mixedInput.indeterminate;
mixedInput.indeterminate = false;
mixed.setAttribute('label', 'Select everything');
const mixedChosen = mixedInput.indeterminate;
mixed.setAttribute('mixed', 'false');
mixed.setAttribute('mixed', 'true');
const mixedAgain = mixedInput.indeterminate;

console.log(
  JSON.stringify({
    mixed: { state: mixedState, kept: mixedKept, chosen: mixedChosen, again: mixedAgain },
  }),
);
