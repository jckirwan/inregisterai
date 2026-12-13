/**
 * Buttons, a disabled control and the segmented choice, drawn in a real DOM (happy-dom). Run in its own process by `buttons.test.ts`.
 * It prints one JSON line of what was seen.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'KeyboardEvent', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'MutationObserver'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
defineRegistered();

function make(tag: string, attributes: Readonly<Record<string, string>> = {}): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  document.body.append(element);
  return element;
}

const loud = make('button', { label: 'Save', emphasis: 'danger', density: 'compact' });
const quiet = make('button', { label: 'Skip', emphasis: 'quiet' });
const old = make('button', { label: 'Old', size: 'small' });
const typed = make('button', { label: 'Typed', emphasis: '#ff0000' });

const off = make('button', { label: 'Pay', disabled: 'true', reason: 'Add a card first.' });
let pressed = 0;
off.addEventListener('press', () => pressed++);
off.querySelector('button')?.click();
const control = off.querySelector('button');
const noteId = off.querySelector('[data-ir-reason]')?.id ?? '';
const offSeen = {
  ariaDisabled: control?.getAttribute('aria-disabled'),
  describedBy: control?.getAttribute('aria-describedby'),
  noteId,
  note: off.querySelector('[data-ir-reason]')?.textContent,
  focusable: control?.hasAttribute('disabled') === false,
  pressed,
};
off.removeAttribute('disabled');
const onSeen = {
  ariaDisabled: control?.getAttribute('aria-disabled') ?? null,
  note: off.querySelector('[data-ir-reason]') === null,
};

const field = make('text-field', { label: 'Who', name: 'who', field: 'who', disabled: 'true', reason: 'Locked for now.' });
const fieldInput = field.querySelector('input');

const group = document.createElement('ir-segmented');
group.setAttribute('label', 'Billing');
group.setAttribute('density', 'compact');
for (const value of ['month', 'year']) {
  const radio = document.createElement('ir-radio');
  radio.setAttribute('name', 'billing');
  radio.setAttribute('value', value);
  radio.setAttribute('label', value);
  group.append(radio);
}
group.append(document.createElement('p'));
document.body.append(group);

// A tap step on one use (0029): a class on the block that sets --tap-min for what it draws. Unset, nothing is added.
const tapClasses = (element: Element): string[] => [...element.classList].filter(name => name.startsWith('ir-tap-'));
const plain = make('button', { label: 'Plain' });
const roomy = make('button', { label: 'Big', tap: 'roomy' });
const tap: Record<string, unknown> = {
  plain: tapClasses(plain),
  roomy: tapClasses(roomy),
  innerReadsTap: roomy.querySelector('button')?.classList.contains('ir:min-h-ir-tap'),
  typed: tapClasses(make('button', { label: 'Typed', tap: '48px' })),
  field: tapClasses(make('text-field', { label: 'Who', name: 'who2', field: 'who2', tap: 'compact' })),
};
roomy.setAttribute('tap', 'compact');
tap['changed'] = tapClasses(roomy);
// A framework that sets className takes the class off; the block puts it back.
roomy.className = 'host-own';
await new Promise(resolve => setTimeout(resolve, 0));
tap['afterClassName'] = tapClasses(roomy);
tap['hostKept'] = roomy.classList.contains('host-own');
roomy.removeAttribute('tap');
tap['removed'] = tapClasses(roomy);

console.log(
  JSON.stringify({
    tap,
    loud: [...(loud.querySelector('button')?.classList ?? [])],
    quiet: [...(quiet.querySelector('button')?.classList ?? [])],
    old: [...(old.querySelector('button')?.classList ?? [])],
    typed: [...(typed.querySelector('button')?.classList ?? [])],
    offSeen,
    onSeen,
    field: { readonly: fieldInput?.readOnly, ariaDisabled: fieldInput?.getAttribute('aria-disabled'), described: fieldInput?.getAttribute('aria-describedby') },
    group: { role: group.querySelector('[role=radiogroup]')?.getAttribute('aria-label'), radios: group.querySelectorAll('input[type=radio]').length, strays: group.querySelectorAll('p').length },
  }),
);
