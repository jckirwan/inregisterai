/**
 * The popover as a composition (0053): a button and a panel, with disclose, dismiss, focus-restore and anchor-position,
 * drawn by the live runtime in a fake DOM (happy-dom). It must do all the coded popover did. Run in its own process by
 * `popover.test.ts`. Prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

// The browser's popover, stood in for: shown puts the panel in the top layer.
const proto: object = Reflect.get(window.HTMLElement, 'prototype');
const shownNow = new Set<Element>();
Reflect.set(proto, 'showPopover', function (this: HTMLElement) {
  shownNow.add(this);
});
Reflect.set(proto, 'hidePopover', function (this: HTMLElement) {
  shownNow.delete(this);
});

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { generate } = await import('../../../generate/src/index.ts');
const { loadDefinition } = await import('@inregister/definition');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };

const page = {
  name: 'popover-test',
  level: 'page',
  kind: 'composition',
  route: '/popover-test',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    { use: 'text', text: { text: 'Before' } },
    {
      use: 'popover',
      props: { buttontap: 'roomy' },
      text: { label: 'Open panel' },
      slots: { body: [{ use: 'text', text: { text: 'Inside words' } }, { use: 'button', text: { label: 'Inside button' } }] },
    },
    { use: 'popover', text: { label: 'Second' }, slots: { body: [{ use: 'text', text: { text: 'Second words' } }] } },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, [page.name]: page } };

const target = document.createElement('div');
document.body.append(target);
drawPage(target, { definition: definition as never, page: page.name });

const tick = (): Promise<void> => new Promise(done => setTimeout(done, 0));
const attr = (element: Element | null | undefined, name: string): string | null => element?.getAttribute(name) ?? null;
const key = (on: Element, name: string): void => void on.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
await tick();

const buttons = [...target.querySelectorAll<HTMLButtonElement>('ir-button[data-ir-handle] button, ir-button button')].filter(one => ['Open panel', 'Second'].includes(one.textContent?.trim() ?? ''));
const [button, second] = buttons as [HTMLButtonElement, HTMLButtonElement];
const panelOf = (one: HTMLButtonElement): HTMLElement => document.getElementById(attr(one, 'aria-controls') ?? '') as HTMLElement;
const panel = panelOf(button);
const state = (): { hidden: boolean; expanded: string | null; top: boolean } => ({ hidden: panel.hidden, expanded: attr(button, 'aria-expanded'), top: shownNow.has(panel) });
const seen: Record<string, unknown> = {};

seen['before'] = { ...state(), controls: panel !== null, role: attr(panel, 'role'), name: attr(panel, 'aria-label'), trigger: button.textContent?.trim(), tap: attr(button.closest('ir-button'), 'tap') };
// Drawn as the coded one was: the panel is the overlay's box, not a card, and the button is as wide as its words, with an arrow.
seen['looks'] = { overlayBox: panel.className.includes('ir:ir-frame-overlay') && !panel.className.includes('ir:ir-frame-card'), natural: !button.className.includes('ir:w-full'), arrow: button.querySelector('.ir\\:ir-motion-turn') !== null };

// A press opens it, as a person's press would: focus on the button first.
button.focus();
button.click();
await tick();
seen['open'] = { ...state(), body: panel.textContent, inner: panel.querySelectorAll('ir-button').length, placed: panel.style.position };

// Escape on the button closes it, and focus stays on (goes back to) the button.
key(button, 'Escape');
await tick();
seen['escapeOnButton'] = { ...state(), focusBack: document.activeElement === button };

// Escape inside the panel closes it, and focus goes back to the button.
button.click();
await tick();
const inside = panel.querySelector('ir-button button') as HTMLButtonElement;
inside.focus();
key(inside, 'Escape');
await tick();
await tick();
seen['escapeInside'] = { ...state(), focusBack: document.activeElement === button };

// The button toggles it: a second press closes it, and the press on the button is not a press outside.
button.click();
await tick();
button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
button.click();
await tick();
seen['toggle'] = state();

// A press away closes it.
button.click();
await tick();
document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
await tick();
seen['away'] = state();

// Two popovers keep their own state and their own ids.
second.focus();
second.click();
await tick();
seen['two'] = { first: panel.hidden, second: panelOf(second).hidden, ids: panel.id !== panelOf(second).id };

console.log(JSON.stringify({ ...seen, errors }));
process.exit(0);
