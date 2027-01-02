import type { Responsive } from '@inregister/definition';
import { withIds } from '../blocks/ids.ts';
import { atRoute, withServerDom } from './scope.ts';
import { drawPage, isSecretField } from '../render/render-page.ts';
import { BLOCK, pageOptions } from '../render/draw-block.ts';
import type { DrawBlockOptions } from '../render/draw-block.ts';
import { markMade } from '../render/adopt.ts';
import { createOverlayStack } from '../contract/overlays.ts';
import { defaultDefinition } from '../defaults.ts';
import { findPage } from '../lookup.ts';
import { earlyMarks } from './early-press.ts';
import type { RenderPageOptions } from '../render/render-page.ts';
import { readColumns } from '../responsive.ts';
import { withSiteAtoms } from './site-atoms.ts';

/** What a page drawn on the server needs. The same as drawing in the browser, without actions. */
export type ServerPageOptions = Omit<RenderPageOptions, 'onAction'> & {
  /**
   * Where the browser finds the release's atoms stylesheet and the site's brand stylesheet, such as
   * `['/inregister/ir-atoms.css', '/inregister/brands.css']`. Given, each part (`"part": true`, 0051) is written as declarative
   * shadow DOM, with a `<link>` to each inside it: the browser shares the fetched files, and the runtime swaps the links for
   * the shared adopted sheets when it starts. Left out, parts are drawn in the light DOM, under the page's own sheets, which
   * works on any host, including one whose stack strips `<template>`.
   */
  readonly partStylesheets?: readonly string[];
  /**
   * The side the page is held to, as `data-color-scheme` on its root says it (0130). A part drawn in a shadow root cannot see
   * the root, so its host says it too. Left out, each part follows the reader's setting.
   */
  readonly colorScheme?: 'light' | 'dark';
};

/** What a block drawn on the server needs (0149). The same as `drawBlock` in the browser, without actions. */
export type ServerBlockOptions = Omit<DrawBlockOptions, 'onAction' | 'overlays' | 'inSteps'> & Pick<ServerPageOptions, 'partStylesheets' | 'colorScheme'> & {
  /**
   * The address of the page the block is drawn for (0170), such as `/blog/a-post` or `https://site.example/blog/a-post`, so a link to
   * that page is marked as the current one, as it will be there. Left out, no link is.
   */
  readonly pageAddress?: string;
};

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
 * all of this when it takes over. `start` begins each id, for a block that shares its page with others.
 */
function layoutCss(root: Element, start: string): string {
  const css: string[] = [];
  let next = 0;
  for (const block of root.querySelectorAll('ir-masonry, ir-columns')) {
    const text = block.getAttribute('columns');
    const value = text === null ? undefined : readColumns(text);
    // A column count that follows the screen on a plain columns block is already drawn with Tailwind's classes.
    if (value === undefined || (block.localName === 'ir-columns' && value.on.kind === 'screen')) continue;
    const id = `${start}s${(next += 1)}`;
    block.setAttribute('data-ir-server', id);
    const selector = `[data-ir-server="${id}"]`;
    // The block wrote the count it measured on itself, which is its smallest where nothing is laid out. An element's own style
    // wins over any rule, so left there the page would show one column until the browser woke it (issue 421).
    (block as HTMLElement).style.removeProperty('grid-template-columns');
    if (block.getAttribute('style') === '') block.removeAttribute('style');
    const inTurn = block.localName === 'ir-masonry' && block.getAttribute('fill') === 'in-turn';
    css.push(columnRules(selector, value.base, inTurn));
    for (const step of value.steps) css.push(`${query(value, step.rem)}{${columnRules(selector, step.value, inTurn)}}`);
  }
  return css.join('\n');
}

/**
 * Writes each part as declarative shadow DOM: a `<template shadowrootmode="open">` holding a link to each stylesheet, the
 * page's layout rules (they cannot reach in from outside), and what the part drew. Inner parts first, so each is written once.
 */
function partsAsShadowRoots(root: Element, stylesheets: readonly string[], layout: string): void {
  for (const host of Array.from(root.querySelectorAll('[data-ir-part=""]')).reverse()) {
    const template = document.createElement('template');
    template.setAttribute('shadowrootmode', 'open');
    for (const href of stylesheets) {
      const link = document.createElement('link');
      link.setAttribute('rel', 'stylesheet');
      link.setAttribute('href', href);
      template.content.append(link);
    }
    if (layout !== '') template.content.append(Object.assign(document.createElement('style'), { textContent: layout }));
    template.content.append(...Array.from(host.childNodes));
    host.replaceChildren(template);
  }
}

