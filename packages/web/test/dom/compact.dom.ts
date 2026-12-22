/**
 * Compact controls (#356). Drawn by the live runtime in a fake DOM (happy-dom). Run in its own process by
 * `compact.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLImageElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { useDefinition } = await import('../../src/defaults.ts');
const { definition: bundle } = await import('../../src/definition.ts');

const tick = (): Promise<void> => new Promise(done => setTimeout(done, 30));

// A composition that holds the value its listbox is given, with a button for each value the page might give it.
const follower = {
  name: 'follower',
  level: 'block',
  kind: 'composition',
  purpose: 'Test.',
  local: { at: { shape: 'string', start: 'apple', purpose: 'What the page says is chosen.' } },
  composition: [
    { use: 'stack', slots: { items: [
      ...['apple', 'cherry'].map(value => ({ use: 'button', text: { label: `go ${value}` }, on: { press: { set: { 'local.at': value } } } })),
      {
        use: 'listbox-select',
        props: { value: { $bind: 'local.at' } },
        text: { label: 'Fruit', placeholder: 'Pick a fruit' },
        slots: { options: ['apple', 'banana', 'cherry'].map(value => ({ use: 'option', props: { value }, text: { label: value[0]?.toUpperCase() + value.slice(1) } })) },
      },
    ] } },
  ],
};
const page = {
  name: 'compact-test',
  level: 'page',
  kind: 'composition',
  route: '/compact-test',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    { use: 'follower' },
    { use: 'menu', props: { badgecount: 3 }, text: { label: 'View', badgelabel: 'hidden' }, slots: { items: [{ use: 'button', text: { label: 'One' } }] } },
    { use: 'popover', props: { badgecount: 4 }, text: { label: 'Filters', badgelabel: 'applied' }, slots: { body: [{ use: 'divider' }] } },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, follower, [page.name]: page } };
useDefinition(definition as never);
const target = document.createElement('div');
document.body.append(target);
drawPage(target, { definition: definition as never, page: page.name, language: 'en' });
await tick();

const make = (tag: string, attributes: Readonly<Record<string, string>>): HTMLElement => {
  const block = document.createElement(tag);
  for (const [name, set] of Object.entries(attributes)) block.setAttribute(name, set);
  document.body.append(block);
  return block;
};
const named = (button: Element | null) => ({ name: button?.getAttribute('aria-label') ?? null, text: button?.textContent ?? null });
const button = (attributes: Readonly<Record<string, string>>) => make('ir-button', { label: 'Columns', ...attributes });
const carded = (attributes: Readonly<Record<string, string>>) => {
  const card = make('ir-card', attributes);
  return { role: card.getAttribute('role'), name: card.getAttribute('aria-label') };
};
const counted = button({ badgecount: '2', badgelabel: 'hidden' });
const cleared = button({ badgecount: '2', badgelabel: 'hidden' });
cleared.removeAttribute('badgecount');
await tick();

const list = target.querySelector('[role=listbox]') as HTMLElement;
const trigger = () => target.querySelector('[role=combobox]') as HTMLButtonElement;
const shows = () => trigger().textContent?.trim() ?? '';
const go = async (value: string) => {
  [...target.querySelectorAll<HTMLButtonElement>('button')].find(one => one.textContent === `go ${value}`)?.click();
  await tick();
};
const start = shows();
(list.querySelectorAll<HTMLElement>('[role=option]')[1] as HTMLElement).click();
await tick();
const picked = shows();
await go('apple');
const same = shows();
await go('cherry');
const followed = shows();
await go('apple');
const back = shows();
const chosen = [...list.querySelectorAll('ir-option[data-ir-chosen]')].map(one => one.getAttribute('value') ?? '');

const triggerOf = (name: string) => [...target.querySelectorAll('button')].find(one => one.textContent?.startsWith(name)) ?? null;
console.log(
  JSON.stringify({
    plain: named(button({}).querySelector('button')),
    counted: named(counted.querySelector('button')),
    none: named(button({ badgecount: '0', badgelabel: 'hidden' }).querySelector('button')),
    cleared: named(cleared.querySelector('button')),
    menu: named(triggerOf('View')),
    popover: named(triggerOf('Filters')),
    group: carded({ label: 'Box' }),
    article: carded({ kind: 'article', label: 'A record' }),
    status: carded({ kind: 'status', label: 'Loading records' }),
    frames: ['normal', 'bare'].map(emphasis => {
      const card = document.createElement('ir-card');
      card.setAttribute('emphasis', emphasis);
      document.body.append(card);
      const framed = /ir-frame-|ir:bg-/.test(card.className);
      card.remove();
      return framed;
    }),
    toggle: make('ir-toggle-button', { label: 'Bold' }).querySelector('button')?.className ?? '',
    compact: make('ir-toggle-button', { label: 'Bold', density: 'compact' }).querySelector('button')?.className ?? '',
    list: { start, picked, same, followed, back, chosen },
    errors,
  }),
);
process.exit(0);
