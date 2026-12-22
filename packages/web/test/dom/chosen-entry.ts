/** The page `chosen.test.ts` loads in Chromium: chosen controls, a picked card and a list of terms, drawn by the blocks. */
import { defineBlocks } from '../../src/index.ts';
import { paintSurface } from '../../src/blocks/panel.ts';

defineBlocks();

const block = (tag: string, attributes: Readonly<Record<string, string>> = {}, children: readonly Element[] = [], slot?: string): HTMLElement => {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (slot !== undefined) element.dataset.irSlot = slot;
  element.append(...children);
  return element;
};
const named = (id: string, element: HTMLElement): HTMLElement => {
  element.id = id;
  return element;
};
const words = (text: string, slot?: string): HTMLElement => block('text', { text }, [], slot);
const terms = (id: string, more: Readonly<Record<string, string>>): HTMLElement => named(id, block('term-list', more, [words('Name', 'names'), words('Value', 'values')]));

// A box whose colours are swapped in its own style, as an inverse dialog's and a band's are.
const inverse = named('inverse', document.createElement('div'));
paintSurface(document.createElement('div'), inverse, 'inverse', '');
inverse.append(block('toggle-button', { label: 'In', pressed: 'true' }));

document.body.append(
  named('pressed', block('toggle-button', { label: 'On', pressed: 'true' })),
  named('rest', block('toggle-button', { label: 'Off' })),
  named('segments', block('row', { look: 'segments' }, [block('radio', { label: 'One', name: 'n', value: '1', checked: 'true' }), block('radio', { label: 'Two', name: 'n', value: '2' })])),
  named('card', block('card', { picked: 'true' }, [words('Plan'), block('text', { text: 'Quiet', tone: 'muted' }), block('button', { label: 'Choose', emphasis: 'secondary' }), block('checkbox', { label: 'Tick' })])),
  named('plain', block('card', {}, [words('Plan')])),
  block('card', {}, [inverse]),
  terms('beside', {}),
  terms('above', { nameplace: 'above' }),
);
document.body.dataset.ready = 'true';
