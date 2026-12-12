/**
 * The sortable list, drawn in a real DOM (happy-dom). Run in its own process by `sortable.test.ts`.
 * It prints one JSON line of what was seen.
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

function build(words: Record<string, string>): HTMLElement {
  const list = document.createElement('ir-sortable-list');
  for (const [name, value] of Object.entries(words)) list.setAttribute(name, value);
  for (const text of ['Plan', 'Build', 'Ship']) {
    const item = document.createElement('ir-text');
    item.setAttribute('text', text);
    list.append(item);
  }
  document.body.append(list);
  return list;
}
const WORDS = { label: 'Steps', moveuplabel: 'Move up', movedownlabel: 'Move down', positionlabel: 'Position', oflabel: 'of' };
const order = (list: Element): string[] => [...list.querySelectorAll('ir-text')].map(one => one.getAttribute('text') ?? '');

const list = build(WORDS);
const heard: unknown[] = [];
list.addEventListener('reorder', event => heard.push((event as CustomEvent).detail));
const labels = [...list.querySelectorAll('[data-ir-move]')].map(one => one.getAttribute('label'));
const buttons = [...list.querySelectorAll('[data-ir-move]')].map(one => ({
  name: one.querySelector('button')?.getAttribute('aria-label'),
  icon: one.querySelector('[data-ir-icon]')?.getAttribute('data-ir-icon'),
  turned: one.classList.contains('[&_svg]:rotate-180'),
  hiddenIcon: one.querySelector('[data-ir-icon]')?.getAttribute('aria-hidden'),
}));
const edges =[...list.querySelectorAll('[data-ir-move]')].map(one => one.hasAttribute('inert'));
const before = order(list);

// The move down button of the first item.
list.querySelector('[data-ir-move=down]')?.dispatchEvent(new CustomEvent('press'));
const afterButton = order(list);

// Alt and the Up key on the last item moves it up.
const rows = [...list.querySelectorAll('[data-ir-item]')];
const last = rows[rows.length - 1]?.querySelector('ir-text');
last?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', altKey: true, bubbles: true, cancelable: true }));
const afterKey = order(list);
// Up without Alt does nothing.
last?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
const afterPlain = order(list);

const spoken = list.querySelector('ir-announce')?.getAttribute('text');
const bare = build({ ...WORDS, label: '' });

console.log(
  JSON.stringify({
    labels,
    buttons,
    edges,
    before,
    afterButton,
    afterKey,
    afterPlain,
    heard,
    spoken,
    role: list.querySelector('[role=list]')?.getAttribute('aria-label'),
    bareMissing: bare.dataset['irMissing'],
    bareDrawn: bare.querySelector('[role=list]') !== null,
  }),
);
