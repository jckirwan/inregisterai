/** The page `inside-label.test.ts` loads in Chromium: fields with the label inside, given their value in each way a page does. */
import { defineBlocks } from '../../src/index.ts';

defineBlocks();

const field = (id: string, before: (element: HTMLElement) => void, after: (element: HTMLElement) => void = () => {}): void => {
  const element = document.createElement('ir-text-field');
  element.id = id;
  element.setAttribute('label', 'Full name');
  element.setAttribute('name', id);
  element.setAttribute('labelplace', 'inside');
  before(element);
  document.body.append(element);
  queueMicrotask(() => after(element));
};
field('attribute', element => element.setAttribute('value', 'Ada'));
field('property', element => Reflect.set(element, 'value', 'Ada'));
field('late-attribute', () => {}, element => element.setAttribute('value', 'Ada'));
field('late-property', () => {}, element => Reflect.set(element, 'value', 'Ada'));
field('emptied', element => element.setAttribute('value', 'Ada'), element => Reflect.set(element, 'value', ''));
field('empty', () => {});
setTimeout(() => (document.body.dataset.ready = 'true'), 0);
