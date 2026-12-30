/**
 * Run in a process of its own by `draw-service.test.ts`. Given a definition, the options of some pages and the HTML the
 * drawing service answered for each, it prints one JSON line: what the release's drawer gives for the same options, and what
 * changed on the page when the runtime took that HTML over in a browser-like document.
 */
import '../../web/src/server/dom.ts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

((await import(join(import.meta.dir, '..', '..', '..', 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { renderToHtml } = await import('../../web/src/server/render-html.ts');
const { drawPage } = await import('../../web/src/render/render-page.ts');
const { drawBlock } = await import('../../web/src/render/draw-block.ts');

const { definition, asked } = JSON.parse(readFileSync(process.argv[2] ?? '', 'utf8')) as { definition: object; asked: { options: Record<string, unknown>; html: string }[] };
const Observer = Reflect.get(window, 'MutationObserver') as typeof MutationObserver;
const seen = [];
for (const { options, html } of asked) {
  const direct = renderToHtml({ ...options, definition });
  const host = document.createElement('div');
  host.innerHTML = html;
  document.body.append(host);
  await new Promise(resolve => setTimeout(resolve, 30));
  const page = host.lastElementChild as HTMLElement;
  // The server's own stylesheet, at the top of a page with columns it could not measure, is the one element that goes (issue 523).
  const sheet = page.querySelector(':scope > style');
  const before = [...page.querySelectorAll('*')].filter(element => element !== sheet);
  const records: MutationRecord[] = [];
  const observer = new Observer(found => void records.push(...found));
  observer.observe(page, { subtree: true, childList: true });
  if ('block' in options) drawBlock(page, { ...options, definition } as never);
  else drawPage(page, { ...options, definition } as never);
  await new Promise(resolve => setTimeout(resolve, 30));
  records.push(...observer.takeRecords());
  observer.disconnect();
  const after = new Set(page.querySelectorAll('*'));
  seen.push({ direct, elements: before.length, kept: before.every(element => after.has(element)), changed: records.filter(({ addedNodes, removedNodes }) => addedNodes.length > 0 || removedNodes.length !== 1 || removedNodes[0] !== sheet).length, scripts: page.querySelectorAll('script').length });
  host.remove();
}
console.log(JSON.stringify(seen));
process.exit(0);
