/**
 * Looks added to close a side by side gap with a library: unseen words, overhang, a floating label, the track look and an icon-only toggle, drawn in a real DOM (happy-dom).
 * Run in its own process by `look-gaps.test.ts`. It prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLDialogElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
const { drawPage } = await import('../../src/render/render-page.ts');
const { generate } = await import('../../../generate/src/index.ts');
defineRegistered();

/** Makes a block with settings, and puts it on the page. */
function block(tag: string, attributes: Readonly<Record<string, string>> = {}, parent: Element = document.body): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  parent.append(element);
  return element;
}

const classes = (element: Element | null | undefined): string[] => (element?.getAttribute('class') ?? '').split(/\s+/).filter(one => one !== '');
const wait = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 50));


// Looks added to close a side by side gap: unseen words, a count on the corner, a floating label, the track look, an icon-only toggle.
const hidden = block('text', { text: 'Volume', unseen: 'true' });
const shown = block('text', { text: 'Volume' });
const unseenLabel = block('field-label', { for: 'v', text: 'Volume', unseen: 'true' });
const layer = block('layer', { overhang: 'true', hug: 'true' });
const mark = block('badge', { label: '4' }, layer);
mark.dataset['irSlot'] = 'top-end';
const plainLayer = block('layer', { hug: 'true' });
const plainMark = block('badge', { label: '4' }, plainLayer);
plainMark.dataset['irSlot'] = 'top-end';
const floating = block('text-field', { name: 'a', label: 'Outlined', labelplace: 'inside' });
const above = block('text-field', { name: 'b', label: 'Above' });
const trackRow = block('row', { look: 'track' });
// The icon goes in before the toggle is on the page, as a page's children do.
const toggle = document.createElement('ir-toggle-button');
for (const [name, value] of Object.entries({ label: 'Bold', iconalone: 'true', wash: 'clear', outline: 'none' })) toggle.setAttribute(name, value);
toggle.append(document.createElement('ir-icon'));
document.body.append(toggle);
await wait();
const input = floating.querySelector('input');
input?.dispatchEvent(new Event('focus'));
await wait();

console.log(
  JSON.stringify({
    hidden: classes(hidden),
    shown: classes(shown),
    unseenLabel: classes(unseenLabel),
    overhang: classes(mark),
    notOverhang: classes(plainMark),
    floatingRest: classes(floating.querySelector('label')),
    above: classes(above.querySelector('label')),
    trackRow: classes(trackRow),
    toggleWords: classes(toggle.querySelector('button > span')),
    toggleButton: classes(toggle.querySelector('button')),
  }),
);
await window.happyDOM.close();
