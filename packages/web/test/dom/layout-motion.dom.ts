/**
 * Layout steps and motion on view (0040), drawn in a real DOM (happy-dom). Run in its own process by `layout-motion.test.ts`.
 * It prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

// Whether the person asked for less motion, as the test says.
let reduce = false;
Reflect.set(globalThis, 'matchMedia', (query: string) => ({ matches: query.includes('reduce') ? reduce : false, media: query, addEventListener() {}, removeEventListener() {} }));

// A stand-in for the browser's view watch, so the test says when something comes into view.
const watched: Element[] = [];
let tell: ((entries: { target: Element; isIntersecting: boolean }[]) => void) | undefined;
class FakeView {
  constructor(callback: (entries: { target: Element; isIntersecting: boolean }[]) => void) {
    tell = callback;
  }
  observe(element: Element): void {
    watched.push(element);
  }
  unobserve(element: Element): void {
    watched.splice(watched.indexOf(element), 1);
  }
  disconnect(): void {}
}
Reflect.set(globalThis, 'IntersectionObserver', FakeView);

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
defineRegistered();
const { drawPage } = await import('../../src/render/render-page.ts');
const { generate } = await import('../../../generate/src/index.ts');

function block(tag: string, attributes: Readonly<Record<string, string>> = {}, children: readonly Element[] = []): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  document.body.append(element);
  return element;
}
const classes = (element: Element | null | undefined): string[] => [...(element?.classList ?? [])];
const text = (words: string): HTMLElement => {
  const one = document.createElement('ir-text');
  one.setAttribute('text', words);
  return one;
};

const layout = {
  rowDefault: classes(block('row')),
  rowGrowFirst: classes(block('row', { grow: 'first' })),
  rowCentred: classes(block('row', { spread: 'center', align: 'baseline' })),
  rowEvenly: classes(block('row', { spread: 'evenly', grow: 'none', align: 'stretch' })),
  columnsDefaultSplit: classes(block('columns', { proportions: '1:2' })),
  columnsLg: classes(block('columns', { proportions: '1:2', split: 'lg', stick: 'first' })),
  columnsFrame: classes(block('columns', { columns: '1 md:2', frame: 'wide', gap: '2 lg:4', paddinginline: '3 md:5' })),
  containerDefault: classes(block('container')),
  containerFrame: classes(block('container', { frame: 'narrow', paddinginline: '2 md:4 2xl:6' })),
  containerHalfSteps: classes(block('container', { paddingblock: '2-5 md:3-5', paddinginline: '2 md:1-5' })),
  containerBadSteps: classes(block('container', { paddinginline: '2 md:20px' })),
  textDefault: classes(block('text', { text: 'words' }).querySelector('p')),
  textNarrow: classes(block('text', { text: 'words', measure: 'narrow' }).querySelector('p')),
};

const inline = block('list', { kind: 'inline', separator: '·' }, [text('One'), text('Two'), text('Three')]);
const quoted = block('list', { kind: 'inline', separator: 'a "quoted" \\ word' }, [text('One')]);
const bullets = block('list', { separator: '·' }, [text('One')]);
const list = {
  inline: classes(inline),
  separator: inline.style.getPropertyValue('--ir-separator'),
  roles: [...inline.children].map(child => child.getAttribute('role')),
  quoted: quoted.style.getPropertyValue('--ir-separator'),
  bulletsSeparator: bullets.style.getPropertyValue('--ir-separator'),
  bullets: classes(bullets),
};

// A page: a when with otherwise, and a staggered list that enters on view.
const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };
const page = {
  name: 'motion-page',
  level: 'page',
  kind: 'composition',
  route: '/motion',
  purpose: 'Test page.',
  composition: [
    {
      use: 'stack',
      slots: {
        items: [
          { use: 'text', when: { $bind: 'state.flag.on' }, text: { text: 'shown' }, otherwise: [{ use: 'text', text: { text: 'not yet' } }] },
          { use: 'text', each: { $bind: 'state.flag.items' }, as: 'item', enter: 'rise', enterOn: 'view', stagger: 'regular', text: { text: { $bind: 'item' } } },
        ],
      },
    },
  ],
};
const definition = {
  ...bundle,
  entries: { ...bundle.entries, [page.name]: page },
  contract: { calls: {}, actions: {}, state: { flag: { purpose: 'Test.', shape: { on: 'string', items: ['string'] }, initial: { on: '', items: [] } } } },
};
const words = (host: Element): (string | null)[] => [...host.querySelectorAll('ir-text')].map(one => one.getAttribute('text'));

const host = document.createElement('div');
document.body.append(host);
const drawn = drawPage(host as never, { page: 'motion-page', definition: definition as never, state: { flag: { on: '', items: ['a', 'b', 'c'] } } });
const otherwiseFirst = words(host);
const staggered = [...host.querySelectorAll('ir-text[data-ir-enter]')].map(one => ({
  index: (one as HTMLElement).style.getPropertyValue('--ir-index'),
  stagger: one.classList.contains('ir-stagger-regular'),
  waiting: one.hasAttribute('data-ir-enter-wait'),
}));
const watchedBefore = watched.length;
// The first comes into view: only it stops waiting.
const first = host.querySelector('ir-text[data-ir-enter]');
if (first !== null) tell?.([{ target: first, isIntersecting: true }]);
const afterView = [...host.querySelectorAll('ir-text[data-ir-enter]')].map(one => one.hasAttribute('data-ir-enter-wait'));
drawn.update({ flag: { on: 'yes', items: ['a', 'b', 'c'] } });
const whenOn = words(host);
drawn.update({ flag: { on: '', items: ['a', 'b', 'c'] } });
const whenOffAgain = words(host).filter(one => one === 'not yet').length;

// A person who asked for less motion: nothing waits.
reduce = true;
const calm = document.createElement('div');
document.body.append(calm);
drawPage(calm as never, { page: 'motion-page', definition: definition as never, state: { flag: { on: '', items: ['a', 'b'] } } });
const calmWaiting = [...calm.querySelectorAll('[data-ir-enter-wait]')].length;

console.log(JSON.stringify({ layout, list, motion: { otherwiseFirst, staggered, watchedBefore, afterView, whenOn, whenOffAgain, calmWaiting } }));
await window.happyDOM.close();
