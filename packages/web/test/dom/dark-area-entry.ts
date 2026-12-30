/** The page `dark-area.test.ts` loads in Chromium: every button and toggle button on the page, in an inverse panel, in a band and in a filled section. */
import { defineBlocks } from '../../src/index.ts';
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import { surfaceClasses } from '../../src/blocks/panel.ts';
import '../../../../registered/band/web.ts';

registerOwnBlocks();
defineBlocks();

export const TONES = ['', 'text', 'muted', 'secondary', 'action', 'accent', 'danger', 'success', 'warning'];
/** Every emphasis, and the tones the check lets it take: a filled button keeps its own words. */
const BUTTONS: readonly [string, readonly string[]][] = [
  ['', ['']],
  ['primary', ['']],
  ['secondary', TONES],
  ['quiet', TONES],
  ['text', TONES],
  ['danger', ['']],
  ['success', ['']],
  ['warning', ['']],
];

function buttons(area: string): HTMLElement[] {
  return BUTTONS.flatMap(([emphasis, tones]) =>
    tones.map(tone => {
      const button = document.createElement('ir-button');
      button.setAttribute('label', 'Go');
      if (emphasis !== '') button.setAttribute('emphasis', emphasis);
      if (tone !== '') button.setAttribute('tone', tone);
      button.id = `${area}-${emphasis === '' ? 'unset' : emphasis}-${tone === '' ? 'none' : tone}`;
      return button;
    }),
  );
}

/**
 * What atoms draw in a status colour, or in a colour of their own: words held at 4.5 and graphics at 3 (`data-words`,
 * `data-graphic`: the element inside and the property that holds its colour). A meter's and a progress bar's colours are
 * read off the screen (`data-bar`), since no computed style gives them.
 */
function marks(area: string): HTMLElement[] {
  const make = (name: string, tag: string, attributes: Readonly<Record<string, string>>, probe: Readonly<Record<string, string>>, children: readonly Node[] = []): HTMLElement => {
    const element = document.createElement(`ir-${tag}`);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    element.id = `${area}-mark-${name}`;
    Object.assign(element.dataset, probe);
    element.append(...children);
    return element;
  };
  const toned = TONES.filter(tone => tone !== '').flatMap(tone => [
    make(`text-${tone}`, 'text', { text: 'Go', tone }, { words: 'p color' }),
    make(`icontone-${tone}`, 'icon', { name: 'check', icontone: tone, label: 'Go' }, { graphic: 'svg color' }),
  ]);
  // The chosen tab, in each look of tabs: its words follow the area, whatever the page's own are (#375).
  const chosen = (): HTMLElement => {
    const tab = document.createElement('button');
    tab.setAttribute('aria-selected', 'true');
    tab.textContent = 'Go';
    return tab;
  };
  return [
    ...toned,
    ...['tabs', 'pills', 'track'].map(look => make(`tab-${look}`, 'row', { look }, { words: 'button color' }, [chosen()])),
    ...['info', 'success', 'warning', 'danger'].map(tone => make(`icon-${tone}`, 'icon', { tone, label: 'Go' }, { graphic: 'svg color' })),
    ...['success', 'warning', 'danger'].flatMap(tone => [
      make(`tag-${tone}`, 'tag', { label: 'Go', tone }, { words: 'span color' }),
      make(`divider-${tone}`, 'divider', { tone }, { graphic: 'hr border-top-color' }),
    ]),
    make('dot-online', 'status-dot', { label: 'Go', state: 'online' }, { graphic: '[role=img] background-color' }),
    make('dot-away', 'status-dot', { label: 'Go', state: 'away' }, { graphic: '[role=img] border-top-color' }),
    make('dot-offline', 'status-dot', { label: 'Go', state: 'offline' }, { graphic: '[role=img] border-top-color' }),
    make('busy', 'busy', { label: 'Go' }, { graphic: '[aria-hidden] border-top-color' }),
    make('field-error', 'field-error', { text: 'Go', for: 'x' }, { words: 'p color' }),
    make('progress', 'progress', { label: 'Go', value: '50', max: '100' }, { bar: 'progress' }),
    make('meter', 'meter', { label: 'Go', value: '50', max: '100' }, { bar: 'meter' }),
    make('meter-low', 'meter', { label: 'Go', value: '50', max: '100', low: '60', high: '80', optimum: '90' }, { bar: 'meter' }),
  ];
}

