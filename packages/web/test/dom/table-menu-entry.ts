/**
 * The page `table-menu.test.ts` loads in Chromium: a table whose rows are drawn by a composition that ends in a menu, and a
 * dialog opened from an item of that menu.
 */
import { drawPage } from '../../src/render/render-page.ts';
import { useDefinition } from '../../src/defaults.ts';
import { definition as bundle } from '../../src/definition.ts';
import { defineBlocks } from '../../src/index.ts';

defineBlocks();

const item = (label: string, raise: string) => ({ use: 'button', text: { label }, on: { press: { raise } } });
const row = {
  name: 't-row',
  level: 'block',
  kind: 'composition',
  purpose: 'The cells of one row.',
  props: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] },
  events: { edit: { type: 'object', properties: {}, required: [] } },
  composition: [
    { use: 'text', props: {}, text: { text: { $bind: 'props.name' } } },
    { use: 'menu', text: { label: { $bind: 'props.name' } }, slots: { items: [item('Edit', 'edit')] } },
  ],
};
const page = {
  name: 't-page',
  level: 'page',
  kind: 'composition',
  route: '/t',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    {
      use: 'table',
      text: { caption: 'Tasks' },
      slots: {
        headers: [{ use: 'text', text: { text: 'Name' } }, { use: 'text', text: { text: 'Actions' } }],
        cells: [
          { use: 't-row', props: { name: 'One' }, on: { edit: { open: 'win' } } },
          { use: 't-row', props: { name: 'Two' }, on: { edit: { open: 'win' } } },
        ],
      },
    },
    { use: 'dialog', handle: 'win', text: { title: 'Edit', closelabel: 'Close' }, slots: { body: [{ use: 'text', text: { text: 'Words' } }] } },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, [row.name]: row, [page.name]: page } };
useDefinition(definition as never);
const target = document.createElement('div');
document.body.append(target);
drawPage(target, { definition: definition as never, page: page.name });
document.body.dataset.ready = 'true';
