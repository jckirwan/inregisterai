/**
 * Three sets on one atom (0070, #338): the shipped shadcn/ui and MUI button sets, and a third library's set that gives
 * `default`, `text` and `link` too. Each look is picked within its set's name, drawn in a fake DOM (happy-dom) and again on a
 * server. Run in its own process by `variant-sets.test.ts`. Prints one JSON line with what it saw.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition, withVariantSettings } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { renderPageToHtml } = await import('../../src/server/render-html.ts');
const { generate } = await import('../../../generate/src/index.ts');
const { check } = await import('../../../check/src/index.ts');

const shadcn = JSON.parse(readFileSync(join(ROOT, 'recipes/shadcn-button-variants/blocks/shadcn-button-variants.json'), 'utf8')) as { name: string };
const antd = {
  name: 'antd-button-variants',
  kind: 'variants',
  block: 'button',
  as: 'antd',
  purpose: 'A third set, with the natural names.',
  variants: {
    default: { settings: { emphasis: 'quiet', wash: 'muted' } },
    text: { settings: { emphasis: 'quiet', wash: 'clear' } },
    link: { settings: { emphasis: 'quiet', weight: 'bold', tone: 'action' } },
  },
};

const sample = loadDefinition(join(ROOT, 'definition'));
const sets = { ...sample.variants, [shadcn.name]: { ...shadcn, file: 'shadcn.json' }, [antd.name]: { ...antd, file: 'antd.json' } };
const entries = { ...sample.entries };
withVariantSettings(entries, sets as never);

const picked = ['antd.default', 'antd.text', 'antd.link', 'shadcn.default', 'shadcn.link', 'mui.text'];
const page = {
  name: 'variant-sets-test',
  level: 'page',
  kind: 'composition',
  route: '/variant-sets-test',
  purpose: 'Test page.',
  frame: 'plain',
  file: 'pages/variant-sets-test.json',
  composition: [{ use: 'stack', slots: { items: picked.map(variant => ({ use: 'button', props: { variant }, text: { label: { $word: 'plans.choose' } } })) } }],
};
const definition = { ...sample, variants: sets, entries: { ...entries, [page.name]: page } };
const problems = check(definition as never).map(problem => `${problem.code} ${problem.message}`);
const bundle = JSON.parse(generate(definition as never).find(file => file.path === 'web/definition.json')?.content as string) as never;

const classes = (root: ParentNode): Record<string, string> =>
  Object.fromEntries([...root.querySelectorAll('ir-button')].map((button, index) => [picked[index] ?? '', button.querySelector('button')?.getAttribute('class') ?? '']));

const target = document.createElement('div');
document.body.append(target);
drawPage(target, { definition: bundle, page: page.name, language: 'en' });
await new Promise(done => setTimeout(done, 30));

const served = document.createElement('div');
served.innerHTML = renderPageToHtml({ definition: bundle, page: page.name, language: 'en' });

console.log(JSON.stringify({ problems, browser: classes(target), server: classes(served) }));
