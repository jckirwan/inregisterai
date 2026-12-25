/** The page `last-parts.test.ts` loads in Chromium: one case at a time, chosen by the address. */
import { defineBlocks } from '../../src/index.ts';
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import { definition as bundle } from '../../src/definition.ts';
import { useDefinition } from '../../src/defaults.ts';
import { drawPage } from '../../src/render/render-page.ts';

registerOwnBlocks();
defineBlocks();

/** Draws a page of these nodes, as a site does. */
function drawn(composition: readonly unknown[]): void {
  const page = { name: 'last-parts', level: 'page', kind: 'composition', route: '/last-parts', purpose: 'Test.', frame: 'plain', composition };
  const definition = { ...bundle, entries: { ...bundle.entries, [page.name]: page } };
  useDefinition(definition as never);
  const target = document.createElement('main');
  document.body.append(target);
  drawPage(target, { definition: definition as never, page: page.name, language: 'en' });
}
const option = (value: string) => ({ use: 'option', props: { value }, text: { label: value } });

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
  icons() {
    document.body.append(
      make('ir-checkbox', { name: 'a', label: 'Email me', icon: 'check' }),
      make('ir-radio', { name: 'b', value: '1', label: 'By phone', icon: 'check' }),
      make('ir-switch', { name: 'c', label: 'Alerts', icon: 'check', controlplace: 'end' }),
    );
  },
  listbox() {
    drawn([
      { use: 'listbox-select', props: { field: 'fruit' }, text: { label: 'Fruit', placeholder: 'Pick a fruit' }, slots: { options: ['apple', 'cherry'].map(option) } },
      { use: 'field-hint', props: { for: 'fruit' }, text: { text: 'One a day.' } },
      { use: 'field-error', props: { for: 'fruit' }, text: { text: 'Pick one.' } },
    ]);
  },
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
