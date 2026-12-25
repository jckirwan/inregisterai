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

document.body.append(
  make('ir-text-field', 'needed', { label: 'Email', name: 'email', required: 'true' }),
  make('ir-text-field', 'optional', { label: 'Phone', name: 'phone' }),
  make('ir-checkbox', 'terms', { label: 'Accept the terms', name: 'terms', required: 'true' }),
  make('ir-field-label', 'named', { text: 'Country', for: 'country', required: 'true' }),
);

const select = (id: string, settings: Record<string, string>): HTMLElement => {
  const element = make('ir-select', id, { field: `${id}-field`, name: id, labelplace: 'inside', ...settings });
  for (const [value, label] of [['nz', 'New Zealand'], ['au', 'Australia']]) element.append(make('ir-option', `${id}-${value}`, { value: value ?? '', label: label ?? '' }));
  return element;
};
document.body.append(select('unpicked', { label: 'Country', placeholder: 'Choose one' }), select('picked', { label: 'Region', placeholder: 'Choose one', value: 'au' }), select('plain', { label: 'Island' }));
for (const [id, resting] of [['resting-stack', 'label-resting'], ['raised-stack', 'label-raised']] as const) {
  const stack = make('ir-stack', id, { look: resting, gap: '0' });
  stack.append(make('ir-text', `${id}-name`, { text: 'Fruit' }), make('ir-button', `${id}-button`, { label: 'Pick a fruit', emphasis: 'secondary', fieldheight: 'true' }));
  document.body.append(stack);
}

setTimeout(() => (document.body.dataset.ready = 'true'), 0);
