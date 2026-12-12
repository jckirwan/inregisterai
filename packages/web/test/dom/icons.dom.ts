/**
 * Icons drawn from the brand's sets, in a real DOM (happy-dom). Run in its own process by `icons.test.ts`.
 * It installs a small definition with two icon sets, draws, then puts the sample back, and prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
const { definition } = await import('../../src/definition.ts');
const { useDefinition } = await import('../../src/defaults.ts');
const { drawIcon } = await import('../../src/blocks/icons.ts');
defineRegistered();

const cross = [['path', { d: 'M18 6 6 18' }], ['path', { d: 'm6 6 12 12' }]] as const;
const plus = [['path', { d: 'M5 12h14' }], ['path', { d: 'M12 5v14' }]] as const;
const star = [['polygon', { points: '12 2 15 9 22 9' }]] as const;
const sample = definition;
const withIcons = (icons: unknown): typeof sample => ({ ...sample, icons } as unknown as typeof sample);
const fixture = withIcons({
  base: 'lucide',
  brands: {},
  aliases: { add: 'plus', close: 'x', next: 'chevron-right' },
  sets: {
    lucide: { style: 'line', viewBox: '0 0 24 24', flip: ['chevron-right', 'chevron-left'], icons: { x: cross, plus, star, 'chevron-right': plus, 'chevron-left': plus } },
    material: { style: 'fill', viewBox: '0 -960 960 960', flip: ['chevron-right', 'chevron-left', 'material:chevron_right'], icons: { x: cross, plus, star, 'chevron-right': plus, 'chevron-left': plus, 'material:close': cross, 'material:chevron_right': plus, 'material:star': star } },
  },
});

/** What one drawn icon looks like, in plain data. */
function describe(span: HTMLElement) {
  return {
    tag: span.localName,
    icon: span.getAttribute('data-ir-icon'),
    hidden: span.getAttribute('aria-hidden'),
    classes: span.getAttribute('class'),
    svgs: [...span.querySelectorAll('svg')].map(svg => ({
      classes: svg.getAttribute('class') ?? '',
      viewBox: svg.getAttribute('viewBox'),
      focusable: svg.getAttribute('focusable'),
      caps: svg.querySelector('path')?.getAttribute('stroke-linecap') ?? svg.getAttribute('stroke-linecap'),
      d: [...svg.querySelectorAll('path')].map(path => path.getAttribute('d')),
    })),
    children: span.children.length,
  };
}

useDefinition(fixture);
const seen: Record<string, unknown> = {};
seen.close = describe(drawIcon('close'));
seen.add = describe(drawIcon('add'));
seen.x = describe(drawIcon('x'));
seen.next = describe(drawIcon('next'));
seen.star = describe(drawIcon('star'));
seen.pin = describe(drawIcon('material:close'));
seen.pinFlip = describe(drawIcon('material:chevron_right'));
seen.pinStill = describe(drawIcon('material:star'));
seen.nope = describe(drawIcon('nope'));
// Names that are built-in properties of every JavaScript object must not be read as icons.
seen.builtIns = ['constructor', '__proto__', 'toString', 'material:constructor', 'constructor:x', 'hasOwnProperty'].map(name => describe(drawIcon(name)));
const labelled = document.createElement('ir-icon');
labelled.setAttribute('name', 'star');
labelled.setAttribute('label', 'Favourite');
document.body.append(labelled);
const unnamed = document.createElement('ir-icon');
document.body.append(unnamed);
const button = document.createElement('ir-icon-button');
button.setAttribute('icon', 'material:close');
button.setAttribute('label', 'Close');
document.body.append(button);
await new Promise(resolve => setTimeout(resolve, 20));
seen.labelled = { role: labelled.querySelector('[role]')?.getAttribute('role'), icon: labelled.querySelector('[data-ir-icon]')?.getAttribute('data-ir-icon'), svgs: labelled.querySelectorAll('svg').length };
seen.unnamed = unnamed.querySelector('[data-ir-icon]')?.getAttribute('data-ir-icon');
seen.button = { icon: button.querySelector('[data-ir-icon]')?.getAttribute('data-ir-icon'), svgs: button.querySelectorAll('svg').length };

// A label that carries an icon: the order of words and icon, and what a screen reader is given.
const order = (inner: Element | null): string[] => [...(inner?.children ?? [])].map(child => (child.hasAttribute('data-ir-icon') ? `icon:${child.getAttribute('aria-hidden')}` : `words:${child.textContent}`));
const trailing = document.createElement('ir-link');
trailing.setAttribute('to', '/x');
trailing.setAttribute('label', 'Read more');
trailing.setAttribute('icon', 'star');
trailing.setAttribute('iconplace', 'end');
const leading = document.createElement('ir-button');
leading.setAttribute('label', 'Save');
leading.setAttribute('icon', 'star');
const bare = document.createElement('ir-link');
bare.setAttribute('to', '/x');
bare.setAttribute('label', 'Plain');
document.body.append(trailing, leading, bare);
await new Promise(resolve => setTimeout(resolve, 20));
seen.labelIcons = {
  link: order(trailing.querySelector('a')),
  button: order(leading.querySelector('button')),
  bare: { children: bare.querySelector('a')?.children.length, text: bare.querySelector('a')?.textContent },
};

// A site whose definition is behind has no icons at all: an empty box, no throw.
useDefinition(withIcons(undefined));
seen.behind = describe(drawIcon('close'));
useDefinition(sample);

// Pagination removes its edge icon whole, so no empty box is left behind.
const slotted = (to: string, label: string): HTMLElement => {
  const link = document.createElement('ir-link');
  link.setAttribute('to', to);
  link.setAttribute('label', label);
  link.setAttribute('slot', 'links');
  return link;
};
const pages = document.createElement('ir-pagination');
pages.setAttribute('label', 'Pages');
pages.setAttribute('current', '2');
for (const [to, label] of [['/one', 'Previous'], ['/atoms', '1'], ['/three', '2']] as const) pages.append(slotted(to, label));
document.body.append(pages);
await new Promise(resolve => setTimeout(resolve, 30));
const before = pages.querySelectorAll('[data-ir-icon]').length;
pages.querySelector('ir-link')?.setAttribute('label', '5');
await new Promise(resolve => setTimeout(resolve, 30));
seen.pagination = { before, after: pages.querySelectorAll('[data-ir-icon]').length };

console.log(JSON.stringify(seen));