/**
 * What a field may ask for, in `autocomplete`, that makes its value one a server's HTML never holds: a password, a one-time code,
 * and a payment card's number, code and expiry. Any one of these words, among others such as `section-pay billing`, is enough.
 */
const SECRET_ASKS: readonly string[] = ['current-password', 'new-password', 'one-time-code', 'cc-number', 'cc-csc', 'cc-exp', 'cc-exp-month', 'cc-exp-year'];

/**
 * Does this control, or this atom, say that what it holds is a secret? It does when its `kind` (the product's text field) or its
 * `type` (an input, or a company's own field) is `password`, when its `type` is `hidden`, or when it asks for one of `SECRET_ASKS`.
 */
function saysSecret(element: Element): boolean {
  const said = (name: string): string => (element.getAttribute(name) ?? '').trim().toLowerCase();
  return said('kind') === 'password' || ['password', 'hidden'].includes(said('type')) || said('autocomplete').split(/\s+/).some(word => SECRET_ASKS.includes(word));
}

/** The atom a control belongs to: the nearest custom element round it. */
function ownerOf(control: Element): Element | undefined {
  for (let at = control.parentElement; at !== null; at = at.parentElement) if (at.localName.includes('-')) return at;
  return undefined;
}

/**
 * Writes what each control holds into its HTML: its value, whether it is ticked, which choices are picked. Those are properties,
 * which HTML does not carry, so a switch that is on would show as off (issue 420). What it writes is where the control starts, so
 * the browser's runtime can tell what a reader has changed since from what the server gave (`keepTyped`).
 *
 * A secret is never written (`saysSecret`), and it is taken off the atom that was given it, which the page gives it again as it
 * wakes. That goes by whose it is and never by comparing values, since a control may hold a value written another way, or none,
 * and an atom with no label draws no control at all. A file control has nothing that HTML can say.
 */
function sayControls(root: ParentNode): void {
  const secret = new Set<Element>([...root.querySelectorAll('*')].filter(element => element.localName.includes('-') && saysSecret(element)));
  const hushed = (control: HTMLInputElement | HTMLTextAreaElement): boolean => {
    const owner = ownerOf(control);
    if (!isSecretField(control) && !saysSecret(control) && (owner === undefined || !secret.has(owner))) return false;
    if (owner !== undefined) secret.add(owner);
    control.removeAttribute('value');
    return true;
  };
  for (const input of root.querySelectorAll('input')) {
    // Whether a box is ticked is no secret, whatever its atom asks for, and its value is only what it is called.
    if (input.type === 'checkbox' || input.type === 'radio') input.toggleAttribute('checked', input.checked);
    else if (!hushed(input) && input.type !== 'file' && input.value !== '') input.setAttribute('value', input.value);
  }
  for (const area of root.querySelectorAll('textarea')) {
    // A browser drops one line break at the start of a textarea's HTML, so one that is part of the words is written twice.
    if (hushed(area)) area.textContent = '';
    else if (area.value !== '') area.textContent = area.value.replace(/^\n/, '\n\n');
  }
  for (const atom of secret) atom.removeAttribute('value');
  // Read whole before any is written, since marking one choice may change which the select has picked.
  for (const select of root.querySelectorAll('select')) {
    const picked = Array.from(select.options, option => option.selected);
    Array.from(select.options).forEach((option, index) => option.toggleAttribute('selected', picked[index] === true));
  }
}

/**
 * Draws a page on the server and gives its HTML: the page's own element with everything inside it, and a small
 * stylesheet for layout that only the browser can measure. Content is checked against the page's shape as in the browser.
 *
 * The HTML is the page as it first looks. Once the runtime is in the browser, it adopts the page's elements as they are
 * (issue 184) and takes over: actions, shared state and measuring all work from then on.
 */
export function renderPageToHtml(options: ServerPageOptions): string {
  // The server document is global for this drawing only, and each drawing numbers its ids from the start: the same page gives
  // the same HTML every time, however many are drawn in one process.
  const route = options.route ?? findPage(options.definition ?? defaultDefinition(), options)?.route ?? '/';
  return withServerDom(() => withIds(() => atRoute(route, () => draw(options))));
}

/** The address of a block's page when none is given: no page's, so no link in it is the current one. */
const BLOCK_ROUTE = '/ir-block';

/** What the ids of a block start with. No block's id has a `_`, so no two blocks share a start. */
const startOf = (id: string): string => `${id}_`;

/**
 * Draws one composition on the server and gives its HTML (0149), for a page that is the site's own, such as a post. `drawBlock` takes it
 * over in the browser. Drawn apart, at any time and in any order, blocks with ids of their own share no id and no layout rule.
 */
