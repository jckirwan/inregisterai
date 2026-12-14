/**
 * A part waits for a call whose data only a handle setting reads (#187). Run in its own process by `reach-drawn.test.ts`,
 * with the server's document. Prints one JSON line with what it saw.
 */
import '../../src/server/dom.ts';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { loadDefinition } = await import('@inregister/definition');
const { generate } = await import('../../../generate/src/index.ts');
const { drawPage } = await import('../../src/render/render-page.ts');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };

const picker = {
  name: 'size-picker',
  level: 'molecule',
  kind: 'composition',
  purpose: 'Test composition.',
  composition: [{ use: 'stack', slots: { items: [{ use: 'select', handle: 'choice', props: { field: { $bind: 'handle.choice' }, name: 'size', tap: 'compact' }, slots: { options: [] } }] } }],
};
const page = {
  name: 'reach-wait-page',
  level: 'page',
  kind: 'composition',
  route: '/reach-wait',
  purpose: 'Test page.',
  data: { sizes: { call: 'sizes.list' } },
  // Only the handle setting reads the call's data: nothing else on the use does.
  composition: [{ use: 'size-picker', reach: { choice: { tap: { $bind: 'data.sizes.tap' } } } }],
};
const definition = { ...bundle, entries: { ...bundle.entries, [picker.name]: picker, [page.name]: page } } as never;

const browser = document.createElement('div');
document.body.append(browser);
const drawn = drawPage(browser, { definition, page: 'reach-wait-page', status: { sizes: 'pending' } });
await new Promise(resolve => setTimeout(resolve, 10));
const whileWaiting = Array.from(browser.querySelectorAll('ir-select')).map(select => select.getAttribute('tap'));
drawn.loaded({ sizes: { tap: 'roomy' } }, { sizes: 'ready' });
await new Promise(resolve => setTimeout(resolve, 10));
const answered = Array.from(browser.querySelectorAll('ir-select')).map(select => select.getAttribute('tap'));

console.log(JSON.stringify({ notDrawnWhileWaiting: whileWaiting.length === 0, drawnWithTheValue: JSON.stringify(answered) === JSON.stringify(['roomy']) }));
