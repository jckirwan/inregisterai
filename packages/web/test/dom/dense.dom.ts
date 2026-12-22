/**
 * The looks of a dense screen (#355). Drawn by the live runtime in a fake DOM (happy-dom). Run in its own process by
 * `dense.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLImageElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
(await import('../../src/blocks/define.ts')).defineBlocks();
const { useDefinition } = await import('../../src/defaults.ts');
const { definition } = await import('../../src/definition.ts');
useDefinition(definition as never);

const make = (tag: string, attributes: Readonly<Record<string, string>>): HTMLElement => {
  const block = document.createElement(tag);
  for (const [name, set] of Object.entries(attributes)) block.setAttribute(name, set);
  document.body.append(block);
  return block;
};

const drawn = (block: HTMLElement, inner = 'span, p, div, input') => ({
  classes: block.className,
  inner: [...block.querySelectorAll(inner)].map(one => one.getAttribute('class') ?? '').join(' '),
  text: block.textContent,
});

const struck = make('ir-text', { text: '12', struck: 'true', strucklabel: 'No longer' });

console.log(
  JSON.stringify({
    row: drawn(make('ir-row', { gapinline: '4-5', gapblock: '2-5' })),
    tabs: drawn(make('ir-row', { look: 'tabs', gapinline: '3-5' })),
    columns: drawn(make('ir-columns', { gapinline: '3-5', gapblock: '2' })),
    rowRoom: drawn(make('ir-placeholder', { shape: 'row' })),
    struck: { ...drawn(struck), struckText: struck.querySelector('s')?.textContent ?? null, said: struck.querySelector('[data-ir-struck]')?.textContent ?? null },
    plain: drawn(make('ir-text', { text: '12' })),
    untold: drawn(make('ir-text', { text: '12', struck: 'true' })),
    dashed: drawn(make('ir-badge', { label: 'Draft', dashed: 'true' })),
    number: drawn(make('ir-number-field', { field: 'n', name: 'n', face: 'code' }), 'input'),
    typed: drawn(make('ir-text-field', { label: 'Price', name: 'p', face: 'code' }), 'input'),
    errors,
  }),
);
process.exit(0);
