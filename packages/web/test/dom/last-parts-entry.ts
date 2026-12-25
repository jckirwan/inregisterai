/** The page `last-parts.test.ts` loads in Chromium: one case at a time, chosen by the address. */
import { defineBlocks } from '../../src/index.ts';

defineBlocks();

export const make = (tag: string, settings: Record<string, string>, ...children: Node[]): HTMLElement => {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(settings)) element.setAttribute(name, value);
  element.append(...children);
  return element;
};
const words = (slot: string, text: string): HTMLElement => {
  const span = make('span', { 'data-ir-slot': slot });
  span.textContent = text;
  return span;
};

const row = (number: number): HTMLElement => {
  const line = make('p', { 'data-ir-slot': 'body', style: 'margin: 0; block-size: 40px' });
  line.textContent = `Row ${number}`;
  return line;
};

const cases: Record<string, () => void> = {
  follow() {
    const box = make('ir-scroll-box', { label: 'Messages', follow: 'true' }, ...Array.from({ length: 20 }, (_, index) => row(index)));
    document.body.append(box);
    Reflect.set(window, 'add', () => box.append(row(box.children.length)));
  },
  table() {
    const columns = ['Name', 'Email address', 'Telephone number', 'Street address', 'Town', 'Country', 'Act'];
    const cells: HTMLElement[] = [];
    for (let row = 0; row < 3; row += 1) {
      for (const [index, column] of columns.entries()) {
        if (index === columns.length - 1 || index === 1) {
          const button = make('button', { 'data-ir-slot': 'cells', type: 'button', id: `b${row}-${index}` });
          button.textContent = 'Press';
          cells.push(button);
        } else cells.push(words('cells', index === 0 ? `Ada ${row}` : `${column} of row ${row}`));
      }
    }
    const table = make('ir-table', { caption: 'People', stickycolumns: '1', stickyheads: 'true', nowrap: 'true', rowtones: '["none","chosen","none"]' }, ...columns.map(column => words('headers', column)), ...cells);
    document.body.append(make('div', { style: 'inline-size: 360px' }, table));
  },
};
cases[new URLSearchParams(location.search).get('case') ?? '']?.();
setTimeout(() => (document.body.dataset.ready = 'true'), 100);
