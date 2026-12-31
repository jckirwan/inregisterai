/**
 * The controls as a page draws them, in a fake DOM (happy-dom). Run by `controls.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'SubmitEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLDialogElement', 'HTMLFormElement', 'HTMLButtonElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
(await import('../../src/index.ts')).defineBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { generate } = await import('../../../generate/src/index.ts');
const { loadDefinition } = await import('@inregister/definition');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };

const wait = (ms = 0): Promise<void> => new Promise(done => setTimeout(done, ms));
const bind = (path: string): unknown => ({ $bind: path });
const words = (label: string): object => ({ label });

/** A page drawn from nodes, inside a block that owns the local values its nodes read. */
function draw(nodes: readonly unknown[], local: Record<string, unknown> = {}, more: Record<string, unknown> = {}): { target: HTMLElement; drawn: ReturnType<typeof drawPage> } {
  const block = { name: 'under-test', level: 'block', kind: 'composition', purpose: 'Test part.', text: {}, props: {}, local, composition: [{ use: 'stack', slots: { items: nodes } }] };
  const page = { name: 'controls-test', level: 'page', kind: 'composition', route: '/controls-test', purpose: 'Test page.', frame: 'plain', composition: [{ use: 'under-test' }] };
  const definition = { ...bundle, entries: { ...bundle.entries, 'under-test': block, 'controls-test': page } } as never;
  const target = document.createElement('div');
  document.body.append(target);
  return { target, drawn: drawPage(target, { definition, page: 'controls-test', ...more }) };
}

const seen: Record<string, unknown> = {};

// A bound `pressed` follows the value after the button has turned itself over.
{
  const one = (value: string): unknown => ({ use: 'toggle-button', props: { pressed: { $bind: 'local.v', via: 'equals', args: { to: value } } }, text: words(value), on: { change: { set: { 'local.v': value } } } });
  const { target } = draw([one('a'), one('b'), { use: 'toggle-button', props: { pressed: bind('local.on') }, text: words('flag') }, { use: 'button', text: words('Off'), on: { press: { set: { 'local.on': false } } } }], {
    v: { shape: { type: 'string' }, start: 'a' },
    on: { shape: { type: 'boolean' }, start: false },
  });
  await wait();
  const [a, b, flag, off] = [...target.querySelectorAll<HTMLButtonElement>('button')] as HTMLButtonElement[];
  const shows = (): string[] => [a, b, flag].map(button => button?.getAttribute('aria-pressed') ?? '');
  const steps: string[][] = [shows()];
  for (const button of [a, a, b, b, flag, off, flag, flag]) {
    button?.click();
    await wait();
    steps.push(shows());
  }
  seen['pressed'] = steps;
}

seen['errors'] = errors;
console.log(JSON.stringify(seen));
process.exit(0);
