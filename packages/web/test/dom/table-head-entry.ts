/** The page `table-head.test.ts` loads in Chromium: a table whose head holds a button. */
import { defineBlocks } from '../../src/index.ts';

defineBlocks();

const table = document.createElement('ir-table');
table.setAttribute('caption', 'Tasks');
const make = (tag: string, name: string, value: string): HTMLElement => {
  const element = document.createElement(tag);
  element.setAttribute(name, value);
  return element;
};
const button = make('ir-button', 'label', 'Title');
button.setAttribute('tap', 'compact');
button.dataset.irSlot = 'headers';
const cell = make('ir-text', 'text', 'One');
cell.dataset.irSlot = 'cells';
table.append(button, cell);
document.body.append(table);
setTimeout(() => (document.body.dataset.ready = 'true'), 0);
