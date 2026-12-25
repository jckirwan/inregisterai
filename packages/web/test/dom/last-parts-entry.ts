/** The page `last-parts.test.ts` loads in Chromium: one case at a time, chosen by the address. */
import { defineBlocks } from '../../src/index.ts';
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import { definition as bundle } from '../../src/definition.ts';
import { useDefinition } from '../../src/defaults.ts';
import { drawPage } from '../../src/render/render-page.ts';

registerOwnBlocks();
defineBlocks();

/** Draws a page of these nodes, as a site does. */
function drawn(composition: readonly unknown[], others: Record<string, unknown> = {}): void {
  const page = { name: 'last-parts', level: 'page', kind: 'composition', route: '/last-parts', purpose: 'Test.', frame: 'plain', composition };
  const definition = { ...bundle, entries: { ...bundle.entries, ...others, [page.name]: page } };
  useDefinition(definition as never);
  const target = document.createElement('main');
  document.body.append(target);
  drawPage(target, { definition: definition as never, page: page.name, language: 'en' });
}
/** A composition of the test's own that keeps a value. */
const holding = (state: Record<string, { shape: string; start: unknown }>, node: unknown): unknown => ({
  name: 'turner',
  level: 'block',
  kind: 'composition',
  purpose: 'Test.',
  local: Object.fromEntries(Object.entries(state).map(([name, held]) => [name, { ...held, purpose: 'Held.' }])),
  composition: [node],
});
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
  account() {
    drawn([
      {
        use: 'row',
        slots: {
          items: [
            {
              use: 'card',
              props: { emphasis: 'bare', padding: 1 },
              slots: {
                body: [
                  {
                    use: 'row',
                    props: { gap: 1, align: 'center' },
                    slots: {
                      items: [
                        { use: 'avatar', text: { name: 'Ada Lovelace', initials: 'AL' } },
                        {
                          use: 'menu',
                          reach: { trigger: { cover: true, emphasis: 'text', icon: 'down', iconalone: true, arrow: 'none' } },
                          text: { label: 'Account' },
                          slots: { items: [{ use: 'button', text: { label: 'Settings' }, on: { press: { set: { 'local.at': 'settings' } } } }, { use: 'button', text: { label: 'Sign out' } }] },
                        },
                      ],
                    },
                  },
                ],
              },
            },
          ],
        },
      },
    ]);
  },
  file() {
    document.body.append(
      make('ir-file-field', { name: 'a', drawn: 'button', button: 'Upload', icon: 'check' }),
      make('ir-file-field', { name: 'b', drawn: 'button', button: 'Attach a file', icon: 'check', iconalone: 'true' }),
    );
  },
  underline() {
    // Filled, with only a line under it, by the brand's settings.
    document.documentElement.style.setProperty('--field-border-width', '0 0 1px 0');
    document.documentElement.style.setProperty('--field-surface', '#eeeeee');
    document.body.append(make('ir-text-field', { name: 'n', label: 'Name', labelplace: 'inside' }), make('ir-text-field', { name: 'm', label: 'Other' }), make('ir-progress', { label: 'Done', value: '1', max: '2' }));
    document.documentElement.style.setProperty('--meter-height', '3px');
  },
  room() {
    drawn(['stack', 'row', 'card', 'region', 'bar'].map(use => ({ use, props: { paddinginline: '3 sm:5', ...(use === 'region' ? { kind: 'region' } : {}) }, ...(use === 'region' ? { text: { label: 'Room' } } : {}), slots: {} })));
  },
  blank() {
    const choices = (): HTMLElement[] => ['Apple', 'Cherry'].map(word => make('ir-option', { 'data-ir-slot': 'options', value: word, label: word }));
    for (const [id, more] of [['plain', {}], ['inside', { labelplace: 'inside', label: 'Fruit' }]] as const) {
      document.body.append(make('ir-field-label', { for: id, text: 'Fruit' }), make('ir-select', { field: id, name: id, value: '', ...more }, ...choices()));
    }
  },
  pages() {
    const words = { label: 'Pages', previous: 'Previous', next: 'Next', gap: '...' };
    // The page holds the number: a press raises change with the page asked for, and the page sets current.
    drawn(
      [{ use: 'turner' }, { use: 'pagination-pages', props: { count: 9, current: 2, to: '/p?page=' }, text: { ...words, label: 'Links' } }],
      { turner: holding({ at: { shape: 'number', start: 2 } }, { use: 'pagination-buttons', props: { count: 9, current: { $bind: 'local.at' } }, text: words, on: { change: { set: { 'local.at': { $bind: 'event.page' } } } } }) },
    );
  },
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
  raised() {
    const field = (labelplace: string, label: string) => ({ use: 'listbox-select', props: { labelplace }, text: { label, placeholder: 'Pick a fruit' }, slots: { options: ['apple', 'cherry'].map(option) } });
    drawn([field('raised', 'Raised'), field('inside', 'Inside')]);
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
