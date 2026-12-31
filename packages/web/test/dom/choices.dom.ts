/**
 * What five rebuilt apps could not say about choices (#375): a radio drawn as a picture card, a switch or tick box with its
 * control at the end of a line, a combobox that finds nothing, a text area with a placeholder, and a side column of the
 * brand's sidebar width. Drawn by the page drawer in a fake DOM. Run by `choices.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLButtonElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'HTMLOutputElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { generate } = await import('../../../generate/src/index.ts');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };

const page = {
  name: 'choices-test',
  level: 'page',
  kind: 'composition',
  route: '/choices-test',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    { use: 'radio', props: { name: 'theme', value: 'dark', look: 'card', checked: true }, text: { label: 'Dark' }, slots: { content: [{ use: 'text', text: { text: 'picture' } }] } },
    { use: 'radio', props: { name: 'plain', value: 'x' }, text: { label: 'Plain' } },
    { use: 'switch', props: { name: 'mail', field: 'mail', controlplace: 'end' }, text: { label: 'Email' } },
    { use: 'field-hint', props: { for: 'mail' }, text: { text: 'Once a week' } },
    { use: 'checkbox', props: { name: 'sms', controlplace: 'end' }, text: { label: 'Texts' } },
    { use: 'text-area', props: { field: 'bio', name: 'bio' }, text: { placeholder: 'A few words' } },
    { use: 'columns', props: { proportions: 'side:rest', split: 'lg' }, slots: { items: [{ use: 'text', text: { text: 'menu' } }, { use: 'text', text: { text: 'form' } }] } },
    {
      use: 'combobox',
      props: { name: 'language', field: 'language' },
      text: { label: 'Language', result: 'language', results: 'languages', empty: 'No language found' },
      slots: { options: ['English', 'Spanish'].map(label => ({ use: 'option', props: { value: label }, text: { label } })) },
    },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, [page.name]: page } };
const target = document.createElement('div');
document.body.append(target);
drawPage(target, { definition: definition as never, page: page.name, state: {}, onAction: () => undefined });
const tick = (): Promise<void> => new Promise(done => setTimeout(done, 0));
await tick();

const seen: Record<string, unknown> = {};
const classes = (element: Element | null | undefined): string[] => (element?.getAttribute('class') ?? '').split(' ');

const radios = [...target.querySelectorAll('ir-radio')];
const card = radios[0] as Element;
const input = card.querySelector('input') as HTMLInputElement;
const label = card.querySelector('label') as HTMLElement;
seen['card'] = {
  label: ['ir:ir-pick-card', 'ir:flex-col'].every(name => classes(label).includes(name)),
  dotUnseen: classes(input).includes('ir:sr-only'),
  type: input.type,
  checked: input.checked,
  wordsLast: classes(label.querySelector('span')).includes('ir:order-last'),
  contentInLabel: label.querySelector('ir-text') !== null,
  plainUntouched: !classes(radios[1]?.querySelector('label')).includes('ir:ir-pick-card') && !classes(radios[1]?.querySelector('input')).includes('ir:sr-only'),
};

const end = (tag: string): unknown => {
  const host = target.querySelector(tag) as Element;
  return {
    wide: ['ir:flex', 'ir:w-full', 'ir:justify-between'].every(name => classes(host.querySelector('label')).includes(name)),
    controlLast: classes(host.querySelector('input')).includes('ir:order-last'),
    words: host.querySelector('label')?.textContent,
  };
};
seen['end'] = { switch: end('ir-switch'), checkbox: end('ir-checkbox'), hint: target.querySelector('ir-switch input')?.getAttribute('aria-describedby') };

const area = target.querySelector('textarea') as HTMLTextAreaElement;
seen['area'] = area.getAttribute('placeholder');
seen['columns'] = [...classes(target.querySelector('ir-columns')).filter(name => name.includes('grid-cols')), target.querySelector<HTMLElement>('ir-columns')?.style.getPropertyValue('--ir-split') ?? ''];

const combobox = target.querySelector('[role=combobox]') as HTMLInputElement;
const said = (): string => target.querySelector('output')?.textContent ?? '';
const shown = (): boolean => [...target.querySelectorAll('ir-text')].some(one => one.textContent === 'No language found' && one.closest('[hidden]') === null);
const typeIn = async (text: string): Promise<void> => {
  combobox.value = text;
  combobox.dispatchEvent(new window.Event('input', { bubbles: true }) as unknown as Event);
  await tick();
  await tick();
};
const atStart = shown();
combobox.focus();
await typeIn('zz');
const nothing = { shown: shown(), said: said(), expanded: combobox.getAttribute('aria-expanded') };
await typeIn('eng');
const found = { shown: shown(), said: said() };
await typeIn('zz');
combobox.dispatchEvent(new window.FocusEvent('focusout', { bubbles: true }) as unknown as Event);
await tick();
seen['combobox'] = { atStart, nothing, found, afterLeaving: shown() };

seen['errors'] = errors;
console.log(JSON.stringify(seen));
