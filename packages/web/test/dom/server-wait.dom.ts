/**
 * A page drawn on a server whose process can tell what is in view, as a site's own build may. Run in its own process by
 * `server.test.ts`. Prints one JSON line with what it saw.
 */
import '../../src/server/dom.ts';
import { join } from 'node:path';

// The process around the drawing has this, as a build that draws a React app in a DOM of its own does.
Reflect.set(globalThis, 'IntersectionObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} });

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { renderPageToHtml } = await import('../../src/server/render-html.ts');
const { generate } = await import('../../../generate/src/index.ts');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse(generate(sample).find(file => file.path === 'web/definition.json')?.content as string ?? '{}') as Record<string, unknown>;
const html = renderPageToHtml({ definition: bundle as never, page: 'atoms-page' });
console.log(JSON.stringify({ entering: (html.match(/ data-ir-enter="/g) ?? []).length > 0, waiting: (html.match(/data-ir-enter-wait/g) ?? []).length }));
