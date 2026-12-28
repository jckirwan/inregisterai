/** Draws every page of the sample on the "server", for `first-styles.test.ts`. Writes each page's HTML as JSON to the file it is given: a pipe may cut this much text short. */
import '../../src/server/dom.ts';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { loadDefinition } = await import('@inregister/definition');
const { generate } = await import('../../../generate/src/index.ts');
const { renderPageToHtml } = await import('../../src/server/render-html.ts');

console.error = () => undefined;
const definition = JSON.parse(generate(loadDefinition(join(ROOT, 'definition'))).find(file => file.path === 'web/definition.json')?.content as string) as { entries: Record<string, { level: string }> };
const pages = Object.entries(definition.entries).filter(([, card]) => card.level === 'page').map(([name]) => name);
await Bun.write(process.argv[2] ?? '', JSON.stringify(Object.fromEntries(pages.map(page => [page, renderPageToHtml({ page, definition, language: 'en' } as never)]))));
