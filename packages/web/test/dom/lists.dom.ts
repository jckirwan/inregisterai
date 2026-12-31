/**
 * Lists that take several choices, options with a second line or a reason, the keys of a list, and a tree that keeps what is
 * selected and ticked, each on the recipe that uses it, drawn by the live runtime in a fake DOM (happy-dom). It lays nothing
 * out, so a page of a list is ten rows here. Run in its own process by `lists.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/here', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLImageElement', 'HTMLAnchorElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLButtonElement', 'HTMLTextAreaElement', 'HTMLSelectElement', 'HTMLDialogElement', 'HTMLDetailsElement', 'HTMLFormElement', 'SVGElement', 'DocumentFragment', 'File', 'DataTransfer'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
Reflect.set(globalThis, 'matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
(await import('../../src/blocks/define.ts')).defineBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { definition } = await import('../../src/definition.ts');

const wait = (ms = 15): Promise<void> => new Promise(done => setTimeout(done, ms));
/** What the recipe on the page said to it, in order. */
let heard: string[] = [];
const draw = async (composition: readonly object[], events: Readonly<Record<string, readonly string[]>> = {}): Promise<HTMLElement> => {
  heard = [];
  const host = document.createElement('div');
  document.body.replaceChildren(host);
  // The page answers each event of its first block with an action, which is how a page hears a recipe.
  const on = Object.fromEntries(Object.entries(events).map(([event, fields]) => [event, { action: `said.${event}`, args: Object.fromEntries(fields.map(one => [one, { $bind: `event.${one}` }])) }]));
  const page = { name: 'closed-list', level: 'page', kind: 'composition', route: '/here', purpose: 'Test page.', frame: 'plain', composition: composition.map((one, index) => (index === 0 ? { ...one, on } : one)) };
  drawPage(host, { definition: { ...definition, entries: { ...definition.entries, 'closed-list': page } } as never, page: 'closed-list', onAction: ({ action, args }) => void heard.push(`${action.slice(5)} ${Object.values(args).map(one => JSON.stringify(one)).join(' ')}`.trim()) });
  await wait();
  return host;
};
const said = (): string[] => heard.splice(0);
/** What a control is called: the name it is given, else its words. */
const nameOf = (one: Element): string => (one.getAttribute('aria-label') ?? one.textContent ?? '').trim();
const at = (): string => {
  const one = document.activeElement;
  return one === null || one === document.body ? '(nothing)' : `${one.localName}:${nameOf(one) || (one as HTMLInputElement).name || ''}`;
};
const key = async (name: string, more: object = {}): Promise<void> => {
  document.activeElement?.dispatchEvent(new window.KeyboardEvent('keydown', { key: name, bubbles: true, composed: true, cancelable: true, ...more }) as never);
  await wait();
};
const button = (host: HTMLElement, words: string): HTMLButtonElement => [...host.querySelectorAll('button')].find(one => nameOf(one) === words) as HTMLButtonElement;
const press = async (one: HTMLElement): Promise<void> => {
  one.focus();
  one.click();
  await wait();
};
const type = async (one: HTMLInputElement | HTMLTextAreaElement, words: string): Promise<void> => {
  one.focus();
  one.value = words;
  one.dispatchEvent(new window.Event('input', { bubbles: true }) as never);
  await wait();
};
const seen: Record<string, unknown> = {};

/** One recipe at a time, so what one gets wrong does not hide the rest. */
const part = async (run: () => Promise<void>): Promise<void> => {
  try {
    await run();
  } catch (problem) {
    errors.push(problem instanceof Error ? (problem.stack ?? problem.message) : String(problem));
  }
};

const opt = (value: string, more: { props?: object; text?: object } = {}): object => ({ use: 'option', props: { value, ...more.props }, text: { label: value, ...more.text } });
const fruit = [opt('Apple'), opt('Banana', { text: { description: 'Yellow' } }), opt('Cherry', { props: { disabled: true }, text: { reason: 'Sold out' } }), opt('Damson')];
const options = (host: Element): HTMLElement[] => [...host.querySelectorAll<HTMLElement>('ir-option')];
const state = (host: Element): string[] => options(host).filter(one => !one.hidden).map(one => `${one.getAttribute('label')} ${one.getAttribute('aria-selected')}${one.querySelector(':scope > [data-ir-icon]:not([data-ir-lead])') ? ' tick' : ''}`);
const listbox = (host: Element): HTMLElement => host.querySelector('[role=listbox]') as HTMLElement;

