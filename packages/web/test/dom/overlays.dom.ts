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

// ---- dialog: padding, corners, edge, a still head and a scrolling body, the fade, and tabs back to the first ----
const plain = make('dialog', { title: 'Plain', closelabel: 'Close' });
const dressed = make('dialog', { title: 'Dressed', closelabel: 'Close', padding: '5 md:6', round: 'control', edge: 'strong', scrolling: 'body', titletone: 'accent', resettabs: 'true' });
dressed.append(make('text', { text: 'Under the title' }, 'head'), make('text', { text: 'The body' }, 'body'), make('button', { label: 'Done' }, 'footer'));
// A tab list inside, as the composed tabs draw one (#174): the dialog asks it for its first tab with ir-first each time it opens.
const tabs = make('stack', {}, 'body');
const tabList = document.createElement('div');
tabList.setAttribute('role', 'tablist');
let asked = 0;
tabList.addEventListener('ir-first', () => (asked += 1));
tabs.append(tabList);
dressed.append(tabs);
const fullRound = make('dialog', { title: 'Full', closelabel: 'Close', width: 'full', round: 'card' });
document.body.append(plain, dressed, fullRound);
await wait();
const partsOf = (block: HTMLElement): { top: string[]; body: string[]; footer: string[]; footerHidden: boolean } => {
  const [top, body, footer] = [...dialogOf(block).children] as HTMLElement[];
  return { top: classes(top), body: classes(body), footer: classes(footer), footerHidden: footer?.hidden ?? false };
};
const dressedBody = dialogOf(dressed).children[1] as HTMLElement;
const dialogs = {
  plain: { dialog: classes(dialogOf(plain)), parts: partsOf(plain) },
  dressed: {
    dialog: classes(dialogOf(dressed)),
    parts: partsOf(dressed),
    region: { role: dressedBody.getAttribute('role'), tabIndex: dressedBody.tabIndex, named: dressedBody.getAttribute('aria-labelledby') === dressed.querySelector('ir-heading')?.id },
    head: [...(dressed.querySelector('dialog > div > div > div')?.children ?? [])].map(child => child.getAttribute('text')),
    titleTone: dressed.querySelector('ir-heading')?.getAttribute('tone') ?? null,
  },
  fullRound: classes(dialogOf(fullRound)),
};

// Open it, close it and open it again: each time the tab list inside is asked for its first tab.
dressed.setAttribute('open', 'true');
await wait();
dressed.setAttribute('open', 'false');
await wait();
dressed.setAttribute('open', 'true');
await wait();
const reopened = { asked };
dressed.setAttribute('open', 'false');
// Without resettabs the dialog asks nothing.
dressed.removeAttribute('resettabs');
dressed.setAttribute('open', 'true');
await wait();
dressed.setAttribute('open', 'false');
await wait();
const kept = asked;

// ---- drawer: padding, corners that face the page, a title tone and an icon beside the title ----
const drawer = make('drawer', { title: 'About', closelabel: 'Close', surface: 'inverse', padding: '4 md:6', round: 'card', side: 'end', titletone: 'accent', titleicon: 'download' });
const startDrawer = make('drawer', { title: 'Menu', closelabel: 'Close', side: 'start', round: 'card' });
const plainDrawer = make('drawer', { title: 'Menu', closelabel: 'Close' });
document.body.append(drawer, startDrawer, plainDrawer);
await wait();
const iconOf = (block: HTMLElement): Element | null => block.querySelector('dialog ir-icon');
const drawerDialog = dialogOf(drawer);
const drawers = {
  dressed: classes(drawerDialog),
  start: classes(dialogOf(startDrawer)),
  plain: classes(dialogOf(plainDrawer)),
  icon: { name: iconOf(drawer)?.getAttribute('name') ?? null, tone: classes(iconOf(drawer)).filter(name => name.startsWith('ir-tone-')), beforeTitle: iconOf(drawer)?.nextElementSibling?.localName ?? null },
  plainIcon: iconOf(plainDrawer) === null,
  swaps: {
    accent: drawerDialog.style.getPropertyValue('--color-accent'),
    raised: drawerDialog.style.getPropertyValue('--color-raised'),
    line: drawerDialog.style.getPropertyValue('--color-line'),
    surface: drawerDialog.style.getPropertyValue('--color-surface'),
  },
};
drawer.removeAttribute('titleicon');
await wait();
const iconTakenOff = iconOf(drawer) === null;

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

console.log(JSON.stringify({ dialogs, reopened, kept, drawers, iconTakenOff, tabLooks, lists }));
