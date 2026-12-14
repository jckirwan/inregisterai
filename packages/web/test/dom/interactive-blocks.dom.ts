/**
 * The menu, drawer, tabs and the mixed checkbox, drawn and used in a real DOM (happy-dom).
 * Run in its own process by `interactive-blocks.test.ts`. It prints one JSON line with what it saw, so the test can check it.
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

/** Makes a block with settings, and puts it on the page. */
function block(tag: string, attributes: Readonly<Record<string, string>> = {}, parent: Element = document.body): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  parent.append(element);
  return element;
}

/** Makes a block that is not on the page yet, marked with the slot it fills, the way the page drawer hands blocks over. */
function slotted(tag: string, attributes: Readonly<Record<string, string>>, slot?: string): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (slot !== undefined) element.dataset.irSlot = slot;
  return element;
}

const wait = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 60));

/** Presses a key on whatever has focus, or on the given element. */
function press(key: string, on: Element | null = document.activeElement): boolean {
  const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  (on ?? document.body).dispatchEvent(event as unknown as Event);
  return event.defaultPrevented;
}

const focused = (): string => document.activeElement?.textContent ?? '';
const attr = (element: Element | null | undefined, name: string): string | null => element?.getAttribute(name) ?? null;

// ---- menu ----
const menu = document.createElement('ir-menu');
menu.setAttribute('label', 'Actions');
const pressed: string[] = [];
for (const label of ['Edit', 'Duplicate', 'Delete']) {
  const item = slotted('button', { label });
  item.addEventListener('press', () => pressed.push(label));
  menu.append(item);
}
document.body.append(menu);
const nameless = block('menu');
await wait();
const menuButton = menu.querySelector('ir-button > button') as HTMLButtonElement;
const menuPanel = menu.querySelector('[role=menu]') as HTMLElement;
const menuClosed = { hidden: menuPanel.hidden, haspopup: attr(menuButton, 'aria-haspopup'), expanded: attr(menuButton, 'aria-expanded'), labelled: attr(menuPanel, 'aria-labelledby') === menuButton.id && menuButton.id !== '' };
menuButton.click();
const items = [...menuPanel.querySelectorAll('button')];
const menuOpen = { hidden: menuPanel.hidden, expanded: attr(menuButton, 'aria-expanded'), roles: items.map(item => item.getAttribute('role')), tabindex: items.map(item => item.tabIndex), first: focused() };
const walk: string[] = [];
press('ArrowDown');
walk.push(focused());
press('ArrowDown');
walk.push(focused());
press('ArrowDown');
walk.push(focused());
press('ArrowUp');
walk.push(focused());
press('Home');
walk.push(focused());
press('ArrowUp');
walk.push(focused());
press('End');
walk.push(focused());
press('d');
walk.push(focused());
const menuEsc = (() => {
  press('Escape');
  return { hidden: menuPanel.hidden, focusBack: document.activeElement === menuButton };
})();
press('ArrowDown', menuButton);
const downOpens = { hidden: menuPanel.hidden, at: focused() };
press('Tab');
const tabCloses = { hidden: menuPanel.hidden, focusBack: document.activeElement === menuButton };
press('ArrowUp', menuButton);
const upOpens = { hidden: menuPanel.hidden, at: focused() };
(menuPanel.querySelectorAll('button')[1] as HTMLButtonElement).click();
const afterPress = { hidden: menuPanel.hidden, pressed: [...pressed], focusBack: document.activeElement === menuButton };

// ---- drawer ----
const closes: string[] = [];
const drawer = document.createElement('ir-drawer');
drawer.setAttribute('title', 'Filters');
drawer.setAttribute('closelabel', 'Close');
drawer.setAttribute('open', 'true');
drawer.append(slotted('text', { text: 'Drawer words' }));
drawer.addEventListener('close', () => closes.push('close'));
document.body.append(drawer);
const startDrawer = block('drawer', { title: 'Left', closelabel: 'Close', side: 'start' });
const noClose = block('drawer', { title: 'No close' });
await wait();
const dialog = drawer.querySelector('dialog') as HTMLDialogElement;
const drawerState = {
  tag: dialog.localName,
  open: dialog.open,
  labelled: attr(dialog, 'aria-labelledby') === drawer.querySelector('ir-heading')?.id,
  heading: drawer.querySelector('ir-heading')?.getAttribute('text'),
  closeLabel: drawer.querySelector('ir-close-button')?.getAttribute('label'),
  body: dialog.textContent?.includes('Drawer words'),
  end: dialog.className.includes('ir:ms-auto'),
  start: (startDrawer.querySelector('dialog')?.className ?? '').includes('ir:me-auto'),
  slides: dialog.className.includes('ir:ir-motion-drawer') && dialog.className.includes('ir:[--ir-from:100%]'),
  nothingDrawn: noClose.querySelector('dialog') === null,
  nothingMissing: noClose.dataset.irMissing,
};
dialog.close();
const drawerClosed = { open: dialog.open, heard: closes.length };
drawer.setAttribute('open', 'false');
drawer.setAttribute('open', 'true');
await wait();
const reopened = dialog.open;

