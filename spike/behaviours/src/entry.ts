/**
 * SPIKE. The page the spike's browser run loads: the coded dialog and tabs beside the composed ones, and the composed ones
 * hosted by React and by Vue. The words here are the test page's own, as a page's content would be; no block holds any.
 */
import { createElement, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createApp, h, ref as vueRef } from 'vue';
import { defineBlocks } from '../../../packages/web/src/index.ts';
import { definition } from '../../../packages/web/src/definition.ts';
import { register } from '../../../packages/web/src/blocks/register.ts';
import { IrXOverlaySurface } from './overlay-surface.ts';
import { defineComposition, type CompositionCard } from './compose.ts';
import { counts } from './signal.ts';
import dialogCard from '../compositions/dialog.json' with { type: 'json' };
import tabsCard from '../compositions/tabs.json' with { type: 'json' };

register({ name: 'x-overlay-surface', element: IrXOverlaySurface });
defineBlocks();

/** The settings a page may set on a ref'd atom: the ones on its card. */
const settings = (name: string): readonly string[] => {
  const entry = definition.entries[name] as { props?: { properties?: Record<string, unknown> } } | undefined;
  return Object.keys(entry?.props?.properties ?? {});
};
defineComposition(dialogCard as unknown as CompositionCard, 'ir-x-dialog-composed', settings);
defineComposition(tabsCard as unknown as CompositionCard, 'ir-x-tabs-composed', settings);
Reflect.set(window, 'spikeCounts', counts);

const asked = new URLSearchParams(location.search);
const brand = asked.get('brand') ?? 'a';
const page = document.getElementById('page') as HTMLElement;
page.setAttribute('data-brand', brand);

const el = (tag: string, attrs: Record<string, string> = {}, ...kids: (Node | string)[]): HTMLElement => {
  const made = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) made.setAttribute(name, value);
  made.append(...kids);
  return made;
};
const panelWords = (words: string): HTMLElement => el('ir-text', { text: words });

// --- Coded dialog, as a page drives it today: `open` set by the page, `close` sets it back.
const codedOpener = el('ir-button', { id: 'open-coded', label: 'Open the coded dialog' });
const coded = el('ir-dialog', { id: 'coded', title: 'Coded dialog', closelabel: 'Close', closetap: 'roomy' }, el('ir-text-field', { name: 'coded-name', label: 'Your name' }), el('ir-button', { 'data-ir-slot': 'footer', label: 'Save', id: 'coded-save' }));
codedOpener.addEventListener('press', () => coded.setAttribute('open', 'true'));
coded.addEventListener('close', () => coded.removeAttribute('open'));

// --- Composed dialog: same words, the close button sized with close.tap (no passes). Inside it, a field beside composed tabs.
const composedOpener = el('ir-button', { id: 'open-composed', label: 'Open the composed dialog' });
const innerTabs = el(
  'ir-x-tabs-composed',
  { id: 'inner-tabs', 'data-ir-slot': 'body', label: 'Choices' },
  el('div', { 'data-ir-slot': 'tabs', label: 'First' }, panelWords('The first choice.')),
  el('div', { 'data-ir-slot': 'tabs', label: 'Second' }, panelWords('The second choice.')),
);
const composed = el(
  'ir-x-dialog-composed',
  { id: 'composed', title: 'Composed dialog', closelabel: 'Close', 'close.tap': 'roomy' },
  el('ir-text-field', { 'data-ir-slot': 'body', name: 'composed-name', label: 'Your name' }),
  innerTabs,
  el('ir-button', { 'data-ir-slot': 'footer', label: 'Save', id: 'composed-save' }),
);
composedOpener.addEventListener('press', () => composed.setAttribute('open', ''));
composed.addEventListener('close', () => composed.removeAttribute('open'));

// --- Coded tabs and composed tabs, three each.
const codedTabs = el(
  'ir-tabs',
  { id: 'coded-tabs', label: 'Plan details' },
  ...['Overview', 'Prices', 'Questions'].map(words => el('ir-disclosure', { summary: words }, el('div', {}, panelWords(`${words}: what the plan holds.`)))),
);
const composedTabs = el('ir-x-tabs-composed', { id: 'composed-tabs', label: 'Plan details, composed' }, ...['Overview', 'Prices', 'Questions'].map(words => el('div', { 'data-ir-slot': 'tabs', label: words }, panelWords(`${words}: what the plan holds.`))));

