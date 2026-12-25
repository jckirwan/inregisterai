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

/** A field with things in its box, each given its slot as the page drawer gives it. */
const held = (id: string, settings: Record<string, string>, parts: [string, HTMLElement][]): HTMLElement => {
  const element = make('ir-text-field', id, { label: id, name: id, ...settings });
  for (const [slot, part] of parts) {
    part.dataset['irSlot'] = slot;
    element.append(part);
  }
  return element;
};
const show = make('ir-button', 'show', { label: 'Show password', icon: 'add', iconframe: 'square', emphasis: 'text' });
show.addEventListener('press', () => {
  document.body.dataset['shown'] = 'true';
  document.getElementById('secret')?.setAttribute('kind', 'text');
});
document.body.append(
  held('search', {}, [['start', make('ir-icon', 'glass', { name: 'add' })]]),
  held('price', { labelplace: 'inside' }, [['start', make('ir-text', 'dollar', { text: '$' })]]),
  held('secret', { kind: 'password' }, [['end', show]]),
  held('off', { disabled: 'true', reason: 'Sign in first' }, [['end', make('ir-button', 'help', { label: 'Help', icon: 'add', iconframe: 'square' })]]),
);
// What the page shows later goes in the same box.
const late = held('late', {}, []);
document.body.append(late);
queueMicrotask(() => {
  const unit = make('ir-text', 'unit', { text: 'kg' });
  unit.dataset['irSlot'] = 'end';
  late.append(unit);
});

setTimeout(() => {
  // The markup of a drawn field, as a server sends it, parsed again.
  const holder = document.createElement('div');
  holder.innerHTML = document.getElementById('price')!.outerHTML.replace('id="price"', 'id="served"');
  document.body.append(holder);
  setTimeout(() => (document.body.dataset.ready = 'true'), 0);
}, 0);
