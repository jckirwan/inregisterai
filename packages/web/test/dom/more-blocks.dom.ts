/**
 * The blocks added for tables, disclosures, accordions, trails, pages, alerts and typed fields, drawn in a real DOM (happy-dom).
 * Run in its own process by `more-blocks.test.ts`. It prints one JSON line with what it saw, so the test can check it.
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

/** Makes a block with settings, and puts it on the page. */
function block(tag: string, attributes: Readonly<Record<string, string>> = {}, parent: Element = document.body): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  parent.append(element);
  return element;
}

/** Makes a block that is not on the page yet, marked with the slot it fills, the way the page drawer hands blocks over. */
function slotted(tag: string, attributes: Readonly<Record<string, string>>, slot?: string): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (slot !== undefined) element.dataset.irSlot = slot;
  return element;
}

const wait = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 150));

// A table: three columns, two rows, the first cell of each row a header, and the last two columns numbers.
const table = document.createElement('ir-table');
table.setAttribute('caption', 'Plans');
table.setAttribute('numeric', '2 3');
table.setAttribute('rowheader', 'true');
for (const word of ['Plan', 'Seats', 'Price']) table.append(slotted('text', { text: word }, 'headers'));
for (const word of ['Starter', '1', '9', 'Team', '10']) table.append(slotted('text', { text: word }, 'cells'));
document.body.append(table);
const grid = table.querySelector('table');
const box = table.querySelector('div');

// A table with no caption, and one with no headers, are not drawn.
const unnamed = document.createElement('ir-table');
unnamed.append(slotted('text', { text: 'Plan' }, 'headers'));
document.body.append(unnamed);
const headless = document.createElement('ir-table');
headless.setAttribute('caption', 'Plans');
document.body.append(headless);

// A disclosure, and the same one with no summary.
const disclosure = document.createElement('ir-disclosure');
disclosure.setAttribute('summary', 'More');
disclosure.setAttribute('group', 'faq');
disclosure.setAttribute('open', 'true');
disclosure.append(slotted('text', { text: 'Hidden words' }));
document.body.append(disclosure);
const details = disclosure.querySelector('details');
const nameless = block('disclosure');

// An accordion of three, then the same with many.
const accordion = document.createElement('ir-accordion');
for (const summary of ['One', 'Two', 'Three']) accordion.append(slotted('disclosure', { summary }));
document.body.append(accordion);
const groups = [...accordion.querySelectorAll('details')].map(item => item.getAttribute('name') ?? '');
accordion.setAttribute('many', 'true');
const manyGroups = [...accordion.querySelectorAll('details')].map(item => item.getAttribute('name'));

// A trail of three links.
const trail = document.createElement('ir-breadcrumb');
trail.setAttribute('label', 'Breadcrumb');
for (const [to, label] of [['/', 'Home'], ['/atoms', 'Atoms'], ['/atoms', 'Table']] as const) trail.append(slotted('link', { to, label }));
document.body.append(trail);
const unlabelled = block('breadcrumb');

// A row of page links, the second shown.
const pages = document.createElement('ir-pagination');
pages.setAttribute('label', 'Pages');
pages.setAttribute('current', '2');
for (const [to, label] of [['/one', 'Previous'], ['/atoms', '1'], ['/three', '2']] as const) pages.append(slotted('link', { to, label }));
document.body.append(pages);

// Alerts: a static one, one that announces, and one with no tone word.
const alert = document.createElement('ir-alert');
alert.setAttribute('tone', 'danger');
alert.setAttribute('headline', 'Payment failed');
alert.setAttribute('toneword', 'Error');
alert.append(slotted('text', { text: 'Try another card.' }, 'body'));
alert.append(slotted('button', { label: 'Retry' }, 'actions'));
document.body.append(alert);
const spoken = document.createElement('ir-alert');
spoken.setAttribute('headline', 'Saved');
spoken.setAttribute('toneword', 'Info');
spoken.setAttribute('announce', 'now');
document.body.append(spoken);
const wordless = block('alert', { headline: 'Saved' });

// Typed fields.
const fields: Record<string, Record<string, string | null>> = {};
for (const kind of ['text', 'email', 'search', 'tel', 'url', 'password', 'nonsense']) {
  const field = block('text-field', { label: 'Field', kind });
  const input = field.querySelector('input');
  fields[kind] = Object.fromEntries(['type', 'inputmode', 'autocomplete', 'enterkeyhint', 'autocapitalize', 'spellcheck'].map(name => [name, input?.getAttribute(name) ?? null]));
}