const section = (id: string, title: string, ...kids: Node[]): HTMLElement => el('section', { id, 'aria-labelledby': `${id}-h` }, el('ir-heading', { rank: '2', text: title, id: `${id}-h` }), ...kids);
page.append(
  el('ir-heading', { rank: '1', text: 'Behaviours spike' }),
  section('s-coded-dialog', 'Coded dialog', codedOpener, coded),
  section('s-composed-dialog', 'Composed dialog', composedOpener, composed),
  section('s-coded-tabs', 'Coded tabs', codedTabs),
  section('s-composed-tabs', 'Composed tabs', composedTabs),
);

// --- React host: React owns `open` and hears `close`; it also hosts composed tabs and hears `change`.
const reactRoot = el('section', { id: 's-react', 'aria-labelledby': 's-react-h' }, el('ir-heading', { rank: '2', text: 'In React', id: 's-react-h' }));
page.append(reactRoot);
function ReactHost(): ReturnType<typeof createElement> {
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState(1);
  const opener = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLElement>(null);
  const tabs = useRef<HTMLElement>(null);
  useEffect(() => {
    const press = (): void => setOpen(true);
    const close = (): void => setOpen(false);
    const change = (event: Event): void => setChosen(Number((event as CustomEvent).detail.selected));
    opener.current?.addEventListener('press', press);
    dialog.current?.addEventListener('close', close);
    tabs.current?.addEventListener('change', change);
    return () => {
      opener.current?.removeEventListener('press', press);
      dialog.current?.removeEventListener('close', close);
      tabs.current?.removeEventListener('change', change);
    };
  }, []);
  return createElement(
    'div',
    { id: 'react-host', 'data-open': String(open), 'data-chosen': String(chosen) },
    createElement('ir-button', { id: 'open-react', label: 'Open the React dialog', ref: opener }),
    createElement('ir-x-dialog-composed', { id: 'react-dialog', ref: dialog, title: 'React dialog', closelabel: 'Close', 'close.tap': 'roomy', open: open ? '' : undefined }, createElement('ir-button', { 'data-ir-slot': 'footer', label: 'Save' })),
    createElement(
      'ir-x-tabs-composed',
      { id: 'react-tabs', ref: tabs, label: 'Plan details, in React', selected: String(chosen) },
      ...['Overview', 'Prices', 'Questions'].map(words => createElement('div', { key: words, 'data-ir-slot': 'tabs', label: words }, createElement('ir-text', { text: `${words}, in React.` }))),
    ),
  );
}
createRoot(reactRoot.appendChild(document.createElement('div'))).render(createElement(ReactHost));

// --- Vue host: the same, with Vue's own state.
const vueRoot = el('section', { id: 's-vue', 'aria-labelledby': 's-vue-h' }, el('ir-heading', { rank: '2', text: 'In Vue', id: 's-vue-h' }));
page.append(vueRoot);
createApp({
  setup() {
    const open = vueRef(false);
    const chosen = vueRef(1);
    return () =>
      h('div', { id: 'vue-host', 'data-open': String(open.value), 'data-chosen': String(chosen.value) }, [
        h('ir-button', { id: 'open-vue', label: 'Open the Vue dialog', onPress: () => (open.value = true) }),
        h('ir-x-dialog-composed', { id: 'vue-dialog', title: 'Vue dialog', closelabel: 'Close', 'close.tap': 'roomy', open: open.value ? '' : undefined, onClose: () => (open.value = false) }, [h('ir-button', { 'data-ir-slot': 'footer', label: 'Save' })]),
        h(
          'ir-x-tabs-composed',
          { id: 'vue-tabs', label: 'Plan details, in Vue', selected: String(chosen.value), onChange: (event: CustomEvent) => (chosen.value = Number(event.detail.selected)) },
          ['Overview', 'Prices', 'Questions'].map(words => h('div', { key: words, 'data-ir-slot': 'tabs', label: words }, [h('ir-text', { text: `${words}, in Vue.` })])),
        ),
      ]);
  },
}).mount(vueRoot.appendChild(document.createElement('div')));

document.body.setAttribute('data-spike-ready', '');
