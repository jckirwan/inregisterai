/**
 * The page `pale-in-dark.test.ts` loads in Chromium. Each box is drawn twice: on the page, and inside a dark area (`data-in`).
 * The two are the same box, so each part in it must be drawn in the same colours.
 */
import { defineBlocks } from '../../src/index.ts';

defineBlocks();

type Attributes = Readonly<Record<string, string>>;
const block = (tag: string, attributes: Attributes = {}, children: readonly Element[] = []): HTMLElement => {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
};

const TONES = ['text', 'muted', 'secondary', 'action', 'accent', 'danger', 'success', 'warning', 'disabled', 'data-1'];

/** One of each kind of part that reads the words, the fill or the edge of the area it stands in. */
function parts(): HTMLElement[] {
  const tab = Object.assign(document.createElement('button'), { textContent: 'Go' });
  tab.setAttribute('aria-selected', 'true');
  return [
    block('heading', { text: 'Go' }),
    block('text', { text: 'Go' }),
    ...TONES.flatMap(tone => [block('text', { text: 'Go', tone }), block('icon', { name: 'check', icontone: tone, label: 'Go' })]),
    block('link', { label: 'Go', to: '/go' }),
    ...['text', 'muted', 'action'].map(tone => block('outside-link', { label: 'Go', href: '/go', underline: 'none', tone })),
    ...['', 'primary', 'secondary', 'quiet', 'text', 'danger'].flatMap(emphasis => [block('button', { label: 'Go', ...(emphasis === '' ? {} : { emphasis }) }), block('outside-link', { label: 'Go', href: '/go', look: 'button', ...(emphasis === '' ? {} : { emphasis }) })]),
    ...['secondary', 'quiet', 'text'].flatMap(emphasis => ['muted', 'danger'].map(tone => block('button', { label: 'Go', emphasis, tone, outline: 'tone' }))),
    block('button', { label: 'Go', emphasis: 'quiet', wash: 'clear' }),
    block('toggle-button', { label: 'Go' }),
    block('toggle-button', { label: 'Go', pressed: 'true' }),
    block('toggle-button', { label: 'Go', wash: 'clear', outline: 'none', icon: 'star', icontone: 'muted' }),
    block('text-field', { label: 'Go', name: 'one' }),
    block('text-field', { label: 'Go', name: 'two', look: 'filled' }),
    block('text-area', { label: 'Go', name: 'three' }),
    block('checkbox', { label: 'Go', name: 'four' }),
    block('checkbox', { label: 'Go', name: 'five', checked: 'true' }),
    block('radio', { label: 'Go', name: 'six', value: 'a' }),
    block('switch', { label: 'Go', name: 'seven' }),
    block('inline-code', { code: 'go' }),
    block('inline-code', { code: 'go', wash: 'muted' }),
    block('code-sample', { code: 'go', label: 'Go' }),
    block('key', { label: 'K' }),
    block('tag', { label: 'Go' }),
    block('tag', { label: 'Go', tone: 'danger' }),
    block('badge', { label: '1' }),
    block('divider', {}),
    block('divider', { tone: 'danger' }),
    block('status-dot', { label: 'Go', state: 'away' }),
    block('busy', { label: 'Go' }),
    block('field-error', { text: 'Go', for: 'x' }),
    block('progress', { label: 'Go', value: '50', max: '100' }),
    block('meter', { label: 'Go', value: '50', max: '100' }),
    block('row', { look: 'pills' }, [tab]),
    block('card', {}, [block('text', { text: 'Go', tone: 'muted' })]),
    block('card', { tone: 'danger' }, [block('text', { text: 'Go', tone: 'muted' })]),
    block('stack', { surface: 'raised' }, [block('text', { text: 'Go', tone: 'muted' })]),
    ...['filled', 'filled-summary', 'nested', 'plain'].map(look => block('disclosure', { summary: 'Go', open: 'true', look }, [block('text', { text: 'Go', tone: 'muted' }), block('disclosure', { summary: 'Go', open: 'true' }, [block('text', { text: 'Go' })])])),
    block('data-tree', { label: 'Go', select: 'one', selected: '["a"]', items: '[{"value":"a","label":"A"},{"value":"b","label":"B"}]' }),
    block('highlight', { text: 'Go', find: 'Go' }),
  ];
}