/**
 * Toggle buttons (0083): the plain one, a clear wash with words, and the star and the thumbs-down, each pressed and not.
 * A disabled tone and a data tone are the two tones no dark area swaps.
 */
const STAR = { icon: 'star', mark: 'filled', wash: 'clear', outline: 'none', iconalone: 'true' };
const TOGGLES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  plain: {},
  clear: { wash: 'clear', outline: 'none' },
  symbol: { ...STAR, iconalone: 'false' },
  star: { ...STAR, icontone: 'muted', pressedtone: 'data-3' },
  data: { ...STAR, icontone: 'data-3', pressedtone: 'disabled' },
  down: { ...STAR, icontone: 'muted', pressedwash: 'muted' },
};

function toggles(area: string): HTMLElement[] {
  return Object.entries(TOGGLES).flatMap(([name, settings]) =>
    ['false', 'true'].map(pressed => {
      const toggle = document.createElement('ir-toggle-button');
      for (const [key, value] of Object.entries({ label: 'Go', pressed, ...settings })) toggle.setAttribute(key, value);
      toggle.id = `${area}-toggle-${name}-${pressed}`;
      return toggle;
    }),
  );
}

/** A dark area inside another, so the inner one is light again, and the other way round. */
function inversePanel(area: string, children: readonly HTMLElement[]): HTMLElement {
  const holder = document.createElement('div');
  const inner = document.createElement('div');
  inner.dataset['irPage'] = 'inner';
  inner.className = surfaceClasses('inverse', '');
  inner.style.backgroundColor = 'var(--color-surface)';
  inner.style.color = 'var(--color-text)';
  inner.append(...children);
  holder.append(inner);
  return holder;
}

const holder = document.createElement('div');
const panel = document.createElement('div');
panel.dataset['irPage'] = 'panel';
panel.className = surfaceClasses('inverse', '');
// What the class a panel is painted with draws. The class itself is only styled inside a block.
panel.style.backgroundColor = 'var(--color-surface)';
panel.style.color = 'var(--color-text)';
holder.append(panel);
panel.append(...buttons('panel'), ...marks('panel'), ...toggles('panel'));

const band = (tone: string): HTMLElement => {
  const element = document.createElement('ir-band');
  element.setAttribute('tone', tone);
  element.append(...buttons(`band${tone}`), ...marks(`band${tone}`), ...toggles(`band${tone}`));
  return element;
};

const filled = document.createElement('ir-stack');
filled.setAttribute('wash', 'action');
filled.append(...buttons('filled'), ...marks('filled'), ...toggles('filled'));

const nest = (tag: string, name: string, value: string, children: readonly HTMLElement[]): HTMLElement => {
  const element = document.createElement(tag);
  element.setAttribute(name, value);
  element.append(...children);
  return element;
};
const nested = [
  nest('ir-band', 'tone', 'strong', [nest('ir-band', 'tone', 'inverse', toggles('inversebandinstrong'))]),
  nest('ir-band', 'tone', 'plain', [inversePanel('', toggles('panelinplainband'))]),
  inversePanel('', [nest('ir-stack', 'wash', 'action', toggles('filledinpanel'))]),
  nest('ir-stack', 'wash', 'action', [nest('ir-band', 'tone', 'inverse', toggles('inversebandinfilled'))]),
];

const page = document.createElement('div');
page.append(...toggles('page'),...buttons('page'), ...marks('page'));
document.body.append(page, holder, band('inverse'), band('strong'), filled, ...nested);
document.body.dataset.ready = 'true';
