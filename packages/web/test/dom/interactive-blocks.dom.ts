/**
 * The tabs, combobox, sidebar and the mixed checkbox, drawn and used in a real DOM (happy-dom).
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

// The menu is a composition (0053): composed-menu.test.ts draws and uses it.

// The drawer is a composition (0056): composed-windows.test.ts draws and uses it.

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

// ---- combobox ----
const heard: string[] = [];
const combobox = document.createElement('ir-combobox');
for (const [name, value] of Object.entries({ label: 'City', name: 'city', field: 'city', required: 'true' })) combobox.setAttribute(name, value);
for (const label of ['Auckland', 'Madrid', 'Paris', 'Amsterdam', 'Athens']) combobox.append(slotted('option', { value: label.toLowerCase(), label }));
combobox.addEventListener('change', event => heard.push(String((event as CustomEvent<{ value: string }>).detail.value)));
const hint = document.createElement('ir-field-hint');
hint.setAttribute('for', 'city');
hint.setAttribute('text', 'Where you live');
document.body.append(combobox, hint);
const comboless = block('combobox');
await wait();
const field = combobox.querySelector('input') as HTMLInputElement;
const listbox = combobox.querySelector('[role=listbox]') as HTMLElement;
const choices = (): string[] => [...listbox.querySelectorAll('[role=option]')].map(option => option.textContent ?? '');
const comboStatic = {
  role: attr(field, 'role'),
  autocompleteKind: attr(field, 'aria-autocomplete'),
  controls: attr(field, 'aria-controls') === listbox.id,
  expanded: attr(field, 'aria-expanded'),
  hidden: listbox.hidden,
  name: field.name,
  id: field.id,
  describedBy: attr(field, 'aria-describedby'),
  required: field.required,
  labelFor: combobox.querySelector('label')?.getAttribute('for'),
  labelWords: combobox.querySelector('label')?.textContent,
  autocomplete: attr(field, 'autocomplete'),
  listboxTag: listbox.localName,
  noLabelDrawn: comboless.querySelector('input') !== null,
};
const typeIn = (text: string): void => {
  field.value = text;
  field.dispatchEvent(new window.Event('input', { bubbles: true }) as unknown as Event);
};
field.focus();
typeIn('AM');
const filtered = { options: choices(), expanded: attr(field, 'aria-expanded'), hidden: listbox.hidden, active: attr(field, 'aria-activedescendant') };
typeIn('a');
const allA = choices();
typeIn('zzz');
const none = { options: choices(), hidden: listbox.hidden, expanded: attr(field, 'aria-expanded') };
typeIn('a');
const activeId = (): string => document.getElementById(attr(field, 'aria-activedescendant') ?? '')?.textContent ?? '';
const comboWalk: string[] = [];
press('ArrowDown', field);
comboWalk.push(activeId());
press('ArrowDown', field);
comboWalk.push(activeId());
press('ArrowUp', field);
comboWalk.push(activeId());
press('ArrowUp', field);
comboWalk.push(activeId());
const selectedMarks = [...listbox.querySelectorAll('[role=option]')].filter(option => option.getAttribute('aria-selected') === 'true').length;
const focusStays = document.activeElement === field;
press('ArrowDown', field);
const enterPrevented = press('Enter', field);
const afterEnter = { value: field.value, hidden: listbox.hidden, expanded: attr(field, 'aria-expanded'), heard: [...heard] };
typeIn('par');
const enterNothing = press('Enter', field);
const escOne = (() => {
  press('Escape', field);
  return { value: field.value, hidden: listbox.hidden };
})();
press('Escape', field);
const escTwo = { value: field.value, heard: [...heard] };
typeIn('ath');
(listbox.querySelector('[role=option]') as HTMLElement).click();
const clicked = { value: field.value, hidden: listbox.hidden, heard: [...heard] };
typeIn('ma');
press('Tab', field);
const tabbed = { value: field.value, hidden: listbox.hidden };
const wasWorked = { upFromField: (() => {
  typeIn('a');
  field.value = 'a';
  press('ArrowUp', field);
  return activeId();
})() };
press('Tab', field);

// ---- sidebar ----
const sidebar = document.createElement('ir-sidebar');
for (const [name, value] of Object.entries({ label: 'Section', togglelabel: 'Menu', collapse: 'rail', collapsed: 'false' })) sidebar.setAttribute(name, value);
sidebar.append(slotted('heading', { rank: '3', text: 'Start' }), slotted('link', { to: '/', label: 'Home' }), slotted('link', { to: '/elsewhere', label: 'Here' }), slotted('heading', { rank: '3', text: 'More' }), slotted('link', { to: '/atoms', label: 'Atoms' }));
document.body.append(sidebar);
const folded = block('sidebar', { label: 'Closed', togglelabel: 'Menu', collapse: 'rail', collapsed: 'true' });
folded.append(slotted('link', { to: '/', label: 'Home' }));
const wordless = block('sidebar', { label: 'No toggle' });
await wait();
const sideToggle = sidebar.querySelector('ir-icon-button > button') as HTMLButtonElement;
const sideNav = sidebar.querySelector('nav') as HTMLElement;
const sideNavBlock = sideNav.parentElement as HTMLElement;
const sidebarShape = {
  navLabel: attr(sideNav, 'aria-label'),
  groups: sideNav.querySelectorAll(':scope > div').length,
  headings: [...sideNavBlock.querySelectorAll('ir-heading')].map(heading => heading.getAttribute('text')),
  listItems: [...sideNavBlock.querySelectorAll('ir-list')].map(list => list.querySelectorAll(':scope > [role=listitem]').length),
  listNames: [...sideNavBlock.querySelectorAll('ir-list')].map(list => attr(list, 'aria-labelledby') !== null),
  current: [...sideNavBlock.querySelectorAll('a')].map(link => link.getAttribute('aria-current')),
  expanded: attr(sideToggle, 'aria-expanded'),
  controls: attr(sideToggle, 'aria-controls') === sideNavBlock.id,
  hidden: sideNavBlock.hidden,
  toggleLabel: attr(sideToggle, 'aria-label'),
};
sideToggle.click();
const sidebarFolded = { expanded: attr(sideToggle, 'aria-expanded'), hidden: sideNavBlock.hidden, rail: (sidebar.firstElementChild?.className ?? '').includes('ir:border-e') };
sideToggle.click();
const sidebarOpened = { expanded: attr(sideToggle, 'aria-expanded'), hidden: sideNavBlock.hidden };
const startsFolded = { hidden: (folded.querySelector('nav')?.parentElement as HTMLElement).hidden, expanded: attr(folded.querySelector('ir-icon-button > button'), 'aria-expanded') };
const sidebarWordless = { drawn: wordless.firstElementChild !== null, missing: wordless.dataset.irMissing };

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
typeIn('dr');
const markedOption = listbox.querySelector('[role=option]') as HTMLElement;
const marked = { text: markedOption.textContent, heavy: markedOption.querySelector('span span')?.textContent, ticks: markedOption.querySelectorAll('[data-ir-icon]').length };
typeIn('Paris');
const chosenOption = listbox.querySelector('[role=option]') as HTMLElement;
const chosenTick = { text: chosenOption.textContent, ticks: chosenOption.querySelectorAll('[data-ir-icon]').length, aria: chosenOption.getAttribute('aria-selected') };
const looks = {
  listKeepsItsClasses: listbox.classList.contains('ir:text-start') && listbox.classList.contains('ir:ir-frame-overlay'),
  noCardBar: [listbox].every(panel => !panel.classList.contains('ir:ir-frame-card')),
  marked,
  chosenTick,
};

console.log(
  JSON.stringify({
    looks,
    tabs: { start: tabsStart, static: tabsStatic, walk: tabsWalk, focusFollows: tabsFocusFollows, clicked: tabsClicked, rtlSelected, noItems: tabless.dataset.irMissing, noLabel: unlabelledTabs.dataset.irMissing },
    combobox: { static: comboStatic, filtered, allA, none, walk: comboWalk, selectedMarks, focusStays, enterPrevented, afterEnter, enterNothing, escOne, escTwo, clicked, tabbed, wasWorked },
    sidebar: { shape: sidebarShape, folded: sidebarFolded, opened: sidebarOpened, startsFolded, wordless: sidebarWordless },
    mixed: { state: mixedState, kept: mixedKept, chosen: mixedChosen, again: mixedAgain },
  }),
);
