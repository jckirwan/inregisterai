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
// A tab list inside, as the composed tabs draw one (#174): the overlay asks it for its first tab with ir-first each time it opens.
const tabs = make('stack', {}, 'body');
const tabList = document.createElement('div');
tabList.setAttribute('role', 'tablist');
let asked = 0;
tabList.addEventListener('ir-first', () => (asked += 1));
tabs.append(tabList);
dressed.append(tabs);
document.body.append(dressed);
await wait();

// Open it, close it and open it again: each time the tab list inside is asked for its first tab.
dressed.setAttribute('open', 'true');
await wait();
dressed.setAttribute('open', 'false');
await wait();
dressed.setAttribute('open', 'true');
await wait();
const reopened = { asked };
dressed.setAttribute('open', 'false');
// Without resettabs the overlay asks nothing.
dressed.removeAttribute('resettabs');
dressed.setAttribute('open', 'true');
await wait();
dressed.setAttribute('open', 'false');
await wait();
const kept = asked;

// ---- tabs: a tone for the number, room as steps per screen, on the row of the composed tabs (#174) ----
const roomy = make('row', { look: 'tabs', numbers: 'true', numbertone: 'accent', numbergap: '1 sm:2', gap: '0 sm:1', tabpadding: '2 sm:3' });
const plainTabs = make('row', { look: 'tabs' });
const plainToned = make('row', { look: 'tabs', numbertone: 'accent' });
document.body.append(roomy, plainTabs, plainToned);
await wait();
const tabLooks = { roomy: classes(roomy), plain: classes(plainTabs), plainToned: classes(plainToned) };

// ---- list: a tone for the separator ----
const toned = make('list', { kind: 'inline', separator: '/', separatortone: 'accent' });
const stacked = make('list', { separatortone: 'accent' });
document.body.append(toned, stacked);
await wait();
const lists = { toned: classes(toned), stacked: classes(stacked) };

console.log(JSON.stringify({ reopened, kept, tabLooks, lists }));