// A standing list, several choices.
await part(async () => {
  const host = await draw([{ use: 'option-list', props: { multiple: true, chosen: ['Banana'] }, text: { label: 'Fruit' }, slots: { options: fruit } }], { picks: ['values'] });
  const list = listbox(host);
  const first = { multi: list.getAttribute('aria-multiselectable'), name: document.getElementById(list.getAttribute('aria-labelledby') ?? '')?.textContent?.trim(), state: state(host), stops: options(host).filter(one => one.tabIndex === 0).map(one => one.getAttribute('label')) };
  const banana = options(host)[1] as HTMLElement;
  banana.focus();
  await key('ArrowUp');
  await key(' ');
  const picked = { state: state(host), said: said() };
  await key('PageDown');
  const paged = at();
  await key('PageUp');
  const back = at();
  // The disabled one is reached, and a press or Enter does not choose it.
  await key('ArrowDown');
  await key('ArrowDown');
  const cherry = options(host)[2] as HTMLElement;
  const reached = document.activeElement === cherry;
  await key('Enter');
  cherry.click();
  await wait();
  await key('ArrowDown');
  const off = {
    reached,
    disabled: cherry.getAttribute('aria-disabled'),
    reason: cherry.querySelector('[data-ir-reason]')?.textContent,
    selected: cherry.getAttribute('aria-selected'),
    said: said(),
    movedOn: at(),
    description: options(host)[1]?.textContent,
  };
  (document.activeElement as HTMLElement).blur();
  list.dispatchEvent(new window.FocusEvent('focusout', { bubbles: true }) as never);
  seen['standing'] = { first, picked, paged, back, off, after: options(host).filter(one => one.tabIndex === 0).map(one => one.getAttribute('label')) };
});

// A list behind a button, several choices and one.
await part(async () => {
  const host = await draw([{ use: 'listbox-select', props: { multiple: true }, text: { label: 'Fruit', placeholder: 'Pick' }, slots: { options: fruit } }], { picks: ['values'] });
  const trigger = host.querySelector('[role=combobox]') as HTMLButtonElement;
  await press(trigger);
  await press(options(host)[0] as HTMLElement);
  await press(options(host)[3] as HTMLElement);
  const many = { said: said(), words: trigger.textContent?.trim(), open: trigger.getAttribute('aria-expanded') };
  const one = await draw([{ use: 'listbox-select', props: { tabtakes: true }, text: { label: 'Fruit', placeholder: 'Pick' }, slots: { options: fruit } }], { change: ['value'] });
  const button_ = one.querySelector('[role=combobox]') as HTMLButtonElement;
  await press(button_);
  (options(one)[1] as HTMLElement).focus();
  await key('Tab');
  seen['select'] = { many, tab: { said: said(), words: button_.textContent?.trim() } };
});

// A field you type in.
await part(async () => {
  const groups = [{ use: 'option-group', text: { label: 'Red' }, slots: { options: [{ use: 'text', text: { text: 'Red fruit' } }, opt('Apple'), opt('Cherry')] } }, opt('Banana'), opt('Damson', { props: { disabled: true }, text: { reason: 'Sold out' } })];
  const host = await draw([{ use: 'combobox', props: { name: 'f', multiple: true, openonfocus: true }, text: { label: 'Fruit', result: 'choice', results: 'choices' }, slots: { options: groups } }], { picks: ['values'] });
  const field = host.querySelector('input') as HTMLInputElement;
  const closed = field.getAttribute('aria-expanded');
  field.focus();
  await wait();
  const opened = { open: field.getAttribute('aria-expanded'), options: listbox(host).querySelectorAll('[role=option]').length, heading: host.querySelector('ir-text p')?.closest('ir-option-group') ? host.querySelector('ir-option-group p')?.getAttribute('role') : undefined };
  const active = (): string => document.getElementById(field.getAttribute('aria-activedescendant') ?? '')?.getAttribute('label') ?? '-';
  await key('ArrowDown');
  await key('Enter');
  await key('PageDown');
  const paged = active();
  await key('Enter');
  const onDisabled = said();
  await key('PageUp');
  await key('ArrowDown');
  await key('Enter');
  const taken = {
    multi: listbox(host).getAttribute('aria-multiselectable'),
    state: state(host),
    open: field.getAttribute('aria-expanded'),
    value: field.value,
    active: options(host).filter(one => one.hasAttribute('data-ir-active')).map(one => one.getAttribute('label')),
  };
  const single = await draw([{ use: 'combobox', props: { name: 'g', tabtakes: true }, text: { label: 'Fruit', result: 'choice', results: 'choices' }, slots: { options: [opt('Apple'), opt('Banana')] } }]);
  const input = single.querySelector('input') as HTMLInputElement;
  input.focus();
  await wait();
  const stayed = input.getAttribute('aria-expanded');
  await key('ArrowDown');
  await key('ArrowDown');
  await key('Tab');
  const tabbed = { stayed, value: input.value, open: input.getAttribute('aria-expanded') };
  await key('ArrowDown');
  const reopened = document.getElementById(input.getAttribute('aria-activedescendant') ?? '')?.getAttribute('label');
  seen['combobox'] = { closed, opened, paged, onDisabled, taken, tabbed, reopened };
});

