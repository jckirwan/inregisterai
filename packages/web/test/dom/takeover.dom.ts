/**
 * The runtime adopts the page it drew first, and never draws it again (0053). Run in a fake DOM (happy-dom), in its own
 * process, by `takeover.test.ts`. It prints one JSON line with what it saw.
 *
 * The home page is drawn once, as the site draws its first paint. Then the page is handed, in turn: the same definition
 * again (a host that draws on every render); a copy of it as the registry sends it, equal to what is drawn; and the copy a
 * hosted registry sends, whose font and picture addresses are absolute. That last one is what made the live site's home
 * page draw twice on load: its addresses change the page's fingerprint, and the host drew the page again.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'matchMedia', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'HTMLImageElement', 'SVGElement', 'DocumentFragment'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
if (!('CSS' in globalThis)) Reflect.set(globalThis, 'CSS', { supports: () => false, escape: (text: string) => text });
if (!('IntersectionObserver' in globalThis)) Reflect.set(globalThis, 'IntersectionObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} });

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { definePage } = await import('../../src/render/page-element.ts');
const { webBundle } = await import('../../../generate/src/web.ts');

const sample = loadDefinition(join(ROOT, 'definition'));
const built = webBundle(sample) as never;
const asSent = (definition: unknown): never => JSON.parse(JSON.stringify(definition)) as never;
const hosted = asSent(webBundle(sample, { fontBase: 'https://registry.example' }));
const settle = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 30));
/**
 * Waits until a page is whole. A long one is drawn in steps (0121), until its mark has gone. What is drawn last may still look at the
 * page once in the next frame, as the way back to the top does, so that frame is let by: one asked for later runs later.
 */
async function whole(root: HTMLElement): Promise<void> {
  await settle();
  while (root.hasAttribute('data-ir-drawing')) await settle();
  await new Promise(resolve => requestAnimationFrame(resolve));
}

/** Watches a page while `step` runs: which elements it held before are still there, and what changed in the DOM. */
async function watch(root: HTMLElement, step: () => void | Promise<void>): Promise<{ sameNodes: boolean; elements: number; added: number; removed: number; attributes: string[] }> {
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
    sameNodes: before.length > 0 && before.every(element => after.has(element)),
    elements: before.length,
    added: records.reduce((sum, record) => sum + record.addedNodes.length, 0),
    removed: records.reduce((sum, record) => sum + record.removedNodes.length, 0),
    attributes: [...new Set(records.filter(record => record.type === 'attributes').map(record => `${(record.target as Element).localName}.${record.attributeName ?? ''}`))].sort(),
  };
}

const report: Record<string, unknown> = {};
const errors: string[] = [];
const error = console.error;
// `ir-page` is given no contract layer here on purpose, and says so; that is not an error of the runtime.
console.error = (...parts: unknown[]) => {
  const line = parts.map(String).join(' ');
  if (!line.includes('was given no contract layer')) errors.push(line);
};
try {
  // As a host draws: the first paint, then the same page handed over again.
  const host = document.createElement('div');
  document.body.append(host);
  drawPage(host, { definition: built, route: '/' });
  await whole(host);
  report['drawnAgain'] = await watch(host, () => void drawPage(host, { definition: built, route: '/' }));
  report['equalMessage'] = await watch(host, () => void drawPage(host, { definition: asSent(built), route: '/' }));
  report['hostedMessage'] = await watch(host, () => void drawPage(host, { definition: hosted, route: '/' }));

  // As `ir-page` takes it: the definition property set to an equal copy, then to the hosted registry's copy.
  // The host's drawing leaves first: one page is drawn once, and its handles make ids unique to it (0053).
  host.remove();
  definePage();
  const page = document.createElement('ir-page') as HTMLElement & { definition: unknown };
  page.definition = built;
  page.setAttribute('route', '/');
  document.body.append(page);
  await whole(page);
  report['irPageEqual'] = await watch(page, () => {
    page.definition = asSent(built);
  });
  report['irPageHosted'] = await watch(page, () => {
    page.definition = hosted;
  });
} catch (thrown) {
  errors.push(String(thrown instanceof Error ? thrown.stack : thrown));
} finally {
  console.error = error;
}
console.log(JSON.stringify({ ...report, errors }));
await window.happyDOM.close();
