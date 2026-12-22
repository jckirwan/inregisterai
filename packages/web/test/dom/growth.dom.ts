/**
 * How much a draw may make (0084). Compositions that each double the setting they are handed, drawn on the "server". Run in its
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
const bundle = JSON.parse((generate(loadDefinition(join(ROOT, 'definition'))).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown>; words: Record<string, Record<string, unknown>> };
const W = { $bind: 'props.w' };
/** Handed on as a setting, through a helper, or as words, through a word with a blank in it twice. */
const ways: Record<string, { on: 'props' | 'text'; twice: unknown }> = {
  join: { on: 'props', twice: { $bind: 'props.w', via: 'join', args: { with: W } } },
  word: { on: 'text', twice: { $word: 'test.twice', values: { w: { $bind: 'text.w' } } } },
};
const said: string[] = [];
console.error = (...parts: unknown[]) => void said.push(parts.map(String).join(' '));

const seen: Record<string, unknown> = {};
for (const [way, { on, twice }] of Object.entries(ways)) {
  const block = (at: number): unknown => ({ name: `grow-${at}`, level: 'block', kind: 'composition', purpose: 'Test composition.', ...(on === 'props' ? { props: { type: 'object', properties: { w: { type: 'string' } } } } : { text: { w: { shape: 'plain', required: true } } }), composition: [at === 0 ? { use: 'text', text: { text: { $bind: `${on}.w` } } } : { use: `grow-${at - 1}`, [on]: { w: twice } }] });
  const page = { name: 'grow-page', level: 'page', kind: 'composition', route: '/grow', purpose: 'Test page.', content: { key: 'grow', handedIn: true, shape: { type: 'object', properties: { w: { type: 'string' } } } }, composition: [{ use: 'heading', props: { rank: 1 }, text: { text: { $bind: 'content.w' } } }, { use: `grow-${levels}`, [on]: { w: { $bind: 'content.w' } } }] };
  const definition = { ...bundle, words: { ...bundle.words, en: { ...bundle.words['en'], 'test.twice': '{w} {w}' } }, entries: { ...bundle.entries, ...Object.fromEntries(Array.from({ length: levels + 1 }, (_, at) => [`grow-${at}`, block(at)])), 'grow-page': page } };
  const started = performance.now();
  const html = renderPageToHtml({ page: 'grow-page', definition, content: { w: 'private' }, language: 'en' } as never);
  seen[way] = { letters: html.length, took: Math.round(performance.now() - started), heading: />\s*private\s*</.test(html) };
}
console.log(JSON.stringify({ seen, said }));
