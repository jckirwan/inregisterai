/**
 * Blocks that take steps of a scale, drawn in a real DOM (happy-dom). Run in its own process by `scales.test.ts`.
 * It prints one JSON line: the class list each block ended up with.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
defineRegistered();

function classes(tag: string, attributes: Readonly<Record<string, string>> = {}): string[] {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  document.body.append(element);
  return [...element.classList];
}

/** The classes of the element a block draws inside itself, for a block that paints an inner element. */
function innerClasses(tag: string, attributes: Readonly<Record<string, string>> = {}, inner = 'fieldset'): string[] {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  document.body.append(element);
  return [...(element.querySelector(inner)?.classList ?? [])];
}

console.log(
  JSON.stringify({
    stack: classes('stack', { gap: '6', padding: '4', 'paddinginline': '2' }),
    stackOld: classes('stack', { gap: 'large' }),
    stackDefault: classes('stack'),
    stackTyped: classes('stack', { gap: '20px', padding: 'var(--x)' }),
    row: classes('row', { gap: '5', 'paddingblock': '1' }),
    rowDefault: classes('row'),
    columns: classes('columns', { gap: '0' }),
    columnsDefault: classes('columns'),
    card: classes('card', { gap: '1', padding: '6' }),
    cardDefault: classes('card'),
    container: classes('container', { 'paddinginline': '3' }),
    spacerFill: classes('spacer'),
    spacerStep: classes('spacer', { size: '7' }),
    spacerOld: classes('spacer', { size: 'small' }),
    fieldGroup: innerClasses('field-group', { legend: 'Name', gap: '2', padding: '5' }),
    fieldGroupDefault: innerClasses('field-group', { legend: 'Name' }),
  }),
);
