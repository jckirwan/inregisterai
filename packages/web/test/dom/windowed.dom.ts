/**
 * Long rows (0213), drawn in a real DOM (happy-dom).
 * Run in its own process by `windowed.test.ts`. It prints one JSON line with what it saw, so the test can check it.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['document', 'HTMLElement', 'HTMLButtonElement', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLAnchorElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'KeyboardEvent', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
defineRegistered();

const wait = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 40));
const press = (on: Element, key: string): void => void on.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }) as unknown as Event);

const tree = document.createElement('ir-data-tree') as HTMLElement & { items: unknown };
tree.setAttribute('label', 'Rows');
tree.setAttribute('longrows', 'true');
tree.items = [...Array.from({ length: 4999 }, (_, index) => ({ label: `Row ${index + 1}` })), { label: 'Zebra' }];
document.body.append(tree);
await wait();
const rows = (): HTMLElement[] => [...tree.querySelectorAll<HTMLElement>('[role="treeitem"]')];
const words = (): string => (document.activeElement?.textContent ?? '').trim();
const out: Record<string, unknown> = { mounted: rows().length, last: [rows().at(-1)?.getAttribute('aria-posinset'), rows().at(-1)?.getAttribute('aria-setsize')] };

rows()[0]!.focus();
press(rows()[0]!, 'End');
await wait();
press(document.activeElement as Element, 'ArrowUp');
await wait();
out['end'] = words();
press(document.activeElement as Element, 'z');
await wait();
out['typed'] = words();

// A table on a page: the drawer mounts some rows and the table says where each one stands.
const { definition } = (await import('../../src/definition.ts')) as { definition: { entries: Record<string, unknown> } };
const { drawPage } = await import('../../src/render/render-page.ts');
const { expandNode } = await import(join(ROOT, 'packages', 'definition', 'src', 'shorthand.ts'));
const long = {
  name: 'long-page', level: 'page', kind: 'composition', purpose: 'A long table.', file: 'compositions/long-page.json', route: '/long', frame: 'plain',
  data: { records: { call: 'records.list' } },
  composition: [expandNode({ table: { caption: 'Books', headers: [{ text: { text: 'Books' } }], cells: [{ text: { each: '@data.records as book', key: '@book.key', window: true, text: '@book.title' } }] } }, definition.entries, [], 'long-page')],
};
const target = document.createElement('div');
document.body.append(target);
drawPage(target, { definition: { ...definition, entries: { ...definition.entries, 'long-page': long } } as never, page: 'long-page', language: 'en', data: { records: Array.from({ length: 1000 }, (_, index) => ({ key: `b${index}`, title: `Book ${index + 1}` })) } } as never);
await wait();
const bodyRows = [...target.querySelectorAll('tbody > tr:not([data-ir-gap])')];
out['table'] = [bodyRows.length, target.querySelector('table')?.getAttribute('aria-rowcount'), bodyRows.at(-1)?.getAttribute('aria-rowindex'), target.querySelectorAll('tr[data-ir-gap]').length];

console.log(JSON.stringify(out));
process.exit(0);
