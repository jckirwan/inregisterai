/** Drawn in happy-dom, in its own process, by `marks-and-clocks.test.ts`. Prints one JSON line. */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver', 'CSS'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
await import('../../src/blocks/plot-looks-now.ts');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
defineRegistered();

function make(tag: string, attributes: Readonly<Record<string, string>>, properties: Readonly<Record<string, unknown>> = {}, children: readonly HTMLElement[] = []): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  Object.assign(element, properties);
  element.append(...children);
  document.body.append(element);
  return element;
}

const bar = make('progress', { label: 'Upload', value: '3', max: '8', width: 'thumb', valuewords: '{value} of {max} files' });
const dial = make('dial', { label: 'Minute', look: 'clock', max: '59', every: '5', value: '7' });
const ends = ['Open', 'Share'].map(words => {
  const button = document.createElement('button');
  button.textContent = words;
  button.setAttribute('data-ir-slot', 'ends');
  return button;
});
const tree = make('data-tree', { label: 'Files' }, { items: [{ label: 'One', value: '1' }, { label: 'Two', value: '2' }], endrows: ['1', '2'] }, ends);
const cells = make('plot', { label: 'Visits', look: 'cells', x: 'day', columntop: 'month' }, { rows: [{ day: 'a', n: 1, month: 'March' }, { day: 'b', n: 2 }], series: [{ value: 'n' }] });
const schedule = make('schedule', { label: 'Plan', view: 'month', start: '2026-03-01', cut: 'true' }, { events: [{ id: 'e', title: 'A long title', start: '2026-03-02', end: '2026-03-02', allday: true }] });
await new Promise(done => setTimeout(done, 20));

console.log(
  JSON.stringify({
    bar: { classes: bar.className, said: bar.querySelector('progress')?.getAttribute('aria-valuetext') },
    dial: dial.querySelector('[data-ir-thumb]')?.textContent,
    tree: [...tree.querySelectorAll('[role="treeitem"]')].map(row => ({
      // With words at its end a row is named by all it shows, so it points at no part of itself (WCAG 2.5.3).
      names: row.getAttribute('aria-labelledby'),
      starts: row.textContent?.trim().slice(0, 3),
      block: row.querySelector('[data-ir-end] button')?.textContent,
      tab: row.querySelector('[data-ir-end] button')?.getAttribute('tabindex') ?? null,
    })),
    cells: [...cells.querySelectorAll('svg text')].map(text => text.textContent),
    schedule: schedule.querySelectorAll('.ir\\:ir-cut-line').length,
  }),
);
process.exit(0);
