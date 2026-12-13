/**
 * Print marks (0032), drawn on a server. Run in its own process by `print.test.ts`. Prints one JSON line with what it saw.
 */
import '../../src/server/dom.ts';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { renderPageToHtml } = await import('../../src/server/render-html.ts');
const { generate } = await import('../../../generate/src/index.ts');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse(generate(sample).find(file => file.path === 'web/definition.json')?.content as string ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };
const words = (text: string): unknown => ({ use: 'text', text: { text: { $bind: `content.${text}` } } });
// A composition whose card says it is hidden in print: it has no element of its own, so what it draws carries the mark.
const note = { name: 'screen-note', level: 'molecule', kind: 'composition', purpose: 'Test.', print: 'hidden', composition: [{ use: 'divider' }] };
const page = {
  name: 'print-page',
  level: 'page',
  kind: 'composition',
  route: '/print',
  purpose: 'Test page.',
  content: { key: 'print', handedIn: true, shape: { type: 'object', properties: { body: { type: 'string' }, phone: { type: 'string' }, panel: { type: 'string' } }, required: ['body', 'phone', 'panel'] } },
  composition: [
    { ...(words('body') as object), print: 'hide' },
    { ...(words('phone') as object), print: 'only' },
    {
      use: 'drawer',
      print: 'show',
      text: { title: { $bind: 'content.panel' }, closelabel: { $bind: 'content.panel' } },
      slots: { body: [words('body')] },
    },
    { use: 'divider' },
    { use: 'screen-note' },
    { use: 'screen-note', print: 'show' },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, [page.name]: page, [note.name]: note } };
const html = renderPageToHtml({ definition: definition as never, page: 'print-page', content: { body: 'The page', phone: 'Call 555 0100', panel: 'Resume' } });
await new Promise(resolve => setTimeout(resolve, 10));

const marks = [...html.matchAll(/<(ir-[a-z-]+|hr)[^>]*?data-ir-print="([a-z]+)"/g)].map(match => `${match[1]}:${match[2]}`);
console.log(
  JSON.stringify({
    marks,
    phoneDrawn: html.includes('Call 555 0100'),
    plainDividerUnmarked: /<ir-divider(?![^>]*data-ir-print)[^>]*>/.test(html),
  }),
);
