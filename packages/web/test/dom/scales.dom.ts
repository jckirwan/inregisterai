/**
 * Blocks that take steps of a scale, drawn in a real DOM (happy-dom). Run in its own process by `scales.test.ts`.
 * It prints one JSON line: the class list each block ended up with.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
defineRegistered();

function classes(tag: string, attributes: Readonly<Record<string, string>> = {}): string[] {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  document.body.append(element);
  return [...element.classList];
}

/** The classes of the element a block draws inside itself, for a block that paints an inner element. */
function innerClasses(tag: string, attributes: Readonly<Record<string, string>> = {}, inner = 'fieldset'): string[] {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  document.body.append(element);
  return [...(element.querySelector(inner)?.classList ?? [])];
}

/** The classes of the element a block draws inside itself. */
function inside(tag: string, attributes: Readonly<Record<string, string>>, inner: string): string[] {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  document.body.append(element);
  return [...(element.querySelector(inner)?.classList ?? [])];
}

console.log(
  JSON.stringify({
    text: inside('text', { text: 'Hi', size: 'lede', weight: 'bold', face: 'display', tone: 'action', align: 'center', clamp: '3', numbers: 'tabular' }, 'p'),
    textDefault: inside('text', { text: 'Hi' }, 'p'),
    richText: classes('rich-text', { size: 'lede' }),
    richTextDefault: classes('rich-text'),
    list: classes('list', { size: 'small' }),
    listDefault: classes('list'),
    listTyped: classes('list', { size: '12px' }),
    textOldTone: inside('text', { text: 'Hi', tone: 'body' }, 'p'),
    textTruncate: inside('text', { text: 'Hi', truncate: 'true' }, 'p'),
    textTyped: inside('text', { text: 'Hi', size: '18px', tone: 'url(x)' }, 'p'),
    heading: inside('heading', { text: 'Hi', rank: '2', size: 'figure', tone: 'danger' }, 'h2'),
    headingDisplayFlag: inside('heading', { text: 'Hi', rank: '1', display: 'true' }, 'h1'),
    headingDisplay1: inside('heading', { text: 'Hi', rank: '1', size: 'display' }, 'h1'),
    headingDisplay2: inside('heading', { text: 'Hi', rank: '2', size: 'display' }, 'h2'),
    headingDisplay3: inside('heading', { text: 'Hi', rank: '3', size: 'display' }, 'h3'),
    headingDisplay4: inside('heading', { text: 'Hi', rank: '4', size: 'display' }, 'h4'),
    headingDefault: inside('heading', { text: 'Hi', rank: '2' }, 'h2'),
    amount: inside('amount', { value: '4', size: 'figure' }, 'data'),
    amountProportional: inside('amount', { value: '4', numbers: 'proportional' }, 'data'),
    link: inside('link', { label: 'Go', to: '/x', tone: 'action', weight: 'bold' }, 'a'),
    badge: inside('badge', { label: 'New', fill: 'data-2' }, 'span'),
    badgeDefault: inside('badge', { label: 'New' }, 'span'),
    dot: inside('status-dot', { label: 'Ada', state: 'online', fill: 'data-5' }, 'span'),
    bar: inside('progress', { label: 'Done', value: '3', max: '4', fill: 'data-7' }, 'progress'),
    barDefault: inside('progress', { label: 'Done', value: '3', max: '4' }, 'progress'),
    fieldLabel: inside('field-label', { text: 'Name', for: 'n', size: 'body', weight: 'heavy' }, 'label'),
    stack: classes('stack', { gap: '6', padding: '4', 'paddinginline': '2' }),
    stackOld: classes('stack', { gap: 'large' }),
    stackDefault: classes('stack'),
    stackSections: classes('stack', { look: 'sections' }),
    stackTyped: classes('stack', { gap: '20px', padding: 'var(--x)' }),
    row: classes('row', { gap: '5', 'paddingblock': '1' }),
    rowDefault: classes('row'),
    rowOverlap: classes('row', { overlap: '3' }),
    columns: classes('columns', { gap: '0' }),
    columnsDefault: classes('columns'),
    card: classes('card', { gap: '1', padding: '6' }),
    cardDefault: classes('card'),
    container: classes('container', { 'paddinginline': '3' }),
    spacerFill: classes('spacer'),
    spacerStep: classes('spacer', { size: '7' }),
    spacerOld: classes('spacer', { size: 'small' }),
    fieldGroup: innerClasses('field-group', { legend: 'Name', gap: '2', padding: '5' }),
    fieldGroupDefault: innerClasses('field-group', { legend: 'Name' }),
    textType: inside('text', { text: 'Hi', leading: 'loose', tracking: 'wider', case: 'upper' }, 'p'),
    textTypeTyped: inside('text', { text: 'Hi', leading: '24px', tracking: '0.1em', case: 'shout' }, 'p'),
    headingSmallTitle: inside('heading', { text: 'Hi', rank: '1', size: 'body', leading: 'normal', case: 'title', tracking: 'wide' }, 'h1'),
    headingRank4: inside('heading', { text: 'Hi', rank: '4' }, 'h4'),
    linkType: inside('link', { label: 'Go', to: '/x', case: 'upper', tracking: 'wide' }, 'a'),
    buttonType: inside('button', { label: 'Go', case: 'lower', tracking: 'tight' }, 'button'),
    buttonText: inside('button', { label: 'Go', emphasis: 'text' }, 'button'),
    buttonTextBlock: classes('button', { label: 'Go', emphasis: 'text' }),
    dividerTone: inside('divider', { tone: 'accent' }, 'hr'),
    dividerDefault: inside('divider', {}, 'hr'),
    dividerDashed: inside('divider', { line: 'dashed' }, 'hr'),
    dividerDashedTone: inside('divider', { line: 'dashed', tone: 'accent' }, 'hr'),
    codeWeight: inside('inline-code', { code: 'x', weight: 'bold' }, 'code'),
    dividerGradientTone: inside('divider', { tone: 'accent', line: 'gradient' }, 'hr'),
    dividerTyped: inside('divider', { tone: '#f00' }, 'hr'),
    tagTone: inside('tag', { label: 'Go', tone: 'accent' }, 'span'),
    tagFillAndTone: inside('tag', { label: 'Go', fill: 'data-2', tone: 'accent' }, 'span'),
    tagDefault: inside('tag', { label: 'Go' }, 'span'),
    stepAfter: classes('stack', { gap: '4-half' }),
    stepAfterTyped: classes('stack', { gap: '4px' }),
  }),
);
