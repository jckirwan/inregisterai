/** Draws `wake-turns.test.ts`'s page on the "server", and writes its HTML to the file it is given. */
import '../../src/server/dom.ts';
import { join } from 'node:path';
import { FIRST, turnsPage, withTurnsPages } from './turns-page.ts';

((await import(join(import.meta.dir, '..', '..', '..', '..', 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { renderPageToHtml } = await import('../../src/server/render-html.ts');
const { definition } = await import('../../src/definition.ts');
await Bun.write(process.argv[2] ?? '', renderPageToHtml({ page: turnsPage.name, definition: withTurnsPages(definition), content: FIRST, language: 'en' }));
