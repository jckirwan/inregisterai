/** Fields and the behaviours that help them (0193), drawn in a fake DOM. Run by `entry-fields.test.ts`. Prints one JSON line. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/here', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLButtonElement', 'HTMLTextAreaElement', 'HTMLSelectElement', 'HTMLFormElement', 'SVGElement', 'DocumentFragment'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
Reflect.set(globalThis, 'matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));

const errors: string[] = [];
console.warn = (...words: unknown[]) => void errors.push(words.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
(await import('../../src/blocks/define.ts')).defineBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { definition: bundle } = await import('../../src/definition.ts');
const { expandCardComposition, expandCardShapes } = await import('../../../definition/src/shorthand.ts');
// Recipes are not part of the sample, so they are put in as a site that registered them would have them.
const recipe = (name: string): [string, unknown] => {
  const written = JSON.parse(readFileSync(join(ROOT, 'recipes', name, 'blocks', `${name}.json`), 'utf8'));
  return [name, expandCardComposition(expandCardShapes(written, []) as never, bundle.entries as never, [])];
};
const definition = { ...bundle, entries: { ...bundle.entries, ...Object.fromEntries(['checked-address', 'clearing-search', 'message-box'].map(recipe)) } };
(await import('../../src/defaults.ts')).useDefinition(definition as never);

const wait = (ms = 20): Promise<void> => new Promise(done => setTimeout(done, ms));
let heard: string[] = [];
const draw = async (composition: readonly object[]): Promise<HTMLElement> => {
  heard = [];
  const host = document.createElement('div');
  document.body.replaceChildren(host);
  const page = { name: 'entry-fields', level: 'page', kind: 'composition', route: '/here', purpose: 'Test page.', frame: 'plain', composition };
  drawPage(host, { definition: { ...definition, entries: { ...definition.entries, 'entry-fields': page } } as never, page: 'entry-fields', onAction: ({ action }) => void heard.push(action) });
  await wait();
  return host;
};
const key = async (on: Element, name: string, more: object = {}): Promise<void> => {
  on.dispatchEvent(new window.KeyboardEvent('keydown', { key: name, bubbles: true, composed: true, cancelable: true, ...more }) as never);
  await wait();
};
const type = async (one: HTMLInputElement | HTMLTextAreaElement, words: string): Promise<void> => {
  one.focus();
  one.value = words;
  one.dispatchEvent(new window.Event('input', { bubbles: true }) as never);
  await wait();
};
const seen: Record<string, unknown> = {};

{
  const host = await draw([{ use: 'text-area', props: { name: 'a', field: 'a', rows: 2, maxrows: 6, readonly: true, resize: 'vertical' }, text: { label: 'A' } }]);
  const area = host.querySelector('textarea') as HTMLTextAreaElement;
  seen['area'] = { rows: area.getAttribute('rows'), lines: area.style.getPropertyValue('--ir-rows'), most: area.style.getPropertyValue('--ir-maxrows'), readonly: area.readOnly, resize: area.classList.contains('ir:resize-y') };
}
{
  const host = await draw([{ use: 'text-field', props: { name: 'c', boxes: true, letters: true, maxlength: 6, boxgroup: 3 }, text: { label: 'Code', placeholder: '0', invalid: 'Six' } }]);
  const input = host.querySelector('input') as HTMLInputElement;
  const boxes = [...host.querySelectorAll('[data-ir-code] > span')];
  seen['code'] = { boxes: boxes.length, marks: boxes.map(one => one.textContent).join(''), groupEnds: boxes.filter(one => one.hasAttribute('data-ir-group-end')).length, pattern: input.getAttribute('pattern'), own: input.getAttribute('placeholder') };
}
{
  const choices = ['a', 'b', 'c'].map(value => ({ use: 'option', props: { value }, text: { label: value } }));
  const host = await draw([{ use: 'select', props: { name: 's', field: 's', multiple: true, chosen: ['a', 'c'] }, slots: { options: choices } }]);
  const select = host.querySelector('select') as HTMLSelectElement;
  seen['several'] = { multiple: select.multiple, picked: [...select.options].filter(one => one.selected).map(one => one.value), values: [...select.options].map(one => one.value) };
}
{
  const host = await draw([{ use: 'clearing-search', text: { label: 'Search', clearlabel: 'Clear' } }]);
  const input = host.querySelector('input') as HTMLInputElement;
  const button = host.querySelector('button') as HTMLButtonElement;
  await type(input, 'abc');
  await key(input, 'Escape');
  seen['helper'] = { tab: button.getAttribute('tabindex'), own: input.hasAttribute('data-ir-own-clear'), after: input.value };
}
{
  const host = await draw([{ use: 'message-box', text: { label: 'Message', hint: 'Enter sends', sendlabel: 'Send' } }]);
  const area = host.querySelector('textarea') as HTMLTextAreaElement;
  const form = host.querySelector('form') as HTMLFormElement;
  let sends = 0;
  form.requestSubmit = () => void (sends += 1);
  area.focus();
  await key(area, 'Enter');
  const empty = sends;
  await type(area, 'hello');
  await key(area, 'Enter', { shiftKey: true });
  const shifted = sends;
  await key(area, 'Enter');
  seen['send'] = { empty, shifted, sent: sends };
}
{
  const host = await draw([{ use: 'checked-address', text: { label: 'Email', wrong: 'Not an address' } }]);
  const input = host.querySelector('input') as HTMLInputElement;
  const note = (): string => host.querySelector('ir-field-error p')?.textContent?.trim() ?? '';
  await type(input, 'a');
  input.dispatchEvent(new window.FocusEvent('focusout', { bubbles: true }) as never);
  await wait();
  const said = note();
  const invalid = input.getAttribute('aria-invalid');
  await type(input, 'a@b.nz');
  seen['leave'] = { said, invalid, right: note() };
}

{
  // Two errors for one field, the first with nothing to say yet, as check-on-leave's own is.
  const holder = document.createElement('div');
  holder.innerHTML = '<ir-text-field label="Email" field="mail-two"></ir-text-field><ir-field-error for="mail-two"></ir-field-error><ir-field-error for="mail-two" text="Missing"></ir-field-error>';
  document.body.append(holder);
  await new Promise(done => setTimeout(done, 20));
  const input = holder.querySelector('input') as HTMLInputElement;
  const [first, second] = [...holder.querySelectorAll('ir-field-error')] as [HTMLElement, HTMLElement];
  const read = () => ({ invalid: input.getAttribute('aria-invalid'), said: (input.getAttribute('aria-describedby') ?? '').split(' ').map(id => document.getElementById(id)?.textContent ?? '').filter(text => text !== '') });
  const ids = [...holder.querySelectorAll('ir-field-error p')].map(one => one.id);
  const both = read();
  second.setAttribute('text', '');
  await new Promise(done => setTimeout(done, 20));
  const none = read();
  first.setAttribute('text', 'Not an address');
  second.remove();
  await new Promise(done => setTimeout(done, 20));
  seen['two'] = { distinct: new Set(ids).size, both, none, one: read() };
}

console.log(JSON.stringify({ ...seen, errors }));
process.exit(0);
