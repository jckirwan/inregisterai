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

const wait = (): Promise<void> => new Promise(done => setTimeout(done, 0));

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

const children = (list: Element): Element[] => [...list.children].filter(one => one.localName === 'ir-text');
/** The words of the children in the order they are shown: by their flex order, not by where they stand in the markup. */
const shownOrder = (list: Element): string[] =>
  children(list)
    .sort((a, b) => Number((a as HTMLElement).style.order) - Number((b as HTMLElement).style.order))
    .map(one => one.getAttribute('text') ?? '');
const markup = (list: Element): string[] => children(list).map(one => one.getAttribute('text') ?? '');
/** The buttons that can be reached, by name, in the order of the document: the order Tab goes in. */
const tabOrder = (list: Element): string[] => [...list.querySelectorAll('[data-ir-move]')].filter(one => !one.hasAttribute('inert')).map(one => one.getAttribute('label') ?? '');

const list = build(WORDS);
const heard: unknown[] = [];
list.addEventListener('reorder', event => heard.push((event as CustomEvent).detail));
const kids = children(list);
const labels = [...list.querySelectorAll('[data-ir-move]')].map(one => one.getAttribute('label'));
const buttons = [...list.querySelectorAll('[data-ir-move]')].map(one => ({
  name: one.querySelector('button')?.getAttribute('aria-label'),
  icon: one.querySelector('[data-ir-icon]')?.getAttribute('data-ir-icon'),
  turned: one.classList.contains('ir:[&_svg]:rotate-180'),
  hiddenIcon: one.querySelector('[data-ir-icon]')?.getAttribute('aria-hidden'),
}));
const edges = [...list.querySelectorAll('[data-ir-move]')].map(one => one.hasAttribute('inert'));
const before = shownOrder(list);
const roles = kids.map(one => one.getAttribute('role'));
const firstReads = tabOrder(list);

// The move down button of the first item. Focus is on it first.
const firstDown = list.querySelector('[data-ir-move=down] button') as HTMLElement;
firstDown.focus();
list.querySelector('[data-ir-move=down]')?.dispatchEvent(new CustomEvent('press'));
const afterButton = shownOrder(list);
const markupAfterButton = markup(list);
const tabAfterButton = tabOrder(list);
const readingOrder = (list.querySelector('[role=list]')?.getAttribute('aria-owns') ?? '').split(' ').map(id => kids.find(one => one.id === id)?.getAttribute('text'));
const focusKept = document.activeElement === firstDown;

// Alt and the Up key on the last item moves it up.
const last = kids.find(one => one.getAttribute('text') === 'Ship');
last?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', altKey: true, bubbles: true, cancelable: true }));
const afterKey = shownOrder(list);
// Up without Alt does nothing.
last?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
const afterPlain = shownOrder(list);
const spoken = list.querySelector('ir-announce')?.getAttribute('text');
const orderHeard = heard.map(one => (one as { order: number[] }).order);

// The page draws its children in the shown order, the way a framework does after hearing reorder. The block follows it.
for (const word of shownOrder(list)) list.append(kids.find(one => one.getAttribute('text') === word) as Element);
await wait();
const afterRedraw = shownOrder(list);
const markupAfterRedraw = markup(list);

// A child added later takes the end, and a child taken away leaves with its buttons.
const extra = document.createElement('ir-text');
extra.setAttribute('text', 'Learn');
list.append(extra);
await wait();
const afterAdd = shownOrder(list);
kids.find(one => one.getAttribute('text') === 'Build')?.remove();
await wait();
const afterRemove = shownOrder(list);
const buttonsLeft = list.querySelectorAll('[data-ir-controls]').length;

const bare = build({ ...WORDS, label: '' });

console.log(
  JSON.stringify({
    labels,
    buttons,
    edges,
    before,
    roles,
    firstReads,
    afterButton,
    markupAfterButton,
    tabAfterButton,
    readingOrder,
    focusKept,
    afterKey,
    afterPlain,
    orderHeard,
    afterRedraw,
    markupAfterRedraw,
    afterAdd,
    afterRemove,
    buttonsLeft,
    wrapped: list.querySelector('[data-ir-item]') !== null,
    heard,
    spoken,
    name: list.querySelector('[role=list]')?.getAttribute('aria-label'),
    role: list.querySelector('[role=list]')?.getAttribute('role'),
    bareMissing: bare.dataset['irMissing'],
    bareDrawn: bare.querySelector('[data-ir-controls]') !== null,
  }),
);
