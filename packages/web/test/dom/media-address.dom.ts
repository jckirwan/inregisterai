/** What `avatar`, `video` and `audio` do with each kind of address, drawn as a server draws a page. Run by `media-address.test.ts`. It prints one JSON line. */
import { join } from 'node:path';
import '../../src/server/dom.ts';

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { renderBlockToHtml } = await import('../../src/server/render-html.ts');
const bundle = (await Bun.file(join(ROOT, 'generated', 'web', 'definition.json')).json()) as { entries: Record<string, unknown>; manifest: object };

const props = { type: 'object', properties: Object.fromEntries(['src', 'poster', 'captions'].map(name => [name, { type: 'string' }])) };
const bound = (...names: string[]): object => Object.fromEntries(names.map(name => [name, { $bind: `props.${name}` }]));
const blocks = {
  'has-avatar': [{ use: 'avatar', props: bound('src'), text: { name: 'Ada', initials: 'AL' } }],
  'has-video': [{ use: 'video', props: bound('src', 'poster', 'captions'), text: { label: 'Demo' } }],
  'has-audio': [{ use: 'audio', props: bound('src'), text: { label: 'Demo' } }],
};
const definition = {
  ...bundle,
  manifest: { ...bundle.manifest, pictureHosts: ['pictures.example.com'] },
  entries: { ...bundle.entries, ...Object.fromEntries(Object.entries(blocks).map(([name, composition]) => [name, { name, level: 'block', kind: 'composition', purpose: 'Test.', props, composition }])) },
};

const said: string[] = [];
console.warn = (...words: unknown[]) => void said.push(words.join(' '));
const asked = JSON.parse(process.argv[2] ?? '[]') as { block: string; props: Record<string, string> }[];
const drawn = asked.map(({ block, props: given }) => {
  const before = said.length;
  const html = renderBlockToHtml({ definition, block, id: 'a', props: given } as never);
  const host = document.createElement('div');
  host.innerHTML = html;
  // Only what a browser would fetch: the native elements, not the atoms' own settings.
  const addresses = [...host.querySelectorAll('img, video, audio, track')].flatMap(element => ['src', 'poster'].flatMap(name => (element.hasAttribute(name) ? [`${element.localName} ${name} ${element.getAttribute(name)}`] : [])));
  return { addresses, words: host.textContent?.trim() ?? '', warned: said.length > before };
});
console.log(JSON.stringify(drawn));
process.exit(0);
