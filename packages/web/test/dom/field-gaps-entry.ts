/** The page `field-gaps.test.ts` loads in Chromium: fields with things at their ends, shaped fields and a set with one error. */
import { defineBlocks } from '../../src/index.ts';
import { arrange } from '../../src/render/arrange.ts';

defineBlocks();

const block = (tag: string, attributes: Readonly<Record<string, string>> = {}, children: readonly Element[] = [], slot?: string): HTMLElement => {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (slot !== undefined) element.dataset.irSlot = slot;
  element.append(...children);
  return element;
};

/** Takes every part off the page and puts these in one `main`, so a test starts clean. Gives the `main`. */
const show = (...parts: HTMLElement[]): HTMLElement => {
  const main = document.createElement('main');
  main.append(...parts);
  document.body.replaceChildren(main);
  return main;
};

Object.assign(window, { block, show, arrange });
document.body.setAttribute('data-ready', '');
