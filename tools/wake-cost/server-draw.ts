/** Draws the wake page as a server does, for `run.ts`. In a process of its own, since it needs the server's stand-in for a DOM. */
import '../../packages/web/src/server/dom.ts';
import { join } from 'node:path';
import { answers, PAGE, wakeDefinition } from './page.ts';

const web = join(import.meta.dir, '..', '..', 'generated', 'web');
((await import(join(web, 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { renderPageToHtml } = await import('../../packages/web/src/server/render-html.ts');
const definition = wakeDefinition((await Bun.file(join(web, 'definition.json')).json()) as never) as { entries: Record<string, { data: Record<string, { call: string }> }> };
const given = answers();
const data = Object.fromEntries(Object.entries(definition.entries[PAGE]?.data ?? {}).map(([name, { call }]) => [name, given[call]]));
await Bun.write(process.argv[2] as string, renderPageToHtml({ page: PAGE, definition, data, language: 'en' } as never));
await Bun.write(process.argv[3] as string, JSON.stringify(definition));