export function renderBlockToHtml({ partStylesheets, colorScheme, pageAddress, ...options }: ServerBlockOptions): string {
  const page = pageOptions(options.definition ?? defaultDefinition(), options);
  const whole: ServerPageOptions = { ...page, ...(partStylesheets === undefined ? {} : { partStylesheets }), ...(colorScheme === undefined ? {} : { colorScheme }) };
  return withServerDom(() => withIds(() => atRoute(pageAddress ?? BLOCK_ROUTE, () => draw(whole)), startOf(options.id)));
}

/** What the drawing under way may come to, in bytes. A drawing is one step with no wait in it, so there is only ever one. */
let mostBytes = Number.POSITIVE_INFINITY;

/** Stops a drawing once its words and settings alone are past the limit, before any HTML is written. The HTML is never smaller than those. */
function stopPast(most: number, root: Node): void {
  let bytes = 0;
  const count = (node: Node): void => {
    if (node.nodeType === 3) bytes += node.textContent?.length ?? 0;
    if (node.nodeType === 1) for (const { value } of (node as Element).attributes) bytes += value.length;
    if (bytes > most) throw Object.assign(new Error('The page is too large.'), { name: 'PageTooLarge' });
    for (const child of node.childNodes) count(child);
  };
  count(root);
}

/** A page, or a block when `block` is given: what a drawing process answers with. `most` is the most bytes it may come to: well past it, it stops. */
export function renderToHtml(options: Readonly<Record<string, unknown>>, most = Number.POSITIVE_INFINITY): string {
  mostBytes = most;
  try {
    return 'block' in options ? renderBlockToHtml(options as unknown as ServerBlockOptions) : renderPageToHtml(options as ServerPageOptions);
  } finally {
    mostBytes = Number.POSITIVE_INFINITY;
  }
}

/** One opening tag that has attributes, as a document writes it: each value in double quotes, with every double quote in it escaped. */
const TAG = /<[a-z][^\s"<>]*(?: [^\s"=<>]+="[^"]*")+>/gi;
const IN_VALUE: Readonly<Record<string, string>> = { '<': '&lt;', '>': '&gt;', '\u00a0': '&nbsp;' };

/** Puts the style last on each tag, where a browser writes one that a script set. So a page is the same bytes whichever document drew it. */
function styleLast(root: ParentNode): void {
  for (const element of root.querySelectorAll('[style]')) {
    const style = element.getAttribute('style') ?? '';
    element.removeAttribute('style');
    element.setAttribute('style', style);
  }
}

/**
 * The element as HTML, with `<` and `>` escaped in every attribute's value, as the HTML standard now asks and browsers do. Raw they
 * are still valid, but a filter such as a content system's may end the tag at the first `>`, and a block's class names have many.
 */
function written(host: Element): string {
  return host.outerHTML.replace(TAG, tag => tag.replace(/"[^"]*"/g, value => value.replace(/[<>\u00a0]/g, one => IN_VALUE[one] ?? one)));
}

function draw(options: ServerPageOptions): string {
  const host = document.createElement('div');
  document.body.append(host);
  try {
    // Nothing opens on a server: a stack of its own for this one drawing, so no drawing stays subscribed to a shared one.
    const early = earlyMarks(options.definition ?? defaultDefinition());
    withSiteAtoms(options.definition ?? defaultDefinition(), options.at === undefined ? '' : startOf(options.at), () => drawPage(host, { ...options, overlays: createOverlayStack() }, early.drew));
    // A press that only opens or closes a window is marked, for the script that answers it before the runtime does (issue 410).
    early.mark();
    // Each element the runtime made is marked, so the browser's runtime adopts it instead of drawing it again (issue 184).
    markMade(host);
    // Nothing waits to come into view on a server, whatever the process around this drawing can do: the browser adopts
    // these elements as they are and watches none of them, so one left waiting would stay unseen for good.
    for (const waiting of host.querySelectorAll('[data-ir-enter-wait]')) waiting.removeAttribute('data-ir-enter-wait');
    sayControls(host);
    if (options.at !== undefined) host.setAttribute(BLOCK, options.at);
    const css = layoutCss(host, options.at === undefined ? '' : startOf(options.at));
    // Before a part is put in a template, which nothing looks into.
    styleLast(host);
    if (options.colorScheme === 'light' || options.colorScheme === 'dark') for (const part of host.querySelectorAll('[data-ir-part=""]')) part.setAttribute('data-color-scheme', options.colorScheme);
    if (options.partStylesheets !== undefined && options.partStylesheets.length > 0) partsAsShadowRoots(host, options.partStylesheets, css);
    if (css !== '') host.prepend(Object.assign(document.createElement('style'), { textContent: css }));
    if (mostBytes !== Number.POSITIVE_INFINITY) stopPast(mostBytes, host);
    return written(host);
  } finally {
    host.remove();
  }
}
