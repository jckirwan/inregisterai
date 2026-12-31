/**
 * The second round of fields and choices (0214): a required and a disabled drawn list, a note for the choice in focus, a hue
 * ring, gradient stops, a round field, a toned slider and a weighted toggle. Drawn in a fake DOM (happy-dom), in its own
 * process, by `forms-second-round.test.ts`. Prints one JSON line.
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

const option = (value: string) => ({ option: { value, label: value } });
const list = (props: Record<string, unknown>) => ({ stack: { gap: 0, behaviours: [{ 'pick-option': { labelledby: '@handle.name', ...props } }, { 'roving-focus': { orientation: 'vertical' } }], children: [option('a'), option('b')] } });
const page = {
  name: 'forms-test',
  level: 'page',
  kind: 'composition',
  route: '/forms-test',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    { text: { text: 'Pick', handle: 'name' } },
    { form: { body: [list({ required: true, invalid: 'Pick one' })] } },
    list({ disabled: true, reason: 'Closed' }),
    { row: { behaviours: ['tell-pointed'], 'on point': { action: 'point' }, children: [{ radio: { name: 'n', value: '1', label: 'One' } }] } },
  ],
};
const { expandCardComposition } = await import('../../../definition/src/shorthand.ts');
const definition = { ...bundle, entries: { ...bundle.entries, [page.name]: expandCardComposition(page as never, bundle.entries as never, []) } };
useDefinition(definition as never);
const target = document.createElement('div');
document.body.append(target);
const points: unknown[] = [];
drawPage(target, { definition: definition as never, page: page.name, language: 'en', onAction: ({ args }: { args?: unknown }) => void points.push(args) });
const tick = (): Promise<void> => new Promise(done => setTimeout(done, 30));
await tick();

const made = (name: string, attributes: Record<string, string>): HTMLElement => {
  const element = document.createElement(name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  document.body.append(element);
  return element;
};
const press = (element: Element | null | undefined, key: string): void => void element?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

const form = target.querySelector('form') as HTMLFormElement;
const before = form.checkValidity();
await tick();
const said = form.querySelector('[role="alert"]')?.textContent ?? '';
(form.querySelector('ir-option') as HTMLElement).click();
await tick();
const required = { before, said, after: form.checkValidity(), cleared: form.querySelector('[role="alert"]') === null };

const off = [...target.querySelectorAll('[role="listbox"]')][1];
(off?.querySelector('ir-option') as HTMLElement | null)?.click();
await tick();
const disabled = { says: off?.getAttribute('aria-disabled'), chosen: off?.querySelector('[aria-selected="true"]') !== null, reason: target.textContent?.includes('Closed') ?? false };

(target.querySelector('input[type="radio"]') as HTMLInputElement).dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
await tick();

const panel = made('ir-colour-panel', { parts: '["wheel"]', huelabel: 'Hue', value: '#ff0000' });
await tick();
const ring = panel.querySelector('[role="slider"]');
press(ring, 'ArrowRight');
const wheel = { now: ring?.getAttribute('aria-valuenow') };

const gradient = made('ir-gradient-field', { label: 'G', stoplabel: 'Stop', addlabel: 'Add', removelabel: 'Remove', name: 'g' });
await tick();
const sliders = (): number => gradient.querySelectorAll('input[type="range"]').length;
const sent = (): string => (gradient.querySelector('input[type="hidden"]') as HTMLInputElement).value;
const started = [sliders(), sent()];
([...gradient.querySelectorAll('button')].find(one => one.textContent === 'Add') as HTMLButtonElement).click();
const added = [sliders(), sent()];
(gradient.querySelector('button[aria-label="Remove Stop 3"]') as HTMLButtonElement).click();
const removed = [sliders(), (gradient.querySelector('button[aria-label="Remove Stop 1"]') as HTMLButtonElement).hidden];

const field = made('ir-text-field', { label: 'Search', round: 'round' });
const slider = made('ir-slider', { name: 's', field: 's', tone: 'success' });
const toggle = made('ir-toggle-button', { label: 'T', weight: 'bold' });
const pressed = made('ir-toggle-button', { label: 'P', weight: 'bold', pressed: 'true' });
await tick();
const looks = {
  round: field.querySelector('input')?.classList.contains('ir-round-round'),
  tone: slider.style.getPropertyValue('--ir-range'),
  weight: [toggle.querySelector('button')?.classList.contains('ir-weight-bold'), pressed.querySelector('button')?.classList.contains('ir-weight-bold')],
};
console.log(JSON.stringify({ required, disabled, points, wheel, started, added, removed, looks, errors }));
