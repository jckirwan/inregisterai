/**
 * A heading whose words are a link, and the current outside link (0271, 0273), drawn in a real DOM (happy-dom).
 * Run in its own process by `ground-atoms.test.ts`. It prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLDialogElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
defineRegistered();

function block(tag: string, attributes: Readonly<Record<string, string>> = {}, held: Node[] = []): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...held);
  return element;
}

const link = block('outside-link', { href: 'https://example.com', label: 'A title', cover: 'true', underline: 'none' });
const heading = block('heading', { rank: '3' }, [link]);
const here = block('outside-link', { href: '/here', label: 'Here', current: 'true', currentmark: 'underline' });
document.body.append(heading, here);
await new Promise(resolve => setTimeout(resolve, 50));
heading.setAttribute('rank', '2');
await new Promise(resolve => setTimeout(resolve, 50));

const anchor = here.querySelector('a');
console.log(JSON.stringify({
  headings: heading.querySelectorAll(':scope > h2').length,
  links: heading.querySelectorAll('h2 > ir-outside-link > a[href]').length,
  words: heading.textContent,
  current: anchor?.getAttribute('aria-current'),
  marked: anchor?.classList.contains('ir-current-underline'),
}));
process.exit(0);
