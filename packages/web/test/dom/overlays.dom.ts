/**
 * Dialogs, drawers, tabs and inline lists with the looks of #142, #143 and #144, drawn and used in a real DOM (happy-dom).
 * Run in its own process by `overlays.test.ts`. It prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere' });
const names = ['document', 'HTMLElement', 'HTMLImageElement', 'HTMLDialogElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'KeyboardEvent', 'MouseEvent', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
const { definition } = await import('../../src/definition.ts');
const { useDefinition } = await import('../../src/defaults.ts');
useDefinition(definition);
defineRegistered();

const wait = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 60));

function make(tag: string, attributes: Readonly<Record<string, string>> = {}, slot?: string): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (slot !== undefined) element.dataset.irSlot = slot;
  return element;
}

const classes = (element: Element | null | undefined): string[] => (element?.getAttribute('class') ?? '').split(' ').filter(name => name !== '');
const dialogOf = (block: HTMLElement): HTMLDialogElement => block.querySelector('dialog') as HTMLDialogElement;

// ---- the overlay a dialog is made of (0056): tabs back to the first. Its parts, padding and looks are in
// overlay-and-option-group.test.ts, and the composed dialog and drawer in composed-windows.test.ts. ----
const dressed = make('overlay', { label: 'Dressed', resettabs: 'true' });
const tabs = make('tabs', { label: 'Parts' }, 'body');
for (const summary of ['One', 'Two', 'Three']) tabs.append(make('disclosure', { summary }));
dressed.append(tabs);
document.body.append(dressed);
await wait();

// Open it, choose the third tab, close it and open it again: it is back on the first.
const chosen = (): string => [...tabs.querySelectorAll('[role=tab]')].map(tab => tab.getAttribute('aria-selected')).join(',');
dressed.setAttribute('open', 'true');
await wait();
(tabs.querySelectorAll('[role=tab]')[2] as HTMLElement | undefined)?.click();
await wait();
const picked = chosen();
dressed.setAttribute('open', 'false');
await wait();
dressed.setAttribute('open', 'true');
await wait();
const reopened = { picked, after: chosen(), selected: tabs.getAttribute('selected') };
dressed.setAttribute('open', 'false');
// Without resettabs the dialog opens on the tab chosen last.
dressed.removeAttribute('resettabs');
dressed.setAttribute('open', 'true');
await wait();
(tabs.querySelectorAll('[role=tab]')[1] as HTMLElement | undefined)?.click();
await wait();
dressed.setAttribute('open', 'false');
await wait();
dressed.setAttribute('open', 'true');
await wait();
const kept = chosen();
dressed.setAttribute('open', 'false');
await wait();

// ---- tabs: a tone for the number, room as steps per screen, and a size ----
const roomy = make('tabs', { label: 'Plan', labels: 'numbered', numbertone: 'accent', numbergap: '1 sm:2', gap: '0 sm:1', tabpadding: '2 sm:3', size: 'small' });
const plainTabs = make('tabs', { label: 'Plan' });
const plainToned = make('tabs', { label: 'Plan', numbertone: 'accent' });
for (const tabset of [roomy, plainTabs, plainToned]) for (const summary of ['One', 'Two', 'Three']) tabset.append(make('disclosure', { summary }));
document.body.append(roomy, plainTabs, plainToned);
await wait();
const tabLooks = {
  roomy: classes(roomy.querySelector('[role=tablist]')),
  plain: classes(plainTabs.querySelector('[role=tablist]')),
  plainToned: classes(plainToned.querySelector('[role=tablist]')),
  sizes: [...roomy.querySelectorAll('[role=tablist] > ir-button')].map(button => button.getAttribute('size')),
};

// ---- list: a tone for the separator ----
const toned = make('list', { kind: 'inline', separator: '/', separatortone: 'accent' });
const stacked = make('list', { separatortone: 'accent' });
document.body.append(toned, stacked);
await wait();
const lists = { toned: classes(toned), stacked: classes(stacked) };

console.log(JSON.stringify({ reopened, kept, tabLooks, lists }));
