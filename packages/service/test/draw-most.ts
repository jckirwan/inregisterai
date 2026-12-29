/** Draws one block with and without a limit, and counts how often the HTML was written out. Run by `draw-service.test.ts`, in a process of its own. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import '../../web/src/server/dom.ts';

const generated = join(import.meta.dir, '..', '..', '..', 'generated', 'web');
((await import(join(generated, 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { renderToHtml } = await import('../../web/src/server/render-html.ts');

const probe = document.createElement('div');
let owner = Object.getPrototypeOf(probe) as object;
while (Object.getOwnPropertyDescriptor(owner, 'outerHTML') === undefined) owner = Object.getPrototypeOf(owner) as object;
const own = Object.getOwnPropertyDescriptor(owner, 'outerHTML') as PropertyDescriptor;
let written = 0;
Object.defineProperty(owner, 'outerHTML', { ...own, get(this: Element) { if (this.parentElement === document.body) written += 1; return own.get?.call(this) as string; } });

const definition = JSON.parse(readFileSync(join(generated, 'definition.json'), 'utf8')) as object;
const options = { definition, block: 'plan-card', id: 'a', props: { plan: { id: 'a', name: 'x'.repeat(50_000), features: [] } }, text: { chooseLabel: 'Choose' } };
const html = renderToHtml(options);
const same = renderToHtml(options, Buffer.byteLength(html)) === html;
let refused = false;
try {
  renderToHtml(options, 40_000);
} catch {
  refused = true;
}
console.log(JSON.stringify({ whole: html.length > 50_000, same, written, refused }));
process.exit(0);
