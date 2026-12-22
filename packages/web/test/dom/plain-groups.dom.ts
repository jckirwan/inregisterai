/**
 * Plain field groups, unseen field labels, and a sorted table the page scrolls (#357). Drawn by the live runtime in a fake
 * DOM (happy-dom), which lays nothing out: sizes, where heads stay and where focus lands are held in a real browser by
 * `bun run keys`. Run in its own process by `plain-groups.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DocumentFragment', 'matchMedia', 'HTMLInputElement', 'HTMLButtonElement'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
(await import('../../src/blocks/define.ts')).defineBlocks();

const draw = async (tag: string, attributes: Readonly<Record<string, string>>) => {
  const block = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) block.setAttribute(name, value);
  document.body.append(block);
  await Promise.resolve();
  return block;
};

const group = async (attributes: Readonly<Record<string, string>>) => {
  const block = await draw('ir-field-group', { legend: 'Price', ...attributes });
  return { set: block.querySelector('fieldset')?.className ?? '', legend: block.querySelector('legend')?.className ?? '' };
};

const field = async (attributes: Readonly<Record<string, string>>) => {
  const block = await draw('ir-text-field', { label: 'Price min', ...attributes });
  return { host: block.className, label: block.querySelector('label')?.className ?? '', words: block.querySelector('label')?.textContent ?? '' };
};

const number = async (attributes: Readonly<Record<string, string>>) => {
  const input = (await draw('ir-number-field', { field: 'min', name: 'min', ...attributes })).querySelector('input');
  return { placeholder: input?.getAttribute('placeholder') ?? null, classes: input?.className ?? '' };
};

const table = async (attributes: Readonly<Record<string, string>>, then: Readonly<Record<string, string | null>> = {}) => {
  const block = document.createElement('ir-table');
  block.setAttribute('caption', 'Records');
  for (const [name, value] of Object.entries(attributes)) block.setAttribute(name, value);
  for (const [slot, words] of [['headers', 'Ref'], ['headers', 'Work'], ['headers', 'Name'], ['cells', '1'], ['cells', 'roof'], ['cells', 'Ash'], ['cells', '2'], ['cells', 'wall'], ['cells', 'Elm']] as const) {
    const text = document.createElement('ir-text');
    text.setAttribute('text', words);
    text.dataset['irSlot'] = slot;
    block.append(text);
  }
  document.body.append(block);
  await Promise.resolve();
  for (const [name, value] of Object.entries(then)) value === null ? block.removeAttribute(name) : block.setAttribute(name, value);
  await Promise.resolve();
  return {
    role: block.querySelector('table')?.getAttribute('role') ?? null,
    sorts: [...block.querySelectorAll('thead th')].map(cell => cell.getAttribute('aria-sort')),
    row: [...(block.querySelector('tbody tr')?.children ?? [])].map(cell => `${cell.localName}${cell.getAttribute('scope') === null ? '' : `:${cell.getAttribute('scope')}`}`),
  };
};

console.log(
  JSON.stringify({
    framed: await group({}),
    plain: await group({ look: 'plain' }),
    seen: await field({}),
    unseen: await field({ labelunseen: 'true' }),
    unseenList: await field({ labelunseen: 'true', expands: 'true' }),
    number: await number({}),
    hinted: await number({ placeholder: 'Min', paddingblock: '1' }),
    unsorted: await table({}),
    sorted: await table({ sortcolumn: '2', direction: 'ascending' }),
    resorted: await table({ sortcolumn: '2', direction: 'ascending' }, { sortcolumn: '3', direction: 'descending' }),
    cleared: await table({ sortcolumn: '2', direction: 'ascending' }, { direction: 'none' }),
    third: await table({ rowheadercolumn: '3' }),
    first: await table({ rowheader: 'true' }),
    errors,
  }),
);
