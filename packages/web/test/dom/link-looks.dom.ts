/**
 * Outside links, link lines, a row that pushes its last item and a raised card (#369), drawn in a real DOM (happy-dom).
 * Run in its own process by `link-looks.test.ts`. It prints one JSON line with what it saw.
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

function block(tag: string, attributes: Readonly<Record<string, string>> = {}): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  document.body.append(element);
  return element;
}

const classes = (element: Element | null | undefined): string[] => (element?.getAttribute('class') ?? '').split(/\s+/).filter(one => one !== '');
const wait = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 50));
const href = 'https://example.com';
const outside = (attributes: Readonly<Record<string, string>>): HTMLElement => block('outside-link', { href, label: 'Read more', ...attributes });

const made = {
  plain: outside({ icon: 'check' }),
  spaced: outside({ icon: 'check', gap: '1', tone: 'muted' }),
  start: outside({ icon: 'check', align: 'start' }),
  startButton: outside({ look: 'button', align: 'start' }),
  button: outside({ look: 'button' }),
  link: block('link', { to: '/a', label: 'A' }),
  plainRow: block('row'),
  pushed: block('row', { push: 'last-end' }),
  raised: block('card', { emphasis: 'raised' }),
};
const pairs: Record<string, [HTMLElement, HTMLElement]> = {};
for (const density of ['compact', 'regular', 'roomy']) {
  for (const emphasis of ['', 'secondary', 'quiet']) {
    const given: Record<string, string> = emphasis === '' ? { density } : { density, emphasis };
    pairs[`${density} ${emphasis}`] = [outside({ look: 'button', ...given }), block('button', { label: 'Read more', ...given })];
  }
}
await wait();

const inner = (element: HTMLElement): string[] => classes(element.firstElementChild);
console.log(
  JSON.stringify({
    plain: inner(made.plain),
    spaced: inner(made.spaced),
    start: inner(made.start),
    startIcon: classes(made.start.querySelector('[data-ir-icon]')),
    plainIcon: classes(made.plain.querySelector('[data-ir-icon]')),
    startButton: inner(made.startButton),
    button: inner(made.button),
    link: inner(made.link),
    plainRow: classes(made.plainRow),
    pushed: classes(made.pushed),
    raised: classes(made.raised),
    pairs: Object.fromEntries(Object.entries(pairs).map(([name, [linked, pressed]]) => [name, [inner(linked), inner(pressed)]])),
  }),
);
process.exit(0);
