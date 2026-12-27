/**
 * Menus and choices as compositions (#227, 0053): menu items that tick, pick and open a submenu; a menubar; a select drawn by the
 * page from a button and a listbox; a group of toggle buttons with at most one pressed; a navigation disclosure; and a behaviour
 * read given a shared word. Drawn by the live runtime in a fake DOM (happy-dom). Run in its own process by
 * `composed-choices.test.ts`. Prints one JSON line.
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

const button = (label: string): object => ({ use: 'button', text: { label } });
const page = {
  name: 'choices-test',
  level: 'page',
  kind: 'composition',
  route: '/choices-test',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    {
      use: 'menu',
      handle: 'kinds',
      text: { label: 'View' },
      slots: {
        items: [
          { use: 'option-group', text: { label: 'Account' }, slots: { options: [button('Profile'), button('Billing')] } },
          { use: 'divider' },
          { use: 'checkbox', props: { name: 'bar' }, text: { label: 'Status bar' } },
          { use: 'radio', props: { name: 'side', value: 'top' }, text: { label: 'Top' } },
          { use: 'radio', props: { name: 'side', value: 'bottom' }, text: { label: 'Bottom' } },
          { use: 'menu', props: { side: 'end' }, text: { label: 'More tools' }, slots: { items: [button('Save page'), button('Developer tools')] } },
        ],
      },
    },
    { use: 'menu', handle: 'languages', text: { label: 'Language' }, slots: { items: ['en', 'fr'].map(value => ({ use: 'radio', props: { name: 'lang', value, checked: value === 'en' ? 'true' : 'false' }, text: { label: value } })) } },
    { use: 'menu', handle: 'views', props: { keepopen: true }, text: { label: 'Sort' }, slots: { items: ['new', 'old'].map(value => ({ use: 'radio', props: { name: 'sort', value }, text: { label: value } })) } },
    {
      use: 'menubar',
      text: { label: 'Editor' },
      slots: {
        menus: [
          { use: 'menu', text: { label: 'File' }, slots: { items: [button('New tab'), button('Print')] } },
          { use: 'menu', text: { label: 'Edit' }, slots: { items: [button('Undo'), button('Redo')] } },
        ],
      },
    },
    {
      use: 'listbox-select',
      props: { value: 'banana' },
      text: { label: 'Fruit', placeholder: 'Pick a fruit' },
      on: { change: { action: 'fruit', args: { value: { $bind: 'event.value' } } } },
      slots: {
        options: ['apple', 'banana', 'blueberry'].map(value => ({ use: 'option', props: { value }, text: { label: value[0]?.toUpperCase() + value.slice(1) } })),
      },
    },
    {
      use: 'listbox-select',
      props: { labelplace: 'inside' },
      text: { label: 'Vegetable', placeholder: 'Pick one' },
      slots: { options: ['leek', 'kale'].map(value => ({ use: 'option', props: { value }, text: { label: value } })) },
    },
    {
      use: 'listbox-select',
      text: { label: 'Dish', placeholder: 'Pick a dish' },
      slots: {
        options: [
          { use: 'option-group', text: { label: 'Mains' }, slots: { options: [{ use: 'text', props: { size: 'small' }, text: { text: 'Mains' } }, ...['pie', 'stew'].map(value => ({ use: 'option', props: { value }, text: { label: value } }))] } },
          { use: 'divider' },
          { use: 'option-group', text: { label: 'Sweets' }, slots: { options: ['tart', 'fool'].map(value => ({ use: 'option', props: { value }, text: { label: value } })) } },
        ],
      },
    },
    {
      use: 'toggle-group',
      text: { label: 'Alignment' },
      on: { pick: { action: 'align', args: { key: { $bind: 'event.key' }, index: { $bind: 'event.index' } } } },
      slots: { items: ['Left', 'Centre', 'Right'].map((label, index) => ({ use: 'toggle-button', props: { pressed: index === 0 }, text: { label } })) },
    },
    { use: 'toggle-button', props: { pressed: true, mark: 'none' }, text: { label: 'Plain' }, handle: 'plain' },
    {
      use: 'nav-disclosure',
      text: { label: 'Getting started' },
      slots: { links: [{ use: 'link', props: { to: '/a' }, text: { label: 'Introduction' } }, { use: 'link', props: { to: '/b' }, text: { label: 'Installation' } }] },
    },
    {
      use: 'option-group',
      handle: 'worded',
      text: { label: 'Plans' },
      behaviours: [{ use: 'pick-one', with: { label: { $word: 'plans.choose' } } }],
      slots: { options: [{ use: 'radio', props: { name: 'plan', value: 'a' }, text: { label: 'A' } }] },
    },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, [page.name]: page } };
useDefinition(definition as never);
const target = document.createElement('div');
document.body.append(target);
const changes: unknown[] = [];
drawPage(target, { definition: definition as never, page: page.name, language: 'fr', onAction: ({ action, args }) => void changes.push({ action, ...args }) });

const tick = (): Promise<void> => new Promise(done => setTimeout(done, 30));
await tick();

function press(key: string, on: Element | null = document.activeElement): boolean {
  const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  (on ?? document.body).dispatchEvent(event as unknown as Event);
  return event.defaultPrevented;
}
const named = (one: Element | null): string => (one?.getAttribute('aria-label') ?? one?.closest('ir-checkbox, ir-radio')?.textContent ?? one?.textContent ?? '').trim();
const focused = (): string => named(document.activeElement);
const attr = (element: Element | null | undefined, name: string): string | null => element?.getAttribute(name) ?? null;
const seen: Record<string, unknown> = {};

// Menu item kinds.
const menus = [...target.querySelectorAll('[role=menu]')] as HTMLElement[];
const kinds = menus[0] as HTMLElement;
const kindsButton = target.querySelector('ir-button > button') as HTMLButtonElement;
const own = (list: HTMLElement): HTMLElement[] => [...list.querySelectorAll<HTMLElement>('[role^=menuitem]')].filter(one => one.parentElement?.closest('[role=menu]') === list);
kindsButton.focus();
kindsButton.click();
await tick();
seen['kinds'] = {
  roles: own(kinds).map(one => `${one.getAttribute('role')}:${named(one)}`),
  group: attr(kinds.querySelector('ir-option-group'), 'role'),
  separator: kinds.querySelector('ir-divider hr')?.getAttribute('role') ?? 'separator',
  first: focused(),
};
const walk: string[] = [];
for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown']) {
  press(key);
  walk.push(focused());
}
seen['kindsWalk'] = walk;
// Back on the box: Enter ticks it and keeps the menu open.
press('Home');
press('ArrowDown');
press('ArrowDown');
const box = document.activeElement as HTMLInputElement;
press('Enter');
await tick();
seen['tick'] = { on: named(box), checked: box.checked, open: !(kinds.closest('ir-card') as HTMLElement).hidden };
// The submenu: Right opens it at its first item, Left puts it away and goes back to its button.
press('End');
const subButton = document.activeElement as HTMLElement;
press('ArrowRight');
await tick();
const sub = menus[1] as HTMLElement;
seen['submenu'] = { button: named(subButton), haspopup: attr(subButton, 'aria-haspopup'), opened: attr(subButton, 'aria-expanded'), at: focused() };
press('ArrowLeft');
await tick();
seen['submenuBack'] = { closed: (sub.closest('ir-card') as HTMLElement).hidden, at: focused(), outerOpen: !(kinds.closest('ir-card') as HTMLElement).hidden };
press('Escape');
await tick();

// The menubar.
const bar = target.querySelector('[role=menubar]') as HTMLElement;
const barItems = [...bar.querySelectorAll<HTMLElement>(':scope > ir-button > button')];
seen['menubar'] = { name: attr(bar, 'aria-label'), roles: barItems.map(one => one.getAttribute('role')), tabindex: barItems.map(one => one.tabIndex) };
barItems[0]?.focus();
press('ArrowRight');
const moved = focused();
press('ArrowRight');
const wrapped = focused();
press('ArrowDown');
await tick();
const inFile = focused();
press('ArrowRight');
await tick();
await tick();
seen['menubarKeys'] = { moved, wrapped, inFile, carried: focused(), editOpen: attr(barItems[1], 'aria-expanded'), fileOpen: attr(barItems[0], 'aria-expanded'), tabindex: barItems.map(one => one.tabIndex) };
press('Escape');
await tick();

// The select drawn by the page.
const trigger = target.querySelector('ir-listbox-select ir-button > button, [role=combobox]') as HTMLButtonElement;
const listbox = target.querySelector('[role=listbox]') as HTMLElement;
const options = (): HTMLElement[] => [...listbox.querySelectorAll<HTMLElement>('[role=option]')];
const nameOf = (id: string | null): string => (id === null ? '' : (document.getElementById(id)?.textContent ?? '').trim());
seen['select'] = {
  role: attr(trigger, 'role'),
  haspopup: attr(trigger, 'aria-haspopup'),
  expanded: attr(trigger, 'aria-expanded'),
  name: nameOf(attr(trigger, 'aria-labelledby')),
  listName: nameOf(attr(listbox, 'aria-labelledby')),
  shows: trigger.textContent?.trim(),
  hidden: (listbox.closest('ir-card') as HTMLElement).hidden,
};
trigger.focus();
press('Enter');
trigger.click();
await tick();
seen['selectOpen'] = { expanded: attr(trigger, 'aria-expanded'), at: focused(), selected: options().map(one => attr(one, 'aria-selected')), ticked: options().map(one => one.hasAttribute('data-ir-chosen')), shown: options().map(one => !one.hidden) };
press('ArrowDown');
const down = focused();
press('b');
const typed = focused();
press('ArrowUp');
press('ArrowUp');
press(' ');
await tick();
seen['selectPick'] = { down, typed, shows: trigger.textContent?.trim(), closed: (listbox.closest('ir-card') as HTMLElement).hidden, back: document.activeElement === trigger, selected: options().map(one => attr(one, 'aria-selected')), changes: [...changes] };
changes.length = 0;

// One arrow on the select's button, not two; a pressed toggle shows a tick unless it says mark none (parity polish).
seen['arrows'] = { select: trigger.querySelectorAll('[data-ir-icon]').length };
const plain = [...target.querySelectorAll<HTMLButtonElement>('ir-toggle-button > button')].find(one => one.textContent?.trim() === 'Plain');
const ticked = [...target.querySelectorAll<HTMLButtonElement>('ir-toggle-button > button')].find(one => one.textContent?.trim() === 'Left');
seen['ticks'] = { plain: plain?.querySelectorAll('[data-ir-icon]').length, left: ticked?.querySelectorAll('[data-ir-icon]').length, plainPressed: plain?.getAttribute('aria-pressed') };

// With its label inside: resting until something is picked, then raised.
const selectNamed = (words: string): HTMLElement => [...target.querySelectorAll<HTMLElement>('ir-stack')].find(one => one.firstElementChild?.textContent?.trim() === words) as HTMLElement;
const inside = selectNamed('Vegetable');
const resting = inside.getAttribute('look');
(inside.querySelector('[role=option]') as HTMLElement).click();
await tick();
seen['inside'] = { resting, raised: inside.getAttribute('look'), above: selectNamed('Fruit').getAttribute('look') };

// Options in named groups, with a title in one and a divider between.
const dishes = selectNamed('Dish');
const dishTrigger = dishes.querySelector('[role=combobox]') as HTMLButtonElement;
const dishList = dishes.querySelector('[role=listbox]') as HTMLElement;
const dishOptions = (): HTMLElement[] => [...dishList.querySelectorAll<HTMLElement>('[role=option]')];
dishTrigger.focus();
press('ArrowDown');
await tick();
await tick();
const opened = focused();
const walked: (string | undefined)[] = [];
for (let step = 0; step < 4; step += 1) {
  press('ArrowDown');
  walked.push(focused());
}
press('t');
const lettered = focused();
press('Enter');
await tick();
seen['grouped'] = {
  options: dishOptions().map(one => one.getAttribute('label')),
  groups: [...dishList.querySelectorAll('[role=group]')].map(one => one.getAttribute('aria-label')),
  quiet: [dishList.querySelector('ir-text p'), dishList.querySelector('hr')].map(one => one?.getAttribute('role')),
  opened,
  walked,
  lettered,
  shows: dishTrigger.textContent?.trim(),
  selected: dishOptions().map(one => attr(one, 'aria-selected')),
};
changes.length = 0;

// The toggle group.
const group = target.querySelector('ir-toggle-group [role=group], [role=group][aria-label=Alignment]') as HTMLElement;
const toggles = (): HTMLButtonElement[] => [...group.querySelectorAll<HTMLButtonElement>('ir-toggle-button > button')];
seen['toggles'] = { role: attr(group, 'role'), name: attr(group, 'aria-label'), pressed: toggles().map(one => attr(one, 'aria-pressed')), tabindex: toggles().map(one => one.tabIndex) };
toggles()[2]?.click();
await tick();
const afterThird = toggles().map(one => attr(one, 'aria-pressed'));
toggles()[2]?.click();
await tick();
seen['togglesPress'] = { afterThird, afterAgain: toggles().map(one => attr(one, 'aria-pressed')), changes: [...changes] };

// The navigation disclosure.
const navButton = [...target.querySelectorAll<HTMLButtonElement>('ir-button > button')].find(one => one.textContent?.includes('Getting started')) as HTMLButtonElement;
const navPanel = target.querySelector('ir-list')?.closest('ir-card') as HTMLElement;
navButton.focus();
navButton.click();
await tick();
seen['nav'] = {
  expanded: attr(navButton, 'aria-expanded'),
  haspopup: attr(navButton, 'aria-haspopup'),
  shown: !navPanel.hidden,
  list: attr(navPanel.querySelector('ir-list'), 'role'),
  items: [...navPanel.querySelectorAll('[role=listitem]')].length,
  menus: navPanel.querySelectorAll('[role^=menu]').length,
};
(navPanel.querySelector('a') as HTMLElement).focus();
press('Escape');
await tick();
seen['navEscape'] = { hidden: navPanel.hidden, back: document.activeElement === navButton };

// A behaviour read given a shared word: said in the page's language.
seen['worded'] = attr(target.querySelector('[role=radiogroup]'), 'aria-label');

// A plain choice closes the menu, the one already picked too; with keepopen it stays; a box keeps it open.
const menuOf = async (label: string): Promise<{ button: HTMLButtonElement; card: HTMLElement; radios: HTMLInputElement[] }> => {
  const found = [...target.querySelectorAll<HTMLButtonElement>('ir-button > button')].find(one => one.textContent?.trim() === label) as HTMLButtonElement;
  const card = document.getElementById(found.getAttribute('aria-controls') ?? '') as HTMLElement;
  found.focus();
  found.click();
  await tick();
  return { button: found, card, radios: [...card.querySelectorAll<HTMLInputElement>('input')] };
};
const choose = async (label: string, index: number): Promise<{ closed: boolean; checked: boolean; back: boolean }> => {
  const menu = await menuOf(label);
  // A press with a mouse moves focus to what it presses.
  (menu.radios[index] as HTMLInputElement).focus();
  (menu.radios[index] as HTMLInputElement).click();
  await tick();
  const said = { closed: menu.card.hidden, checked: (menu.radios[index] as HTMLInputElement).checked, back: document.activeElement === menu.button };
  if (!menu.card.hidden) {
    press('Escape');
    await tick();
  }
  return said;
};
seen['pickRadio'] = await choose('Language', 1);
seen['pickAgain'] = await choose('Language', 1);
seen['pickKept'] = await choose('Sort', 1);
const ticking = await menuOf('View');
(ticking.card.querySelector('input[type=checkbox]') as HTMLInputElement).click();
await tick();
seen['tickClick'] = { closed: ticking.card.hidden };

console.log(JSON.stringify({ ...seen, errors }));
process.exit(0);
