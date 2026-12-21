/**
 * Text that keeps its line's height when it has no words (#294), in a real DOM (happy-dom). Run in its own process by
 * `text-reserve.test.ts`. It prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
const { definition } = await import('../../src/definition.ts');
const { useDefinition } = await import('../../src/defaults.ts');
useDefinition(definition);
defineRegistered();

function place(attributes: Record<string, string>): HTMLElement {
  const block = document.createElement('ir-text');
  for (const [name, value] of Object.entries(attributes)) block.setAttribute(name, value);
  document.body.append(block);
  return block;
}

const seen = (block: HTMLElement): { classes: string[]; hidden: string | null; words: string } => {
  const paragraph = block.querySelector('p');
  return { classes: (paragraph?.className ?? '').split(/\s+/).filter(Boolean), hidden: paragraph?.getAttribute('aria-hidden') ?? null, words: paragraph?.textContent ?? '' };
};

const reservedEmpty = place({ reserve: 'true', text: '' });
const reservedFull = place({ reserve: 'true', text: 'Up 4%' });
const plainEmpty = place({ text: '' });
// Words that arrive later, and go again: the line keeps its height and is heard only while it has words.
const changing = place({ reserve: 'true', text: '' });
const before = seen(changing);
changing.setAttribute('text', 'Down 2%');
const filled = seen(changing);
changing.setAttribute('text', '');
const emptied = seen(changing);

console.log(JSON.stringify({ reservedEmpty: seen(reservedEmpty), reservedFull: seen(reservedFull), plainEmpty: seen(plainEmpty), changing: { before, filled, emptied } }));
