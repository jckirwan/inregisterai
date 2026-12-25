/**
 * A shell drawn once, with one place the site fills (0106), in a real DOM (happy-dom). Run in its own process by
 * `places.test.ts`. It prints one JSON line of what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
const { check } = await import(join(ROOT, 'packages', 'check', 'src', 'index.ts'));
const { generate } = await import(join(ROOT, 'packages', 'generate', 'src', 'index.ts'));
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { definePage } = await import('../../src/render/page-element.ts');
const { markMade } = await import('../../src/render/adopt.ts');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find((file: { path: string }) => file.path === 'web/definition.json')?.content as string) ?? '{}') as { entries: Record<string, object> };
const heading = (path: string): object => ({ use: 'heading', props: { rank: 2 }, text: { text: { $bind: path } } });
const shell = { name: 'shell-page', level: 'page', kind: 'composition', route: '/shell', purpose: 'A shell.', slots: ['content'], composition: [{ use: 'frame-block', slots: { main: [heading('state.s.title'), { outlet: 'content' }] } }] };
/** The frame the shell is made of: a block, with one slot filled by the page and one left empty, which is no place. */
const frameBlock = { name: 'frame-block', level: 'block', kind: 'composition', purpose: 'A frame.', slots: ['main', 'aside'], composition: [{ use: 'stack', slots: { items: [{ outlet: 'main' }, { outlet: 'aside' }] } }] };
const inner = (name: string, title: string): object => ({ name, level: 'page', kind: 'composition', route: `/${name}`, purpose: 'A page.', frame: 'plain', composition: [{ use: 'text-field', props: { field: 'typed', name: 'typed' }, text: { label: { $word: title } } }, { use: 'text', text: { text: { $word: title } } }] });
const words = { en: { one: 'First page', two: 'Second page' } };
const definition = { ...bundle, words, entries: { ...bundle.entries, 'frame-block': frameBlock, 'shell-page': shell, 'one-page': inner('one-page', 'one'), 'two-page': inner('two-page', 'two') } } as never;
const state = (title: string): never => ({ s: { title } }) as never;
const tick = (): Promise<unknown> => new Promise(done => setTimeout(done, 10));
const out: Record<string, unknown> = {};

definePage();
const element = (page: string): HTMLElement & { definition: unknown; data: unknown; place(name: string): HTMLElement } => {
  const made = document.createElement('ir-page') as HTMLElement & { definition: unknown; data: unknown; place(name: string): HTMLElement };
  made.definition = definition;
  made.data = {};
  made.setAttribute('page', page);
  return made;
};
const frame = element('shell-page');
// Asked for before the shell is drawn: the drawer puts this same element where the outlet is.
const early = frame.place('content');
const page = element('one-page');
early.append(page);
document.body.append(frame);
await tick();
const place = frame.querySelector<HTMLElement>('[data-ir-place="content"]');
out['one'] = [place === early, frame.place('content') === early, place?.parentElement?.localName, page.textContent?.includes('First page'), frame.querySelectorAll('[data-ir-place]').length];

// What a person typed and where focus is stay as the page inside changes, and as the shell is drawn in another language.
const heading0 = frame.querySelector('ir-heading');
page.setAttribute('page', 'two-page');
await tick();
const input = page.querySelector('input')!;
input.value = 'kept';
input.focus();
frame.setAttribute('lang', 'fr');
await tick();
out['two'] = [frame.querySelector('ir-heading') === heading0, frame.place('content').firstElementChild === page, page.textContent?.includes('Second page'), input.value, document.activeElement === input];
frame.remove();

// The site's own content, and a change of shared state in the shell.
const host = document.createElement('div');
document.body.append(host);
const { pagePlace } = await import('../../src/render/places.ts');
const drawn = drawPage(host, { definition, page: 'shell-page', state: state('before') });
const own = document.createElement('p');
own.textContent = 'the site’s own';
pagePlace(host, 'content').append(own);
drawn.update(state('after'));
drawPage(host, { definition, page: 'shell-page', state: state('again') });
out['own'] = [host.textContent?.includes('again'), pagePlace(host, 'content').firstChild === own, own.isConnected];

// A server's page: the place is there, empty, or with what the server put in it, and taking over keeps both.
const server = document.createElement('div');
drawPage(server, { definition, page: 'shell-page', state: state('served') });
markMade(server);
const html = server.innerHTML;
out['served'] = [html.includes('data-ir-place="content"'), server.querySelector('[data-ir-place]')?.childNodes.length];
const taken = document.createElement('div');
taken.setAttribute('data-ir-page', 'shell-page');
taken.innerHTML = html.replace(/(<div data-ir-place="content"[^>]*>)/, '$1<p data-ir-made="0">from the server</p>');
document.body.append(taken);
const kept = [taken.querySelector('ir-heading'), taken.querySelector('[data-ir-place]'), taken.querySelector('p')];
drawPage(taken, { definition, page: 'shell-page', state: state('served') });
out['adopted'] = [taken.querySelector('ir-heading') === kept[0], pagePlace(taken, 'content') === kept[1], taken.querySelector('p') === kept[2]];

// The check says nothing of a page with one place.
const problems = check({ ...sample, entries: { ...sample.entries, 'frame-block': frameBlock, 'shell-page': shell } }) as { code: string; message: string }[];
out['check'] = problems.filter(one => one.message.includes('shell-page')).map(one => one.code);

console.log(JSON.stringify(out));
process.exit(0);
