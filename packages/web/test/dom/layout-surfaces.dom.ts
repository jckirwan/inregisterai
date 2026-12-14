/**
 * Looks for cards, dialogs, drawers, tabs, dividers, rows, columns, containers and the page frame, drawn in a real DOM (happy-dom).
 * Run in its own process by `layout-surfaces.test.ts`. It prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLDialogElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
const { drawPage } = await import('../../src/render/render-page.ts');
const { generate } = await import('../../../generate/src/index.ts');
defineRegistered();

/** Makes a block with settings, and puts it on the page. */
function block(tag: string, attributes: Readonly<Record<string, string>> = {}, parent: Element = document.body): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  parent.append(element);
  return element;
}

const classes = (element: Element | null | undefined): string[] => (element?.getAttribute('class') ?? '').split(/\s+/).filter(one => one !== '');
const wait = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 50));

// Cards: every card is a group; one that reacts lifts. A link may cover its card and react to it, and so may an icon.
const plainCard = block('card');
const liftCard = block('card', { react: 'lift' });
const cover = block('link', { to: '/plans', label: 'Plans', cover: 'true', cardhover: 'action' }, liftCard);
const arrow = block('icon', { name: 'arrow-right', cardhover: 'nudge' }, liftCard);
const oddCard = block('card', { react: '4px' });

// A divider: plain, and short with the gradient line.
const plainRule = block('divider');
const shortRule = block('divider', { length: '6', line: 'gradient' });

// Rows that grow an item other than the first.
const rows = Object.fromEntries(['second', 'third', 'last'].map(grow => [grow, classes(block('row', { grow }))]));

// Columns in a proportion, with the first sticking, and a container that fills to its cap.
const split = block('columns', { proportions: '1:3', stick: 'first', columns: '1 md:3' });
const fill = block('container', { max: '2xl', widen: 'fill' });
const stepped = block('container', { max: '2xl' });

// Tabs in the pill look with numbers.
const tabs = block('tabs', { label: 'Plan', look: 'pill', labels: 'numbered' });
for (const word of ['One', 'Two']) {
  const item = document.createElement('ir-disclosure');
  item.setAttribute('summary', word);
  tabs.append(item);
}
tabs.setAttribute('label', 'Plan');
const plainTabs = block('tabs', { label: 'Plan' });
const item = document.createElement('ir-disclosure');
item.setAttribute('summary', 'Only');
plainTabs.append(item);
plainTabs.setAttribute('label', 'Plans');

await wait();


// The page frame: full by default, plain when the page says so, and the frame follows a page drawn again.
const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse(generate(sample).find(file => file.path === 'web/definition.json')?.content as string ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };
const page = (name: string, frame?: string): Record<string, unknown> => ({ name, level: 'page', kind: 'composition', route: `/${name}`, purpose: 'Test page.', ...(frame === undefined ? {} : { frame }), composition: [{ use: 'text', text: { text: 'Hello' } }] });
const definition = { ...bundle, entries: { ...bundle.entries, framed: page('framed'), bare: page('bare', 'plain') } };
const host = document.createElement('div');
document.body.append(host);
drawPage(host as never, { page: 'framed', definition: definition as never });
const framed = classes(host);
drawPage(host as never, { page: 'bare', definition: definition as never });
const bare = classes(host);

// The composed dialog and drawer (0056), drawn through a page: a dialog half the screen wide with lede words and a footer, a full
// one and a bare one; drawers full, springing, fading, still and large.
const use = (name: string, props: Record<string, unknown>, slots: Record<string, unknown[]> = {}): Record<string, unknown> => ({ use: name, props, text: { title: 'Terms', closelabel: 'Close' }, slots });
const windows = {
  name: 'windows',
  level: 'page',
  kind: 'composition',
  route: '/windows',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    use('dialog', { width: 'half', size: 'lede' }, { body: [{ use: 'text', text: { text: 'Words' } }], footer: [{ use: 'button', text: { label: 'Done' } }] }),
    use('dialog', { width: 'full' }),
    use('dialog', {}),
    ...(['spring', 'fade', 'none'] as const).map(motion => use('drawer', { motion })),
    use('drawer', { width: 'full', side: 'bottom' }),
    use('drawer', { width: 'large' }),
  ],
};
const windowsHost = document.createElement('div');
document.body.append(windowsHost);
drawPage(windowsHost as never, { page: 'windows', definition: { ...definition, entries: { ...definition.entries, windows } } as never });
await wait();
const boxes = [...windowsHost.querySelectorAll('ir-overlay > dialog')];
const [dialogBox, fullBox, bareBox, springBox, fadeBox, noneBox, fullDrawerBox, largeBox] = boxes;
const parts = dialogBox === undefined ? [] : [...dialogBox.children];

console.log(
  JSON.stringify({
    card: {
      plain: classes(plainCard),
      lift: classes(liftCard),
      odd: classes(oddCard),
      cover: classes(cover.querySelector('a')),
      arrow: classes(arrow),
    },
    divider: { plain: classes(plainRule), plainLine: classes(plainRule.querySelector('hr')), short: classes(shortRule), shortLine: classes(shortRule.querySelector('hr')) },
    rows,
    columns: { split: classes(split), template: split.style.gridTemplateColumns, stickTop: split.style.getPropertyValue('--ir-stick-top'), fill: classes(fill), stepped: classes(stepped) },
    tabs: {
      list: classes(tabs.querySelector('[role=tablist]')),
      plain: classes(plainTabs.querySelector('[role=tablist]')),
      words: [...tabs.querySelectorAll('[role=tab]')].map(tab => tab.textContent),
    },
    dialog: {
      box: classes(dialogBox),
      parts: parts.map(part => ({ classes: classes(part), hidden: (part as HTMLElement).hidden, text: part.textContent })),
      full: classes(fullBox),
      bare: classes(bareBox),
      bareFooterHidden: (bareBox?.lastElementChild as HTMLElement | null)?.hidden ?? null,
    },
    drawer: {
      spring: classes(springBox),
      fade: classes(fadeBox),
      none: classes(noneBox),
      full: classes(fullDrawerBox),
      large: classes(largeBox),
    },
    page: { framed, bare },
  }),
);
await window.happyDOM.close();