await wait();

const row = (selector: string): string[] => [...table.querySelectorAll(selector)].map(cell => cell.textContent ?? '');
const classes = (element: Element | null | undefined): string => element?.getAttribute('class') ?? '';

console.log(
  JSON.stringify({
    table: {
      captionText: table.querySelector('caption')?.textContent,
      captionIsLabel: box?.getAttribute('aria-labelledby') === table.querySelector('caption')?.id,
      boxScrolls: classes(box).includes('overflow-x-auto'),
      boxTabIndex: box?.getAttribute('tabindex'),
      boxRole: box?.getAttribute('role'),
      columnHeaders: [...table.querySelectorAll('thead th')].map(cell => [cell.textContent, cell.getAttribute('scope')]),
      rowHeaders: [...table.querySelectorAll('tbody th')].map(cell => [cell.textContent, cell.getAttribute('scope')]),
      rows: [...table.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(cell => cell.textContent)),
      cellTags: [...(table.querySelectorAll('tbody tr')[0]?.children ?? [])].map(cell => cell.localName),
      numericCells: row('tbody td').map((_, index) => classes(table.querySelectorAll('tbody td')[index]).includes('text-end')),
      numericHead: [...table.querySelectorAll('thead th')].map(cell => classes(cell).includes('text-end')),
      hasTable: grid !== null,
      unnamedDrawn: unnamed.querySelector('table') !== null,
      unnamedMissing: unnamed.dataset.irMissing,
      headlessDrawn: headless.querySelector('table') !== null,
      headlessMissing: headless.dataset.irMissing,
    },
    disclosure: {
      tags: [details?.localName, details?.querySelector('summary')?.localName],
      summary: details?.querySelector('summary')?.textContent,
      name: details?.getAttribute('name'),
      open: details?.hasAttribute('open'),
      body: details?.textContent?.includes('Hidden words'),
      namelessDrawn: nameless.querySelector('details') !== null,
      namelessMissing: nameless.dataset.irMissing,
    },
    accordion: {
      groups,
      sameGroup: new Set(groups).size === 1 && groups[0] !== '',
      manyGroups,
    },
    breadcrumb: {
      nav: trail.querySelector('nav')?.getAttribute('aria-label'),
      listTag: trail.querySelector('nav ol')?.localName,
      items: trail.querySelectorAll('li').length,
      current: [...trail.querySelectorAll('a')].map(anchor => anchor.getAttribute('aria-current')),
      unlabelledDrawn: unlabelled.querySelector('nav') !== null,
      separators: [...trail.querySelectorAll('li')].map(item => item.querySelectorAll(':scope > [data-ir-icon][aria-hidden=true]').length),
    },
    pagination: {
      nav: pages.querySelector('nav')?.getAttribute('aria-label'),
      listTag: pages.querySelector('nav ul')?.localName,
      links: pages.querySelectorAll('a').length,
      buttons: pages.querySelectorAll('button').length,
      current: [...pages.querySelectorAll('a')].map(anchor => anchor.getAttribute('aria-current')),
      chevrons: [...pages.querySelectorAll('a')].map(anchor => anchor.querySelectorAll('[data-ir-icon][aria-hidden=true]').length),
    },
    alert: {
      word: alert.querySelector('ir-hidden-text')?.getAttribute('text'),
      icon: alert.querySelector('ir-icon')?.getAttribute('name'),
      role: [alert.getAttribute('role'), ...[...alert.querySelectorAll('[role]')].map(item => item.getAttribute('role'))],
      liveRegions: alert.querySelectorAll('ir-announce').length,
      headline: alert.querySelector('ir-text')?.getAttribute('text'),
      body: alert.querySelectorAll('ir-text').length,
      action: alert.querySelector('ir-button')?.getAttribute('label'),
      frame: classes(alert.firstElementChild),
      spokenRegion: spoken.querySelector('ir-announce')?.getAttribute('urgency'),
      spokenText: spoken.querySelector('ir-announce')?.getAttribute('text'),
      wordlessDrawn: wordless.firstElementChild !== null,
      wordlessMissing: wordless.dataset.irMissing,
    },
    fields,
  }),
);