// A tree that keeps what is selected and ticked.
await part(async () => {
  const leaf = (value: string): object => ({ use: 'tree-leaf', props: { value }, text: { label: value } });
  const items = [{ use: 'tree-branch', text: { label: 'docs' }, props: { startopen: true, value: 'docs' }, slots: { items: [leaf('guide'), leaf('notes')] } }, { use: 'row', slots: { items: [{ use: 'button', props: { value: 'readme', emphasis: 'text' }, text: { label: 'readme' } }, { use: 'button', text: { label: 'Rename' } }, { use: 'link', props: { to: '/x' }, text: { label: 'View' } }] } }];
  const host = await draw([{ use: 'tree', props: { tick: true }, text: { label: 'Files' }, slots: { items } }], { ticked: ['values'] });
  const tree = host.querySelector('[role=tree]') as HTMLElement;
  const rows = (): string[] => [...tree.querySelectorAll<HTMLElement>('[role=treeitem]')].map(one => `${one.localName === 'ir-row' ? 'row' : one.textContent?.trim()} ${one.getAttribute('aria-level')} ${one.getAttribute('aria-checked') ?? '-'} ${one.getAttribute('aria-selected') ?? '-'} ${one.tabIndex}`);
  const first = rows();
  button(host, 'guide').focus();
  await key(' ');
  const mixed = { rows: rows(), said: said() };
  button(host, 'docs').focus();
  await key(' ');
  const all = { rows: rows(), said: said() };
  await key('End');
  const row = document.activeElement as HTMLElement;
  const rowNow = {
    role: row.getAttribute('role'),
    name: document.getElementById(row.getAttribute('aria-labelledby') ?? '')?.textContent?.trim(),
    controls: [...row.querySelectorAll<HTMLElement>('button, a[href]')].map(one => one.tabIndex),
    items: tree.querySelectorAll('[role=treeitem]').length,
  };
  const chosen = await draw([{ use: 'tree', props: { select: 'many' }, text: { label: 'Files' }, slots: { items } }], { picks: ['values'] });
  button(chosen, 'guide').focus();
  await press(button(chosen, 'guide'));
  await key('ArrowDown');
  await key(' ');
  const several = { multi: chosen.querySelector('[role=tree]')?.getAttribute('aria-multiselectable'), guide: button(chosen, 'guide').getAttribute('aria-selected'), notes: button(chosen, 'notes').getAttribute('aria-selected'), said: said() };
  const single = await draw([{ use: 'tree', props: { select: 'one', selected: ['notes'] }, text: { label: 'Files' }, slots: { items } }], { picks: ['values'] });
  const chosenNow = (): string[] => [...single.querySelectorAll('[role=treeitem][aria-selected=true]')].map(one => one.textContent?.trim() ?? '');
  const given = { selected: chosenNow(), stop: button(single, 'notes').tabIndex, multi: single.querySelector('[role=tree]')?.getAttribute('aria-multiselectable') };
  await press(button(single, 'guide'));
  seen['tree'] = { first, mixed, all, rowNow, several, one: { given, then: chosenNow(), said: said() } };
});

console.log(JSON.stringify({ ...seen, errors }));
process.exit(0);
