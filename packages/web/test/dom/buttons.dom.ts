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
// #126: a type size and face, a text button at each density, an icon that reacts to its card.
const details = make('button', { label: 'View details', emphasis: 'text', size: 'small', face: 'code' });
const oldRegular = make('button', { label: 'Old', size: 'regular' });
const textCompact = make('button', { label: 'More', emphasis: 'text', density: 'compact' });
const textRegular = make('button', { label: 'More', emphasis: 'text' });
const nudged = make('button', { label: 'Next', icon: 'next', iconplace: 'end', cardhover: 'nudge' });
const unnudged = make('button', { label: 'Next', cardhover: 'nudge' });
const pill = make('outside-link', { label: 'Source', href: 'https://example.com', look: 'button', emphasis: 'secondary', icon: 'next' });
const plainLink = make('outside-link', { label: 'Source', href: 'https://example.com', emphasis: 'secondary' });
const iconOnly = make('outside-link', { label: 'Source code', href: 'https://example.com', icon: 'next', show: 'icon-only' });
const iconOnlyNoIcon = make('outside-link', { label: 'Source code', href: 'https://example.com', show: 'icon-only' });
const covering = make('outside-link', { label: 'Read', href: 'https://example.com', cover: 'true', cardhover: 'nudge' });
const loudAction = make('outside-link', { label: 'Read', href: 'https://example.com', look: 'button', cardhover: 'action' });
const classes = (element: HTMLElement, tag: string): string[] => [...(element.querySelector(tag)?.classList ?? [])];
const iconClasses = (element: HTMLElement): string[] => [...(element.querySelector('[data-ir-icon]')?.classList ?? [])];
// #340: a dashed edge, an edge in the tone, a text button that keeps the padding, and the two new filled tones.
const looks340 = {
  dashed: classes(make('button', { label: 'Add', emphasis: 'secondary', dashed: 'true' }), 'button'),
  dashedFilled: classes(make('button', { label: 'Add', emphasis: 'primary', dashed: 'true' }), 'button'),
  toned: classes(make('button', { label: 'Remove', emphasis: 'secondary', tone: 'danger', outline: 'tone' }), 'button'),
  padded: classes(make('button', { label: 'More', emphasis: 'text', padded: 'true' }), 'button'),
  paddedCompact: classes(make('button', { label: 'More', emphasis: 'text', padded: 'true', density: 'compact' }), 'button'),
  success: classes(make('button', { label: 'Publish', emphasis: 'success', icon: 'next', icontone: 'danger' }), 'button'),
  successIcon: iconClasses(document.body.lastElementChild as HTMLElement),
  successLink: iconClasses(make('outside-link', { label: 'Go', href: 'https://example.com', look: 'button', emphasis: 'warning', icon: 'next', icontone: 'danger' })),
};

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

// The segments look of a row (segmented's, 0055): radios as joined segments, each drawn at the row's density step.
const group = document.createElement('ir-row');
group.setAttribute('look', 'segments');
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
  // The button reads the brand's button height, which a tap step's class sets to its own size (issue 228).
  innerReadsTap: roomy.querySelector('button')?.classList.contains('ir:min-h-ir-button'),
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
    looks340,
    tap,
    loud: [...(loud.querySelector('button')?.classList ?? [])],
    quiet: [...(quiet.querySelector('button')?.classList ?? [])],
    old: [...(old.querySelector('button')?.classList ?? [])],
    typed: [...(typed.querySelector('button')?.classList ?? [])],
    details: classes(details, 'button'),
    oldRegular: classes(oldRegular, 'button'),
    textCompact: classes(textCompact, 'button'),
    textRegular: classes(textRegular, 'button'),
    nudgedIcon: iconClasses(nudged),
    nudgedButton: classes(nudged, 'button'),
    unnudged: unnudged.querySelector('button')?.textContent,
    pill: { classes: classes(pill, 'a'), icon: pill.querySelector('[data-ir-icon]') !== null, display: [...pill.classList] },
    plainLink: classes(plainLink, 'a'),
    iconOnly: { classes: classes(iconOnly, 'a'), words: iconOnly.querySelector('a span:not([data-ir-icon])')?.className, name: iconOnly.querySelector('a')?.textContent, icon: iconOnly.querySelector('[data-ir-icon]')?.getAttribute('aria-hidden') },
    iconOnlyNoIcon: { text: iconOnlyNoIcon.querySelector('a')?.textContent, hidden: iconOnlyNoIcon.querySelector('.sr-only') !== null },
    covering: classes(covering, 'a'),
    loudAction: classes(loudAction, 'a'),
    offSeen,
    onSeen,
    field: { readonly: fieldInput?.readOnly, ariaDisabled: fieldInput?.getAttribute('aria-disabled'), described: fieldInput?.getAttribute('aria-describedby') },
    group: {
      segments: group.classList.contains('ir:ir-segments'),
      radios: group.querySelectorAll('input[type=radio]').length,
      dense: group.querySelectorAll('input[type=radio].ir-density-compact').length,
      straysHidden: group.classList.contains('ir:[&>:not(ir-radio,ir-toggle-button,ir-button,[data-ir-reason])]:hidden!'),
    },
  }),
);
