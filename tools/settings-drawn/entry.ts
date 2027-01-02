/**
 * The page the guard loads: the blocks, a way to draw one test composition, and a way to write down what is drawn.
 */
import { defineBlocks } from '../../packages/web/src/index.ts';
import { definition } from '../../packages/web/src/definition.ts';
import { drawPage } from '../../packages/web/src/render/render-page.ts';

defineBlocks();

/** The attributes a stylesheet's rules read, so a mark only the code reads is not taken for a change a person sees. */
let ruled: Set<string> | undefined;
function ruledAttributes(): Set<string> {
  if (ruled !== undefined) return ruled;
  const found = new Set<string>();
  const walk = (rules: CSSRuleList): void => {
    for (const rule of rules) {
      const selector = (rule as CSSStyleRule).selectorText;
      if (selector !== undefined) for (const match of selector.matchAll(/\[(data-[a-z0-9-]+)/g)) found.add(match[1] as string);
      const inner = (rule as CSSGroupingRule).cssRules;
      if (inner !== undefined && inner.length > 0) walk(inner);
    }
  };
  for (const sheet of document.styleSheets) walk(sheet.cssRules);
  return (ruled = found);
}

const PSEUDO = ['::before', '::after', '::marker', '::placeholder', '::backdrop', '::-webkit-slider-thumb', '::-webkit-slider-runnable-track', '::file-selector-button'];
/** Numbers that count up from one drawing to the next, in ids and in the names that point at them. */
const counted = (value: string): string => value.replace(/((?:ir|--ir)[a-z-]*?-)\d+/g, '$1#').replace(/(-)\d+(?=[-\s)"]|$)/g, '$1#');

function styleLines(element: Element, pseudo: string, path: string, out: string[]): void {
  const style = getComputedStyle(element, pseudo === '' ? null : pseudo);
  if (pseudo === '::before' || pseudo === '::after') {
    const content = style.getPropertyValue('content');
    if (content === 'none' || content === 'normal') return;
  }
  // A custom property is nothing until a rule reads it, and then the property that rule sets says so.
  for (let at = 0; at < style.length; at += 1) {
    const name = style.item(at);
    if (!name.startsWith('--')) out.push(`${path}${pseudo}|${name}=${counted(style.getPropertyValue(name))}`);
  }
}

/** One line for each thing drawn: every element's computed style, box, words and the attributes that mean something. */
function written(setting: string): string[] {
  const out: string[] = [`document|title=${document.title}`, `document|focus=${document.activeElement?.localName ?? ''}`];
  const read = ruledAttributes();
  const walk = (element: Element, path: string): void => {
    if (element.localName === 'script' || element.localName === 'style') return;
    for (const { name, value } of element.attributes) {
      if (name === 'class' || name === 'style') continue;
      // The block's own element carries each setting as an attribute. That it is there says nothing about what is drawn.
      if (element.localName.startsWith('ir-') && name === setting) continue;
      if (name.startsWith('data-') && !read.has(name)) continue;
      out.push(`${path}|@${name}=${counted(value)}`);
    }
    const box = element.getBoundingClientRect();
    out.push(`${path}|box=${[box.x, box.y, box.width, box.height].map(Math.round).join(',')}`);
    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) {
      out.push(`${path}|value=${element.value}|${element instanceof HTMLInputElement ? `${element.checked},${element.indeterminate}` : ''}`);
      // What the browser tells a person when the form is sent.
      out.push(`${path}|says=${element.validationMessage}`);
    }
    // Words picked out are neither a style nor an attribute.
    if (element === document.activeElement && (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)) out.push(`${path}|picked=${element.selectionStart},${element.selectionEnd}`);
    // A browser does not say what its slider's own track is painted with, so what is handed to it is read.
    if (element instanceof HTMLInputElement && element.type === 'range') out.push(`${path}|paint=${getComputedStyle(element).getPropertyValue('--ir-paint')}`);
    styleLines(element, '', path, out);
    for (const pseudo of PSEUDO) {
      if (pseudo === '::marker' && element.localName !== 'summary' && getComputedStyle(element).display !== 'list-item') continue;
      if (pseudo === '::placeholder' && !element.hasAttribute('placeholder')) continue;
      if (pseudo === '::backdrop' && element.localName !== 'dialog' && !element.hasAttribute('popover')) continue;
      if (pseudo.startsWith('::-webkit-slider') && element.getAttribute('type') !== 'range') continue;
      if (pseudo === '::file-selector-button' && element.getAttribute('type') !== 'file') continue;
      styleLines(element, pseudo, path, out);
    }
    let at = 0;
    for (const child of element.childNodes) {
      if (child instanceof Element) walk(child, `${path}>${child.localName}:${at++}`);
      else if (child.nodeType === Node.TEXT_NODE && (child.textContent ?? '').trim() !== '') out.push(`${path}|text${at++}=${child.textContent}`);
    }
  };
  walk(document.body, 'body');
  // What a form would send, which a block may hold with no element that shows it.
  for (const form of document.forms) for (const [name, value] of new FormData(form)) out.push(`form|${name}=${typeof value === 'string' ? value : value.name}`);
  return out;
}

/** Draws a composition as a page of its own, as a site does. */
Reflect.set(window, 'draw', (composition: readonly unknown[], brand: string) => {
  document.documentElement.removeAttribute('style');
  window.scrollTo(0, 0);
  const host = document.createElement('div');
  host.dataset['brand'] = brand;
  host.dataset['irCanvas'] = '';
  document.body.replaceChildren(host);
  const card = { name: 'drawn', level: 'page', kind: 'composition', purpose: 'drawn', route: '/drawn', frame: 'full', composition };
  drawPage(host, { definition: { ...definition, entries: { ...definition.entries, drawn: card } } as never, page: 'drawn' });
});

const kept = new Map<string, ReadonlySet<string>>();
/** Keeps what is drawn now under a name. */
Reflect.set(window, 'keep', (name: string, setting: string) => void kept.set(name, new Set(written(setting))));
/** Whether what is drawn now differs from what was kept, leaving out what also differed between two drawings of the same. */
Reflect.set(window, 'differs', (name: string, again: string, setting: string) => {
  const key = (line: string): string => line.slice(0, line.indexOf('='));
  const before = kept.get(name) as ReadonlySet<string>;
  const second = kept.get(again) as ReadonlySet<string>;
  const noisy = new Set([...before].filter(line => !second.has(line)).concat([...second].filter(line => !before.has(line))).map(key));
  const now = written(setting);
  const seen = new Set(now);
  return now.some(line => !before.has(line) && !noisy.has(key(line))) || [...before].some(line => !seen.has(line) && !noisy.has(key(line)));
});
Reflect.set(window, 'ready', true);
