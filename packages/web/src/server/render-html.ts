import type { Responsive } from '@inregister/definition';
import { resetIds } from '../blocks/ids.ts';
import { drawPage } from '../render/render-page.ts';
import type { RenderPageOptions } from '../render/render-page.ts';
import { readColumns } from '../responsive.ts';

/** What a page drawn on the server needs. The same as drawing in the browser, without actions. */
export type ServerPageOptions = Omit<RenderPageOptions, 'onAction'>;

/** The query a responsive step sits under: a screen width, or a container's width. */
function query(value: Responsive, rem: number): string {
  if (value.on.kind === 'screen') return `@media (min-width: ${rem}rem)`;
  return `@container ${value.on.name === undefined ? '' : `${value.on.name} `}(min-width: ${rem}rem)`;
}

/** The columns at one size, and, for blocks placed in turn, which column each block sits in. */
function columnRules(selector: string, count: number, inTurn: boolean): string {
  const rules = [`${selector}{grid-template-columns:repeat(${count},minmax(0,1fr))}`];
  if (inTurn) for (let column = 1; column <= count; column += 1) rules.push(`${selector}>:nth-child(${count}n+${column}){grid-column:${column}}`);
  return rules.join('');
}

/**
 * Columns a block can only work out in the browser, written as CSS so they are right before any script runs.
 * Each such block is given an id on the server, and a rule per size it changes at. The browser's own drawing replaces
 * all of this when it takes over.
 */
function layoutCss(root: Element): string {
  const css: string[] = [];
  let next = 0;
  for (const block of root.querySelectorAll('ir-masonry, ir-columns')) {
    const text = block.getAttribute('columns');
    const value = text === null ? undefined : readColumns(text);
    // A column count that follows the screen on a plain columns block is already drawn with Tailwind's classes.
    if (value === undefined || (block.localName === 'ir-columns' && value.on.kind === 'screen')) continue;
    const id = `s${(next += 1)}`;
    block.setAttribute('data-ir-server', id);
    const selector = `[data-ir-server="${id}"]`;
    const inTurn = block.localName === 'ir-masonry' && block.getAttribute('fill') === 'in-turn';
    css.push(columnRules(selector, value.base, inTurn));
    for (const step of value.steps) css.push(`${query(value, step.rem)}{${columnRules(selector, step.value, inTurn)}}`);
  }
  return css.join('\n');
}

/**
 * Draws a page on the server and gives its HTML: the page's own element with everything inside it, and a small
 * stylesheet for layout that only the browser can measure. Content is checked against the page's shape as in the browser.
 *
 * The HTML is the page as it first looks. Once the runtime is in the browser, it draws the page again and takes over:
 * actions, shared state and measuring all work from then on.
 */
export function renderPageToHtml(options: ServerPageOptions): string {
  const host = document.createElement('div');
  document.body.append(host);
  try {
    // The same page must give the same HTML every time, or a redraw that changed nothing would look like a change.
    resetIds();
    drawPage(host, options);
    const css = layoutCss(host);
    if (css !== '') host.prepend(Object.assign(document.createElement('style'), { textContent: css }));
    return host.outerHTML;
  } finally {
    host.remove();
  }
}
