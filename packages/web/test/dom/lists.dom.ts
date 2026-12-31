/**
 * Lists, search lists and toolbars (0197), drawn in a real DOM (happy-dom).
 * Run in its own process by `lists.test.ts`. It prints one JSON line with what it saw, so the test can check it.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';
import type { Behaviour, BehaviourContext, Item } from '../../src/behaviours/behaviour.ts';

const window = new Window({ url: 'http://localhost/' });
const names = ['document', 'HTMLElement', 'HTMLButtonElement', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLAnchorElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'KeyboardEvent', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
defineRegistered();

const wait = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 20));
const make = (tag: string, settings: Record<string, string> = {}, ...inside: Element[]): HTMLElement => {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(settings)) element.setAttribute(name, value);
  element.append(...inside);
  return element;
};
const controlOf = (element: HTMLElement): HTMLElement => element.querySelector<HTMLElement>(':scope > button, :scope > input, :scope > select, :scope > hr') ?? element;
const raised: [string, unknown][] = [];
const attach = async (path: string, element: HTMLElement, reads: Record<string, unknown>): Promise<void> => {
  const { behaviour } = (await import(path)) as { behaviour: Behaviour };
  const context = {
    element,
    control: () => element,
    controlOf,
    items: (): Item[] => [...element.children].map((one, index) => ({ element: one as HTMLElement, control: controlOf(one as HTMLElement), key: String(index + 1) })),
    cells: () => [],
    raise: (event: string, detail?: unknown) => (raised.push([event, detail]), undefined),
    motion: () => 0,
    lessMotion: () => true,
    time: (_: string, fallback: number) => fallback,
    announce: () => {},
    rightToLeft: () => false,
  } as unknown as BehaviourContext;
  behaviour.attach(context).update(reads);
};
const press = (on: Element, key: string): void => void on.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }) as unknown as Event);

// A divider among the choices of a search list is no option, and the list marks the chosen one by the field's words.
const field = make('input') as HTMLInputElement;
field.id = 'search';
field.value = 'Pear';
const holder = make('div', { id: 'holder' }, field);
const rule = make('ir-divider');
const pear = make('ir-option', { value: 'pear', label: 'Pear', size: 'lede', hint: 'P' });
const list = make('ir-stack', { id: 'list' }, make('ir-option', { value: 'apple', label: 'Apple' }), rule, pear);
document.body.append(holder, list);
await wait();
await attach('../../src/behaviours/active-descendant.ts', list, { field: 'holder', open: true });
await wait();
press(field, 'ArrowDown');

// A group among the choices of a select is a real group of the browser's own list.
const select = make('ir-select', { label: 'Fruit' }, make('ir-option-group', { label: 'Soft' }, make('ir-option', { value: 'fig', label: 'Fig' })));
document.body.append(select);
await wait();

const decorative = make('ir-divider', { decorative: 'true' });
const heard = make('ir-divider', { direction: 'down', decorative: 'false' });
const alert = make('ir-card', { kind: 'alert' });
const columns = make('ir-list', { kind: 'bare', columns: '3' });
document.body.append(decorative, heard, alert, columns);
await wait();

// Rows with a box in them are a grid, one Tab stop, and say which is selected.
const box = make('input', { type: 'checkbox' });
const rows = make('div', {}, make('ir-row', {}, make('ir-text', {}), box), make('ir-row', {}, make('ir-text', {})));
document.body.append(rows);
await attach('../../src/behaviours/grid-list.ts', rows, { label: 'Files' });
box.click();
await wait();

// Each item keeps its own stop, and the arrows pass over a disabled one.
const [one, two, three] = [make('button'), make('button', { 'aria-disabled': 'true' }), make('button')];
const headers = make('div', {}, one!, two!, three!);
document.body.append(headers);
await attach('../../src/behaviours/roving-focus.ts', headers, { eachstop: true, orientation: 'vertical' });
(one as HTMLElement).focus();
press(one!, 'ArrowDown');

console.log(
  JSON.stringify({
    ruleRole: rule.querySelector('hr')?.getAttribute('role') ?? null,
    pearActive: field.getAttribute('aria-activedescendant') === pear.id,
    pearTicked: pear.querySelector('[data-ir-icon]') !== null,
    hint: pear.querySelector('[data-ir-hint]')?.textContent ?? null,
    group: select.querySelector('optgroup')?.label ?? null,
    skipped: decorative.querySelector('hr')?.getAttribute('aria-hidden') ?? null,
    heard: [heard.querySelector('hr')?.getAttribute('aria-hidden') ?? null, heard.querySelector('hr')?.getAttribute('aria-orientation') ?? null],
    alert: alert.getAttribute('role'),
    columns: columns.className.includes('ir:grid-cols-3'),
    grid: [rows.getAttribute('role'), rows.firstElementChild?.getAttribute('role'), rows.firstElementChild?.getAttribute('aria-selected')],
    stops: [...rows.querySelectorAll('[tabindex="0"]')].length,
    passed: document.activeElement === three,
    natural: [one!.getAttribute('tabindex'), three!.getAttribute('tabindex')],
  }),
);
process.exit(0);
