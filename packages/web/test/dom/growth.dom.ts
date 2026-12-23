/**
 * How much one value may make (0084). Compositions that each double the setting they are handed, through a site's own helper, drawn on the "server". Run in its
 * own process by `site-helpers-browser.test.ts`, with how many there are; prints one JSON line with what came out.
 */
import '../../src/server/dom.ts';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { loadDefinition } = await import('@inregister/definition');
const { generate } = await import('../../../generate/src/index.ts');
const { renderPageToHtml } = await import('../../src/server/render-html.ts');

const levels = Number(process.argv[2]);
const bundle = JSON.parse((generate(loadDefinition(join(ROOT, 'definition'))).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };
const twice = { purpose: 'Test helper.', value: { type: 'string' }, returns: { type: 'string' }, steps: { one: { $bind: 'value', via: 'join', args: { with: { $bind: 'value' } } } }, gives: { $bind: 'steps.one' }, cases: [] };
const said: string[] = [];
console.error = (...parts: unknown[]) => void said.push(parts.map(String).join(' '));

const props = { type: 'object', properties: { w: { type: 'string' } } };
const block = (at: number): unknown => ({ name: `grow-${at}`, level: 'block', kind: 'composition', purpose: 'Test composition.', props, composition: [at === 0 ? { use: 'text', text: { text: { $bind: 'props.w' } } } : { use: `grow-${at - 1}`, props: { w: { $bind: 'props.w', via: 'grow.twice' } } }] });
const text = (value: unknown): unknown => ({ use: 'text', text: { text: value } });
// After what grows: a value through the same helper, and one through the product's.
const page = { name: 'grow-page', level: 'page', kind: 'composition', route: '/grow', purpose: 'Test page.', content: { key: 'grow', handedIn: true, shape: { type: 'object', properties: { w: { type: 'string' }, last: { type: 'string' } } } }, composition: [{ use: 'heading', props: { rank: 1 }, text: { text: { $bind: 'content.w' } } }, { use: `grow-${levels}`, props: { w: { $bind: 'content.w' } } }, text({ $bind: 'content.last', via: 'grow.twice' }), text({ $bind: 'content.last', via: 'join', args: { with: 'end' } })] };
const definition = { ...bundle, helpers: { ...(bundle['helpers'] as object), 'grow.twice': twice }, entries: { ...bundle.entries, ...Object.fromEntries(Array.from({ length: levels + 1 }, (_, at) => [`grow-${at}`, block(at)])), 'grow-page': page } };
const html = renderPageToHtml({ page: 'grow-page', definition, content: { w: 'private', last: 'fine' }, language: 'en' } as never);
console.log(JSON.stringify({ letters: html.length, after: html.includes('fine fine') && html.includes('fine end'), said }));
