/**
 * A page a server drew with elements inside a layer's child (issue 449), taken over in a fake DOM (happy-dom). Run in its own
 * process by `layer-adopt.test.ts`. It prints one JSON line of what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'MutationObserver', 'customElements', 'getComputedStyle', 'matchMedia', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
const { generate } = await import('../../../generate/src/index.ts');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { pagePlace } = await import('../../src/render/places.ts');
const { renderPageToHtml } = await import('../../src/server/render-html.ts');

const bundle = JSON.parse((generate(loadDefinition(join(ROOT, 'definition'))).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as { entries: Record<string, object> };
const text = (word: string): object => ({ use: 'text', text: { text: { $word: word } } });
const page = (name: string, composition: object[], slots?: string[]): object => ({ name, level: 'page', kind: 'composition', route: `/${name}`, purpose: 'A page.', frame: 'plain', ...(slots === undefined ? {} : { slots }), composition });
const nested = page('nested-page', [
  { use: 'layer', slots: { fill: [{ use: 'stack', slots: { items: [text('one'), { use: 'stack', slots: { items: [text('two')] } }] } }], 'bottom-end': [text('three')] } },
]);
const outlet = page('outlet-page', [{ use: 'layer', slots: { fill: [{ outlet: 'content' }], top: [text('one')] } }], ['content']);
const definition = { ...bundle, words: { en: { one: 'One', two: 'Two', three: 'Three' } }, entries: { ...bundle.entries, 'nested-page': nested, 'outlet-page': outlet } } as never;
const tick = (): Promise<unknown> => new Promise(done => setTimeout(done, 20));
const out: Record<string, unknown> = {};

/** The page as a server sends it, on the page and awake, with nothing drawn over it yet. */
const served = async (route: string): Promise<HTMLElement> => {
  const parsed = document.createElement('template');
  parsed.innerHTML = renderPageToHtml({ definition, route });
  const host = document.createElement('div');
  document.body.append(host);
  host.append(parsed.content);
  await tick();
  return host.firstElementChild as HTMLElement;
};

{
  const target = await served('/nested-page');
  const before = [...target.querySelectorAll('*')];
  const records: MutationRecord[] = [];
  const watch = new MutationObserver(found => records.push(...found));
  watch.observe(target, { subtree: true, childList: true });
  drawPage(target, { definition, route: '/nested-page' });
  await tick();
  records.push(...watch.takeRecords());
  watch.disconnect();
  const after = [...target.querySelectorAll('*')];
  out['nested'] = {
    words: [...target.querySelectorAll('ir-layer ir-text')].map(one => one.textContent),
    sameNodes: before.length === after.length && before.every((one, at) => one === after[at]),
    added: records.reduce((sum, one) => sum + one.addedNodes.length, 0),
    removed: records.reduce((sum, one) => sum + one.removedNodes.length, 0),
  };
}

{
  // The site's own place straight inside a layer keeps its name, so the site finds it before the page is drawn over.
  const target = await served('/outlet-page');
  const place = target.querySelector('[data-ir-place="content"]');
  const asked = pagePlace(target, 'content');
  drawPage(target, { definition, route: '/outlet-page' });
  await tick();
  out['outlet'] = { named: place !== null, found: asked === place, kept: target.contains(asked), places: target.querySelectorAll('[data-ir-place]').length };
}

console.log(JSON.stringify(out));
process.exit(0);
