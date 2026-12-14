/**
 * A page is drawn once, and HTML a server drew is adopted, not drawn again (issue 184). Run in a fake DOM (happy-dom), in
 * its own process, by `adopt.test.ts`. It prints one JSON line with what it saw.
 *
 * - `firstDraw`: every page of the sample drawn into an empty element already on the page, as the site's first paint does.
 *   The DOM may only gain nodes: a node taken out while the page is first drawn is a node drawn twice.
 * - `takeover`: every page drawn on a server, its HTML put in the document as the browser would parse it, and then drawn
 *   by the runtime into the same element. The runtime adopts what is there: the same elements, and no node added or taken out.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'matchMedia', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'HTMLImageElement', 'HTMLTemplateElement', 'SVGElement', 'DocumentFragment', 'ShadowRoot'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
if (!('CSS' in globalThis)) Reflect.set(globalThis, 'CSS', { supports: () => false, escape: (text: string) => text });
if (!('IntersectionObserver' in globalThis)) Reflect.set(globalThis, 'IntersectionObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} });

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { renderPageToHtml } = await import('../../src/server/render-html.ts');
const { webBundle } = await import('../../../generate/src/web.ts');

const sample = loadDefinition(join(ROOT, 'definition'));
const built = webBundle(sample) as never as { entries: Record<string, { level?: string; route?: string }> };
const settle = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 30));

interface Seen {
  elements: number;
  sameNodes: boolean;
  added: number;
  removed: number;
  /** Where nodes were taken out, as `parent <- child`, so a failure says which block did it. */
  removedAt: string[];
  attributes: string[];
}

const describe = (node: Node): string => (node instanceof Element ? node.localName : node.nodeName);

/** Watches `root` while `step` runs, and what changed in it. */
async function watch(root: HTMLElement, step: () => void | Promise<void>): Promise<Seen> {
  const before = [...root.querySelectorAll('*')];
  const records: MutationRecord[] = [];
  const observer = new MutationObserver(found => records.push(...found));
  observer.observe(root, { subtree: true, childList: true, attributes: true });
  await step();
  await settle();
  records.push(...observer.takeRecords());
  observer.disconnect();
  const after = new Set(root.querySelectorAll('*'));
  return {
    elements: Math.max(before.length, after.size),
    sameNodes: before.every(element => after.has(element)),
    added: records.reduce((sum, record) => sum + record.addedNodes.length, 0),
    removed: records.reduce((sum, record) => sum + record.removedNodes.length, 0),
    removedAt: [...new Set(records.flatMap(record => [...record.removedNodes].map(node => `${describe(record.target)} <- ${describe(node)}`)))].sort(),
    attributes: [...new Set(records.filter(record => record.type === 'attributes').map(record => `${(record.target as Element).localName}.${record.attributeName ?? ''}`))].sort(),
  };
}

const report: { firstDraw: Record<string, Seen>; takeover: Record<string, Seen>; errors: string[] } = { firstDraw: {}, takeover: {}, errors: [] };
const error = console.error;
console.error = (...parts: unknown[]) => void report.errors.push(parts.map(String).join(' '));
const routes = [...new Set(Object.values(built.entries).map(entry => (entry.level === "page" ? entry.route : undefined)).filter((route): route is string => typeof route === 'string'))].sort();
try {
  for (const route of routes) {
    const host = document.createElement('div');
    document.body.append(host);
    report.firstDraw[route] = await watch(host, () => void drawPage(host, { definition: built as never, route }));
    host.remove();
  }
  for (const route of routes) {
    const html = renderPageToHtml({ definition: built as never, route });
    const host = document.createElement('div');
    document.body.append(host);
    // As the browser parses it: the server's page element, with everything the server drew inside it.
    host.innerHTML = html;
    const page = host.firstElementChild as HTMLElement;
    await settle();
    report.takeover[route] = await watch(page, () => void drawPage(page, { definition: built as never, route }));
    host.remove();
  }
} catch (thrown) {
  report.errors.push(String(thrown instanceof Error ? thrown.stack : thrown));
} finally {
  console.error = error;
}
console.log(JSON.stringify(report));
await window.happyDOM.close();
