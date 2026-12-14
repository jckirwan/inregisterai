/**
 * The combobox, a composition now (#174, 0053): a text field and a stack with the options look, with the live-value, filter,
 * active-descendant and anchor-position behaviours, and an announce for the count. Drawn by the live runtime in a fake DOM
 * (happy-dom) and held to every check the coded one passed, plus Home and End, the count said aloud, the typed words drawn
 * heavier, the tick, and a redraw that keeps the field. Run in its own process by `composed-combobox.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'HTMLOutputElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { generate } = await import('../../../generate/src/index.ts');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };

const bind = (path: string): unknown => ({ $bind: path });
const cities = ['Auckland', 'Madrid', 'Paris', 'Amsterdam', 'Athens'];
const page = {
  name: 'combobox-test',
  level: 'page',
  kind: 'composition',
  route: '/combobox-test',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    {
      use: 'combobox',
      props: { name: 'city', field: 'city', required: true, value: bind('state.t.value') },
      text: { label: bind('state.t.label'), result: 'choice', results: 'choices' },
      slots: { options: cities.map(label => ({ use: 'option', props: { value: label.toLowerCase() }, text: { label } })) },
      on: { change: { action: 'city', args: { value: bind('event.value') } } },
    },
    { use: 'field-hint', props: { for: 'city' }, text: { text: 'Where you live' } },
    // With no label, nothing is drawn.
    { use: 'combobox', props: { name: 'none' }, text: { label: '', result: 'choice', results: 'choices' } },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, [page.name]: page } };

interface T {
  value: string | undefined;
  label: string;
}
let state: { t: T } = { t: { value: undefined, label: 'City' } };
const heard: string[] = [];
const target = document.createElement('div');
document.body.append(target);
const drawn = drawPage(target, { definition: definition as never, page: page.name, state, onAction: ({ action, args }) => void (action === 'city' && heard.push(String(args['value']))) });
const set = (change: Partial<T>): void => {
  state = { t: { ...state.t, ...change } };
  drawn.update(state);
};
const tick = (): Promise<void> => new Promise(done => setTimeout(done, 0));
await tick();

const attr = (element: Element | null | undefined, name: string): string | null => element?.getAttribute(name) ?? null;
function press(key: string, on: Element | null = document.activeElement): boolean {
  const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  (on ?? document.body).dispatchEvent(event as unknown as Event);
  return event.defaultPrevented;
}

const field = target.querySelector('input') as HTMLInputElement;
const listbox = target.querySelector('[role=listbox]') as HTMLElement;
const choices = (): string[] => [...listbox.querySelectorAll<HTMLElement>('[role=option]')].filter(option => !option.hidden).map(option => option.textContent?.trim() ?? '');
const said = (): string => target.querySelector('output')?.textContent ?? '';
const seen: Record<string, unknown> = {};

seen['static'] = {
  role: attr(field, 'role'),
  autocompleteKind: attr(field, 'aria-autocomplete'),
  controls: attr(field, 'aria-controls') === listbox?.id && listbox.id !== '',
  expanded: attr(field, 'aria-expanded'),
  hidden: listbox?.hidden,
  name: field.name,
  id: field.id,
  describedBy: attr(field, 'aria-describedby'),
  required: field.required,
  labelFor: target.querySelector('label')?.getAttribute('for'),
  labelWords: target.querySelector('label')?.textContent,
  autocomplete: attr(field, 'autocomplete'),
  options: listbox?.querySelectorAll('[role=option]').length,
  noLabelDrawn: target.querySelectorAll('input').length,
  arrowHidden: attr(target.querySelector('[data-ir-icon=down]'), 'aria-hidden'),
};

const typeIn = async (text: string): Promise<void> => {
  field.value = text;
  field.dispatchEvent(new window.Event('input', { bubbles: true }) as unknown as Event);
  await tick();
};
field.focus();
await typeIn('AM');
seen['filtered'] = { options: choices(), expanded: attr(field, 'aria-expanded'), hidden: listbox.hidden, active: attr(field, 'aria-activedescendant'), said: said() };
seen['heavier'] = [...listbox.querySelectorAll<HTMLElement>('[role=option]:not([hidden]) .ir\\:font-semibold')].map(one => one.textContent);
await typeIn('a');
seen['allA'] = { options: choices(), said: said() };
await typeIn('zzz');
seen['none'] = { options: choices(), hidden: listbox.hidden, expanded: attr(field, 'aria-expanded'), said: said() };
await typeIn('a');
const activeWords = (): string => document.getElementById(attr(field, 'aria-activedescendant') ?? '')?.textContent?.trim() ?? '';
const walk: string[] = [];
for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp']) {
  press(key, field);
  await tick();
  walk.push(activeWords());
}
seen['walk'] = walk;
seen['selectedMarks'] = [...listbox.querySelectorAll('[role=option]')].filter(option => option.getAttribute('aria-selected') === 'true').length;
seen['focusStays'] = document.activeElement === field;
press('Home', field);
await tick();
seen['home'] = { active: attr(field, 'aria-activedescendant'), open: attr(field, 'aria-expanded') };
press('ArrowDown', field);
press('End', field);
await tick();
seen['end'] = { active: attr(field, 'aria-activedescendant'), open: attr(field, 'aria-expanded') };
press('ArrowDown', field);
await tick();
seen['enterPrevented'] = press('Enter', field);
await tick();
seen['afterEnter'] = { value: field.value, hidden: listbox.hidden, expanded: attr(field, 'aria-expanded'), heard: [...heard] };
// Opened again, the one taken has a tick.
press('ArrowDown', field);
await tick();
seen['tick'] = [...listbox.querySelectorAll<HTMLElement>('[role=option]:not([hidden])')].map(one => `${one.textContent?.trim()}:${one.querySelector('[data-ir-icon=check]') !== null}`);
press('Escape', field);
await tick();
await typeIn('par');
seen['enterNothing'] = press('Enter', field);
press('Escape', field);
await tick();
seen['escOne'] = { value: field.value, hidden: listbox.hidden, expanded: attr(field, 'aria-expanded') };
press('Escape', field);
await tick();
seen['escTwo'] = { value: field.value, hidden: listbox.hidden, heard: [...heard] };
await typeIn('ath');
const athens = listbox.querySelector<HTMLElement>('[role=option]:not([hidden])');
const down = new window.MouseEvent('pointerdown', { bubbles: true, cancelable: true });
athens?.dispatchEvent(down as unknown as Event);
seen['pressKeepsFocus'] = down.defaultPrevented;
athens?.click();
await tick();
seen['clicked'] = { value: field.value, hidden: listbox.hidden, heard: [...heard] };
await typeIn('ma');
press('Tab', field);
await tick();
seen['tabbed'] = { value: field.value, hidden: listbox.hidden };
await typeIn('a');
press('ArrowUp', field);
await tick();
seen['upFromField'] = activeWords();
press('Escape', field);
await tick();

// The look: the list keeps the overlay's box and is not drawn as a card; a choice draws the typed words heavier without
// changing its words, and the one whose words are exactly what was typed has a tick, while not being the active one.
await typeIn('dr');
const markedOption = listbox.querySelector<HTMLElement>('[role=option]:not([hidden])');
const marked = { text: markedOption?.textContent?.trim(), heavy: markedOption?.querySelector('span span')?.textContent, ticks: markedOption?.querySelectorAll('[data-ir-icon]').length };
await typeIn('Paris');
const chosenOption = listbox.querySelector<HTMLElement>('[role=option]:not([hidden])');
seen['looks'] = {
  listKeepsItsClasses: listbox.classList.contains('ir:text-start') && listbox.classList.contains('ir:ir-frame-overlay'),
  noCardBar: !listbox.classList.contains('ir:ir-frame-card'),
  marked,
  chosenTick: { text: chosenOption?.textContent?.trim(), ticks: chosenOption?.querySelectorAll('[data-ir-icon]').length, aria: chosenOption?.getAttribute('aria-selected') },
};
press('Escape', field);
await tick();

// A press on an empty field opens the whole list.
await typeIn('');
press('Escape', field);
await tick();
field.click();
await tick();
seen['clickEmpty'] = { hidden: listbox.hidden, options: choices().length };
press('Escape', field);
await tick();

// Redraw: the page gives new words and a new label. The field keeps its input, and what was typed is not overwritten by a value
// that did not change.
const input = field;
set({ value: 'Paris' });
await tick();
const given = { value: field.value, heard: [...heard] };
await typeIn('Pa');
set({ label: 'Town' });
await tick();
seen['redraw'] = { given, sameInput: target.querySelector('input') === input, typedKept: field.value, label: target.querySelector('label')?.textContent, sameList: target.querySelector('[role=listbox]') === listbox };

seen['errors'] = errors;
console.log(JSON.stringify(seen));
