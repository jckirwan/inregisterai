/**
 * A table of long lists (#354): heads that stay, tinted rows, hover and cell room by side. Drawn by the live runtime in a
 * fake DOM (happy-dom), which lays nothing out: where the heads stay and what focus does is held in a real browser by
 * `bun run keys`. Run in its own process by `long-table.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
(await import('../../src/blocks/define.ts')).defineBlocks();

const table = async (attributes: Readonly<Record<string, string>>, rowtones?: unknown) => {
  const block = document.createElement('ir-table') as HTMLElement & { rowtones?: unknown };
  block.setAttribute('caption', 'Records');
  for (const [name, value] of Object.entries(attributes)) block.setAttribute(name, value);
  for (const [slot, words] of [['headers', 'Name'], ['headers', 'State'], ['cells', 'a'], ['cells', 'open'], ['cells', 'b'], ['cells', 'late'], ['cells', 'c'], ['cells', 'gone']] as const) {
    const text = document.createElement('ir-text');
    text.setAttribute('text', words);
    text.dataset['irSlot'] = slot;
    block.append(text);
  }
  if (rowtones !== undefined) block.rowtones = rowtones;
  document.body.append(block);
  await Promise.resolve();
  const classes = (selector: string): string[] => [...block.querySelectorAll(selector)].map(node => node.className);
  return { box: block.querySelector('[role=region]')?.className ?? '', table: block.querySelector('table')?.className ?? '', heads: classes('th'), rows: classes('tbody tr'), cells: classes('td') };
};

console.log(
  JSON.stringify({
    plain: await table({}),
    sticky: await table({ stickyheads: 'true' }),
    tinted: await table({}, ['warning', { tone: 'chosen' }, '']),
    unknown: await table({}, ['purple']),
    hover: await table({ rowhover: 'true' }, ['muted']),
    sides: await table({ paddinginline: '1' }),
    both: await table({ padding: '4', paddingblock: '1' }),
    fine: await table({ paddinginline: '1', paddingblock: '1-5' }),
    padded: await table({ padding: '4' }),
    errors,
  }),
);
