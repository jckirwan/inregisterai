/** The page `field-gaps.test.ts` loads in Chromium: the field looks of issue 375, each on its own element. */
import { defineBlocks } from '../../src/index.ts';

defineBlocks();

const make = (tag: string, id: string, settings: Record<string, string>): HTMLElement => {
  const element = document.createElement(tag);
  element.id = id;
  for (const [name, value] of Object.entries(settings)) element.setAttribute(name, value);
  return element;
};

document.body.append(make('ir-switch', 'quiet-switch', { label: 'Notify Ada', labelunseen: 'true', name: 'notify' }));

setTimeout(() => (document.body.dataset.ready = 'true'), 0);
