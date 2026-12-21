/**
 * A variant on a composition (0063, issue 267): the variant sets the composition's own settings, and its parts read them by
 * binding, as a coded atom reads its own. What the use sets itself wins. Drawn by the live runtime in a fake DOM (happy-dom).
 * Run in its own process by `composition-variant.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLImageElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { useDefinition } = await import('../../src/defaults.ts');
const { definition: bundle } = await import('../../src/definition.ts');

// A composition whose own setting takes a step of the space scale, and hands it to the stack it is made of.
const pair = {
  name: 'test-pair',
  level: 'block',
  kind: 'composition',
  purpose: 'Two words side by side.',
  props: { type: 'object', properties: { gap: { scale: 'space', enum: [0, 1, 2, 3, 4, 5, 6, 7, 8] } } },
  composition: [{ use: 'stack', props: { gap: { $bind: 'props.gap', via: 'or', args: { else: 2 } } }, slots: { items: [{ use: 'text', text: { text: 'One' } }, { use: 'text', text: { text: 'Two' } }] } }],
};
const use = (props: Record<string, unknown>): object => ({ use: 'test-pair', props });
const page = {
  name: 'variant-test',
  level: 'page',
  kind: 'composition',
  route: '/variant-test',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [use({}), use({ variant: 'roomy' }), use({ variant: 'roomy', gap: 1 }), use({ variant: 'unknown' }), { use: 'badge', props: { variant: 'quiet' }, text: { label: 'Coded' } }],
};
const definition = {
  ...bundle,
  entries: { ...bundle.entries, [pair.name]: pair, [page.name]: page },
  variants: { ...(bundle.variants ?? {}), 'test-pair': { roomy: { gap: 6 } }, badge: { quiet: { wash: 'muted' } } },
};
useDefinition(definition as never);
const target = document.createElement('div');
document.body.append(target);
drawPage(target, { definition: definition as never, page: page.name, language: 'en' });
await new Promise(done => setTimeout(done, 30));

const gaps = [...target.querySelectorAll('ir-stack')].map(stack => stack.getAttribute('gap'));
const wash = target.querySelector('ir-badge')?.getAttribute('wash') ?? null;
console.log(JSON.stringify({ gaps, wash, errors }));
