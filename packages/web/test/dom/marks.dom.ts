/**
 * Marks in a long list (#368). Atoms drawn in a fake DOM (happy-dom). Run in its own process by `marks.test.ts`.
 * Prints one JSON line.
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
(await import('../../src/index.ts')).defineBlocks();

const tick = (): Promise<void> => new Promise(done => setTimeout(done, 30));
const make = (tag: string, attributes: Readonly<Record<string, string>>, children: readonly Node[] = []): HTMLElement => {
  const block = document.createElement(tag);
  for (const [name, set] of Object.entries(attributes)) block.setAttribute(name, set);
  block.append(...children);
  document.body.append(block);
  return block;
};
const pressedOf = (block: Element) => block.querySelector('button') as HTMLButtonElement;
const toggle = (attributes: Readonly<Record<string, string>>) => make('ir-toggle-button', { label: 'Star', ...attributes });
const withChild = (attributes: Readonly<Record<string, string>>) => make('ir-toggle-button', { label: 'Star', ...attributes }, [make('ir-icon', { name: 'star' })]);

const seen: Record<string, unknown> = {};

// Point 1: an icon alone at a small size is square, with no room round the icon.
seen['small'] = {
  compact: pressedOf(withChild({ iconalone: 'true', density: 'compact' })).className,
  tap: pressedOf(withChild({ iconalone: 'true', tap: 'compact' })).className,
  regular: pressedOf(withChild({ iconalone: 'true' })).className,
  words: pressedOf(toggle({ density: 'compact' })).className,
};

await tick();
console.log(JSON.stringify({ ...seen, errors }));
process.exit(0);