export const PALE = ['muted', 'danger', 'success', 'warning', 'info', 'pale', 'faint', ...[1, 2, 3, 4, 5, 6, 7, 8].map(step => `data-${step}`)];
const few = (): HTMLElement[] => [...['text', 'muted', 'action', 'danger'].map(tone => block('text', { text: 'Go', tone })), block('button', { label: 'Go' }), block('checkbox', { label: 'Go', name: 'few' })];

/** What is drawn in both places. Each call makes it anew. */
const BOXES: Readonly<Record<string, () => HTMLElement>> = {
  ...Object.fromEntries(['stack', 'card', 'bar'].map(tag => [`${tag} muted`, () => block(tag, { wash: 'muted' }, parts())])),
  ...Object.fromEntries(PALE.flatMap(wash => ['stack', 'card', 'bar'].map(tag => [`${tag} ${wash} few`, () => block(tag, { wash }, few())]))),
  'hover pale': () => block('stack', { wash: 'pale', hoverwash: 'muted' }, few()),
  // Another dark area inside the pale box is as dark as it is on the page, and a pale box inside that is pale again.
  'inverse in muted': () => block('stack', { wash: 'muted' }, [block('stack', { surface: 'inverse' }, parts())]),
  'filled in muted': () => block('stack', { wash: 'muted' }, [block('stack', { wash: 'action' }, [...few(), block('stack', { wash: 'info' }, few())])]),
  inverse: () => block('stack', { surface: 'inverse' }, parts()),
  filled: () => block('stack', { wash: 'success-solid' }, parts()),
  // A part with a pale fill of its own reads its tones on that.
  ...Object.fromEntries(['muted', 'danger', 'info'].flatMap(wash => TONES.map(tone => [`icon ${wash} ${tone}`, () => block('icon', { name: 'check', framed: 'true', wash, icontone: tone, label: 'Go' })]))),
  ...Object.fromEntries(['secondary', 'quiet', 'text'].flatMap(emphasis => ['muted', 'danger'].map(tone => [`button ${emphasis} ${tone}`, () => block('button', { label: 'Go', emphasis, wash: 'muted', icon: 'check', icontone: tone })]))),
  toggle: () => block('toggle-button', { label: 'Go', wash: 'muted', outline: 'none', icon: 'star', icontone: 'muted' }),
  'toggle pressed': () => block('toggle-button', { label: 'Go', wash: 'clear', outline: 'none', icon: 'star', mark: 'filled', pressed: 'true', pressedwash: 'info', pressedtone: 'danger' }),
  'key muted': () => block('key', { label: 'K', wash: 'muted', tone: 'muted' }),
};

const AREAS: Readonly<Record<string, Attributes>> = {
  ...Object.fromEntries(['action', 'scrim', 'solid', 'success-solid', 'warning-solid', 'danger-solid', 'info-solid', 'secondary-solid'].map(wash => [wash, { wash }])),
  inverse: { surface: 'inverse' },
  'fill data-1': { fill: 'data-1' },
  'picked card': {},
  'faint with its words': { wash: 'faint', washwords: 'true' },
};

const page = new URLSearchParams(location.search);
const area = AREAS[page.get('area') ?? ''] ?? {};
for (const [name, make] of Object.entries(BOXES)) {
  const plain = document.createElement('div');
  plain.dataset['on'] = name;
  plain.append(make());
  const dark = page.get('area') === 'picked card' ? block('card', { picked: 'true' }, [make()]) : block('stack', area, [make()]);
  dark.dataset['in'] = name;
  document.body.append(plain, dark);
}
document.body.dataset['areas'] = Object.keys(AREAS).join();
document.body.dataset['ready'] = 'true';
