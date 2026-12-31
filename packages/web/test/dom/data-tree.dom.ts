/**
 * The data tree (0198) and a tree's ticks, drawn by the live runtime in a fake DOM (happy-dom). Run in its own process by
 * `data-tree.test.ts`. Prints one JSON line.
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

const rows = (host: Element): HTMLElement[] => [...host.querySelectorAll<HTMLElement>('[role=treeitem]')];
const state = (host: Element): string[] => rows(host).map(one => `${one.getAttribute('aria-level')} ${one.dataset['value'] ?? nameOf(one)} ${one.getAttribute('aria-checked') ?? ''}`.trim());
const items = [{ value: 'docs', label: 'Docs', items: [{ value: 'one', label: 'One' }, { value: 'two', label: 'Two' }] }, { value: 'notes', label: 'Notes' }];
const tree = (props: object = {}, text: object = {}): object => ({ use: 'data-tree', props: { items, ...props }, text: { label: 'Files', ...text } });

// Arrows open a branch and go into it.
await part(async () => {
  const host = await draw([tree({ select: 'one' })], { select: ['value'] });
  rows(host)[0]!.focus();
  await key('ArrowRight');
  await key('ArrowRight');
  await key('Enter');
  seen['keys'] = { rows: state(host), at: (document.activeElement as HTMLElement).dataset['value'], said: said() };
});

// A branch whose rows are all named is ticked.
await part(async () => {
  const host = await draw([tree({ tick: true, ticked: ['one', 'two'], open: ['docs'] })]);
  seen['ticks'] = state(host);
});

// Alt and the arrow toward the start moves a row out of its branch.
await part(async () => {
  const host = await draw([tree({ move: true, open: ['docs'] }, { hint: 'Alt and the arrows move it.', moved: 'moved' })], { move: ['value', 'parent', 'place'] });
  rows(host)[1]!.focus();
  await key('ArrowLeft', { altKey: true });
  seen['moved'] = { rows: state(host), said: said(), aloud: host.querySelector('[role=status]')?.textContent };
});

// In a field, focus stays on the field.
await part(async () => {
  const host = await draw([tree({ drop: true }, { placeholder: 'Choose' })]);
  const field = host.querySelector<HTMLElement>('[role=combobox]')!;
  field.focus();
  await key('ArrowDown');
  await key('ArrowDown');
  await key('Enter');
  seen['field'] = { focus: document.activeElement === field, words: field.textContent, open: field.getAttribute('aria-expanded') };
});

// The tree recipe: a branch loads ticked when every row in it is named.
await part(async () => {
  const leaf = (value: string): object => ({ use: 'tree-leaf', props: { value }, text: { label: value } });
  const host = await draw([{ use: 'tree', props: { tick: true, ticked: ['one', 'two'] }, text: { label: 'Files' }, slots: { items: [{ use: 'tree-branch', props: { value: 'docs', startopen: true }, text: { label: 'Docs' }, slots: { items: [leaf('one'), leaf('two')] } }] } }]);
  seen['recipe'] = rows(host).map(one => one.getAttribute('aria-checked'));
});

seen['errors'] = errors;
console.log(JSON.stringify(seen));
process.exit(0);
