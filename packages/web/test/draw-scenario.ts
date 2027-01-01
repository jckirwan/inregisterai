/**
 * A page is drawn once, and HTML a server drew is adopted, not drawn again (issue 184). It does not assert: two runners do.
 * `dom/adopt.dom.ts` runs it in a fake DOM for `bun test`, and `tools/frameworks/run.ts` runs it in a real browser, where a
 * block's `connectedCallback` runs when a browser runs it, and moving a node takes it out of the page and puts it back.
 *
 * For every page of the definition handed in:
 * - `firstDraw`: drawn into an empty element already on the page, as a site's first paint is. The page may only gain nodes:
 *   a node taken out while the page is first drawn was drawn twice.
 * - `upgrade`: drawn on a server (`renderPageToHtml`), and its HTML put on the page as a browser parses it, in a template, so
 *   its blocks are made only when it goes on the page. That adds one node, the page's own element, and takes none out.
 * - `takeover`: the runtime then draws the page into that element. It adopts what is there: the same elements, no node added,
 *   and none taken out but the server's own stylesheet.
 */
import { drawPage } from '../src/render/render-page.ts';
import { renderPageToHtml } from '../src/server/render-html.ts';
import type { DrawReport, Seen } from './draw-expected.ts';

export type { DrawReport, Seen } from './draw-expected.ts';
export { DRAW_EXPECTED, judgeDraw } from './draw-expected.ts';

const settle = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 30));
const name = (node: Node): string => (node instanceof Element ? node.localName : node.nodeName.toLowerCase());

/** The block a node is in: the nearest element, from the node up, whose name starts with `ir-`. */
function blockOf(node: Node): string {
  for (let at: Node | null = node; at !== null; at = at.parentNode) if (at instanceof Element && at.localName.startsWith('ir-')) return at.localName;
  return name(node);
}

/** What a plot puts in its box to read the width of a line, and takes out in the same turn: it shows nothing. */
const probe = (node: Node): boolean => node instanceof HTMLElement && node.dataset['irProbe'] !== undefined;
/** A plot's drawing, or a part of it. It is made at the size of its box, which a server does not know, so the browser puts its own in its place. */
const ofDrawing = (node: Node, target: Node): boolean => target instanceof Element && target.parentElement?.localName === 'ir-plot' && name(node) === 'svg';

/** Watches `root` while `step` runs, and says what changed in it. */
async function watch(root: Element, step: () => void, served = false): Promise<Seen> {
  const before = [...root.querySelectorAll('*')].filter(element => (element.localName !== 'style' || element.parentElement !== root) && !(served && element.closest('ir-plot > [role=application] > svg') !== null));
  const seen: MutationRecord[] = [];
  const observer = new MutationObserver(found => seen.push(...found));
  observer.observe(root, { subtree: true, childList: true, attributes: true });
  step();
  await settle();
  seen.push(...observer.takeRecords());
  observer.disconnect();
  const drawn = seen.filter(record => record.type !== 'childList' || ![...record.addedNodes, ...record.removedNodes].every(probe));
  const records = drawn.filter(record => !served || record.type !== 'childList' || ![...record.addedNodes, ...record.removedNodes].every(node => ofDrawing(node, record.target)));
  const after = new Set(root.querySelectorAll('*'));
  return {
    elements: Math.max(before.length, after.size),
    sameNodes: before.every(element => after.has(element)),
    added: records.reduce((sum, record) => sum + record.addedNodes.length, 0),
    removed: records.reduce((sum, record) => sum + record.removedNodes.length, 0),
    removedAt: [...new Set(records.flatMap(record => [...record.removedNodes].map(node => `${name(record.target)} < ${name(node)}`)))].sort(),
    removedIn: [...new Set(records.flatMap(record => (record.removedNodes.length === 0 ? [] : [blockOf(record.target)])))].sort(),
    addedAt: [...new Set(records.flatMap(record => [...record.addedNodes].map(node => `${name(record.target)} > ${name(node)}`)))].sort(),
    attributes: [...new Set(records.filter(record => record.type === 'attributes').map(record => `${name(record.target)}.${record.attributeName ?? ''}`))].sort(),
  };
}

/** The routes of every page in the definition. */
function routesOf(bundle: { readonly entries: Readonly<Record<string, unknown>> }): string[] {
  const routes = Object.values(bundle.entries).map(entry => {
    const card = entry as { level?: unknown; route?: unknown };
    return card.level === 'page' && typeof card.route === 'string' ? card.route : undefined;
  });
  return [...new Set(routes.filter((route): route is string => route !== undefined))].sort();
}

export async function run(bundle: Readonly<Record<string, unknown>> & { readonly entries: Readonly<Record<string, unknown>> }): Promise<DrawReport> {
  const report: DrawReport = { firstDraw: {}, upgrade: {}, takeover: {}, errors: [] };
  const definition = bundle as never;
  const error = console.error;
  console.error = (...parts: unknown[]) => void report.errors.push(parts.map(String).join(' '));
  try {
    for (const route of routesOf(bundle)) {
      const host = document.createElement('div');
      document.body.append(host);
      report.firstDraw[route] = await watch(host, () => void drawPage(host, { definition, route }));
      host.remove();

      const html = renderPageToHtml({ definition, route });
      const parsed = document.createElement('template');
      parsed.innerHTML = html;
      const server = document.createElement('div');
      document.body.append(server);
      report.upgrade[route] = await watch(server, () => server.append(parsed.content));
      const page = server.firstElementChild;
      if (page instanceof HTMLElement) report.takeover[route] = await watch(page, () => void drawPage(page, { definition, route }), true);
      server.remove();
    }
  } catch (thrown) {
    report.errors.push(String(thrown instanceof Error ? thrown.stack : thrown));
  } finally {
    console.error = error;
  }
  return report;
}
