/**
 * The menu as a composition (0053): a button, a card and a stack with the menu look, with behaviours, drawn by the live runtime in
 * a fake DOM (happy-dom). It must do all the coded one did. Run in its own process by `composed-menu.test.ts`. Prints one JSON line.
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
const { drawPage } = await import('../../src/render/render-page.ts');
const { useDefinition } = await import('../../src/defaults.ts');
const { definition: bundle } = await import('../../src/definition.ts');

const page = {
  name: 'menu-test',
  level: 'page',
  kind: 'composition',
  route: '/menu-test',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    {
      use: 'menu',
      props: { tap: 'roomy' },
      text: { label: 'Actions' },
      slots: { items: ['Edit', 'Duplicate', 'Delete'].map(label => ({ use: 'button', text: { label } })) },
    },
    { use: 'button', text: { label: 'After' } },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, [page.name]: page } };
useDefinition(definition as never);
const target = document.createElement('div');
document.body.append(target);
drawPage(target, { definition: definition as never, page: page.name });

const tick = (): Promise<void> => new Promise(done => setTimeout(done, 30));
await tick();

const pressed: string[] = [];
const menu = target.querySelector('ir-menu, [data-ir-composite=menu]') ?? target;
const listEl = target.querySelector('[role=menu]') as HTMLElement | null;
const panel = listEl?.closest('ir-card') as HTMLElement | null;
const button = target.querySelector('ir-button > button') as HTMLButtonElement;
const itemButtons = (): HTMLButtonElement[] => [...(listEl?.querySelectorAll('button') ?? [])];
for (const item of itemButtons()) item.closest('ir-button')?.addEventListener('press', () => pressed.push(item.textContent ?? ''), { capture: true });

function press(key: string, on: Element | null = document.activeElement): boolean {
  const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  (on ?? document.body).dispatchEvent(event as unknown as Event);
  return event.defaultPrevented;
}
const focused = (): string => document.activeElement?.textContent ?? '';
const attr = (element: Element | null | undefined, name: string): string | null => element?.getAttribute(name) ?? null;
const classes = (element: Element | null | undefined): string[] => (element?.getAttribute('class') ?? '').split(' ').filter(one => one !== '');

const seen: Record<string, unknown> = {};
seen['drawn'] = { menu: menu !== target, list: listEl !== null, coded: target.querySelectorAll('ir-menu > button').length };
seen['closed'] = { hidden: panel?.hidden ?? null, haspopup: attr(button, 'aria-haspopup'), expanded: attr(button, 'aria-expanded'), labelled: (attr(listEl, 'aria-labelledby') ?? '') !== '' && document.getElementById(attr(listEl, 'aria-labelledby') ?? '')?.contains(button) === true, tap: classes(button.closest('ir-button')) };
button.focus();
button.click();
await tick();
seen['open'] = { hidden: panel?.hidden ?? null, expanded: attr(button, 'aria-expanded'), roles: itemButtons().map(item => item.getAttribute('role')), tabindex: itemButtons().map(item => item.tabIndex), first: focused(), rows: classes(listEl) };
const walk: string[] = [];
for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'Home', 'ArrowUp', 'End', 'd']) {
  press(key);
  walk.push(focused());
}
seen['walk'] = walk;
press('Escape');
await tick();
seen['escape'] = { hidden: panel?.hidden ?? null, focusBack: document.activeElement === button };
press('ArrowDown', button);
await tick();
seen['downOpens'] = { hidden: panel?.hidden ?? null, at: focused() };
press('Tab');
await tick();
seen['tabCloses'] = { hidden: panel?.hidden ?? null };
press('ArrowUp', button);
await tick();
seen['upOpens'] = { hidden: panel?.hidden ?? null, at: focused() };
itemButtons()[1]?.click();
await tick();
seen['afterPress'] = { hidden: panel?.hidden ?? null, pressed: [...pressed], focusBack: document.activeElement === button };
console.log(JSON.stringify({ ...seen, errors }));
process.exit(0);