// ---- tabs ----
const tabs = document.createElement('ir-tabs');
tabs.setAttribute('label', 'Plan');
for (const [summary, words] of [['Overview', 'Overview words'], ['Features', 'Features words'], ['Pricing', 'Pricing words']] as const) {
  const part = slotted('disclosure', { summary });
  part.append(slotted('text', { text: words }));
  tabs.append(part);
}
document.body.append(tabs);
const tabless = block('tabs', { label: 'Empty' });
const unlabelledTabs = block('tabs');
await wait();
const tabButtons = (): HTMLButtonElement[] => [...tabs.querySelectorAll<HTMLButtonElement>('[role=tablist] button')];
const tabPanels = [...tabs.querySelectorAll<HTMLElement>('[role=tabpanel]')];
const tabState = (): { selected: (string | null)[]; tabindex: number[]; hidden: boolean[]; focus: string } => ({
  selected: tabButtons().map(button => button.getAttribute('aria-selected')),
  tabindex: tabButtons().map(button => button.tabIndex),
  hidden: tabPanels.map(panel => panel.hidden),
  focus: focused(),
});
const tabsStart = tabState();
const tabsStatic = {
  listLabel: attr(tabs.querySelector('[role=tablist]'), 'aria-label'),
  roles: tabButtons().map(button => button.getAttribute('role')),
  words: tabButtons().map(button => button.textContent),
  panelNames: tabPanels.map((panel, at) => attr(panel, 'aria-labelledby') === tabButtons()[at]?.id),
  controls: tabButtons().map((button, at) => button.getAttribute('aria-controls') === tabPanels[at]?.id),
  panelWords: tabPanels.map(panel => panel.textContent),
  disclosuresShown: [...tabs.querySelectorAll<HTMLElement>('ir-disclosure')].filter(item => item.style.display !== 'none').length,
  panelTabindex: tabPanels.map(panel => panel.tabIndex),
};
const tabsWalk: string[] = [];
press('ArrowRight', tabButtons()[0]);
tabsWalk.push(JSON.stringify(tabState().selected));
press('End');
tabsWalk.push(JSON.stringify(tabState().selected));
press('ArrowRight');
tabsWalk.push(JSON.stringify(tabState().selected));
press('ArrowLeft');
tabsWalk.push(JSON.stringify(tabState().selected));
press('Home');
tabsWalk.push(JSON.stringify(tabState().selected));
const tabsFocusFollows = focused();
tabButtons()[2]?.click();
const tabsClicked = tabState();
// In a language that reads the other way, the Left and Right keys swap places.
const rtlHost = document.createElement('div');
rtlHost.setAttribute('dir', 'rtl');
document.body.append(rtlHost);
const rtlTabs = document.createElement('ir-tabs');
rtlTabs.setAttribute('label', 'Plan');
for (const summary of ['One', 'Two', 'Three']) rtlTabs.append(slotted('disclosure', { summary }));
rtlHost.append(rtlTabs);
await wait();
press('ArrowLeft', rtlTabs.querySelector('[role=tab]'));
const rtlSelected = [...rtlTabs.querySelectorAll('[role=tab]')].map(button => button.getAttribute('aria-selected'));

// ---- checkbox, mixed ----
const mixed = block('checkbox', { label: 'Select all', mixed: 'true' });
const plain = block('checkbox', { label: 'Plain' });
await wait();
const mixedInput = mixed.querySelector('input') as HTMLInputElement;
const mixedState = { before: mixedInput.indeterminate, plain: (plain.querySelector('input') as HTMLInputElement).indeterminate, ariaChecked: attr(mixedInput, 'aria-checked') };
mixed.setAttribute('checked', 'true');
const mixedKept = mixedInput.indeterminate;
mixedInput.indeterminate = false;
mixed.setAttribute('label', 'Select everything');
const mixedChosen = mixedInput.indeterminate;
mixed.setAttribute('mixed', 'false');
mixed.setAttribute('mixed', 'true');
const mixedAgain = mixedInput.indeterminate;

// ---- looks: what the shared overlay base must keep, and what a choice shows ----
const looks = {
  menuKeepsItsClasses: menuPanel.classList.contains('ir:text-start') && menuPanel.classList.contains('ir:ir-frame-overlay'),
  noCardBar: [menuPanel].every(panel => !panel.classList.contains('ir:ir-frame-card')),
  menuItemIsARow: items.every(item => item.className.includes('ir:hover:bg-ir-highlight') && !item.className.includes('ir:ir-frame-button')),
  triggerIsNatural: [menuButton].map(button => !button.className.includes('ir:w-full')),
};

console.log(
  JSON.stringify({
    looks,
    menu: { closed: menuClosed, open: menuOpen, walk, esc: menuEsc, downOpens, tabCloses, upOpens, afterPress, missing: nameless.dataset.irMissing, drawn: nameless.querySelector('ir-button') !== null },
    drawer: { ...drawerState, closed: drawerClosed, reopened },
    tabs: { start: tabsStart, static: tabsStatic, walk: tabsWalk, focusFollows: tabsFocusFollows, clicked: tabsClicked, rtlSelected, noItems: tabless.dataset.irMissing, noLabel: unlabelledTabs.dataset.irMissing },
    mixed: { state: mixedState, kept: mixedKept, chosen: mixedChosen, again: mixedAgain },
  }),
);
