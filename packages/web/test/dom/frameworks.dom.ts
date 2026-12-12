/**
 * What a framework needs from a block: forwarded `id` and `aria-*`, a cancelable `navigate`, picture events, roles.
 * Run in its own process by `frameworks.test.ts`. It prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
const { definition } = await import('../../src/definition.ts');
const { useDefinition } = await import('../../src/defaults.ts');
defineRegistered();

// Two registered pictures of its own: one with alt text, one decorative.
useDefinition({
  ...definition,
  words: { ...definition.words, en: { ...definition.words.en, 'pic.bridge': 'A bridge' } },
  images: {
    items: {
      bridge: { alt: 'pic.bridge', variants: { default: { url: '/bridge.png', width: 40, height: 20 } } },
      flourish: { decorative: true, variants: { default: { url: '/flourish.png', width: 10, height: 10 } } },
    },
  },
} as unknown as typeof definition);

function block(tag: string, attributes: Readonly<Record<string, string>> = {}): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  document.body.append(element);
  return element;
}

const list = block('list', { 'aria-label': 'Steps', id: 'steps' });
const item = block('text', { text: 'One' });
list.append(item);
// A framework changes an attribute after the first draw.
list.setAttribute('aria-label', 'Steps again');
// An id and aria-* on a block that draws a real element (a form here) go to that element.
const form = block('form', { 'aria-label': 'Sign up', id: 'signup' });
form.append(block('text', { text: 'Name' }));
list.setAttribute('aria-label', 'Steps again');
await new Promise(resolve => setTimeout(resolve, 20));

const link = block('link', { label: 'Pricing', to: '/pricing' });
const anchor = link.querySelector('a');
const heard: { to: unknown; cancelable: boolean }[] = [];
let taken = false;
link.addEventListener('navigate', event => {
  heard.push({ to: (event as CustomEvent).detail.to, cancelable: event.cancelable });
  if (taken) event.preventDefault();
});
const first = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
anchor?.dispatchEvent(first);
taken = true;
const second = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
anchor?.dispatchEvent(second);
const third = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ctrlKey: true });
anchor?.dispatchEvent(third);

const picture = block('image', { name: 'bridge' });
const flourish = block('image', { name: 'flourish' });
const events: string[] = [];
picture.addEventListener('load', () => events.push('load'));
picture.addEventListener('error', () => events.push('error'));
const img = picture.querySelector('img');
img?.dispatchEvent(new Event('load'));
img?.dispatchEvent(new Event('error'));

const alert = block('alert', { headline: 'Careful', toneword: 'Warning' });
const error = block('field-error', { text: 'Needed', for: 'name' });

console.log(
  JSON.stringify({
    list: {
      hostAria: list.getAttribute('aria-label'),
      hostId: list.getAttribute('id'),
      role: list.getAttribute('role'),
      itemRole: item.getAttribute('role'),
    },
    form: {
      hostAria: form.getAttribute('aria-label'),
      hostId: form.getAttribute('id'),
      innerTag: form.firstElementChild?.localName,
      innerAria: form.firstElementChild?.getAttribute('aria-label'),
      innerId: form.firstElementChild?.getAttribute('id'),
    },
    navigate: { heard, firstPrevented: first.defaultPrevented, secondPrevented: second.defaultPrevented, modifiedHeard: heard.length === 2 },
    image: { events, alt: img?.getAttribute('alt'), decorativeAlt: flourish.querySelector('img')?.getAttribute('alt'), decorativeDrawn: flourish.querySelector('img') !== null },
    alert: { role: alert.firstElementChild?.getAttribute('role'), labelled: alert.firstElementChild?.getAttribute('aria-labelledby') !== null },
    fieldError: error.querySelector('p')?.getAttribute('role'),
  }),
);
