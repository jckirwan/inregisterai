/** The field of parts (0179) in a fake DOM: the order, the keys, typed figures, paste, what is sent. Run by `segment-field.test.ts`. Prints one JSON line. */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
for (const name of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'CustomEvent', 'Event', 'KeyboardEvent', 'MouseEvent', 'InputEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'CSS', 'HTMLInputElement', 'HTMLTextAreaElement', 'HTMLButtonElement'] as const) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineBlocks } = await import('../../src/blocks/define.ts');
defineBlocks();

const turn = (): Promise<void> => new Promise(done => setTimeout(done, 0));
const heard: unknown[] = [];
const make = async (language: string, settings: Record<string, string>): Promise<HTMLElement> => {
  heard.length = 0;
  const form = document.createElement('form');
  form.lang = language;
  const field = document.createElement('ir-segment-field');
  for (const [name, value] of Object.entries({ field: 'arrive', name: 'arrive', emptylabel: 'Empty', ...settings })) field.setAttribute(name, value);
  field.addEventListener('change', event => heard.push((event as CustomEvent<unknown>).detail));
  form.append(field);
  document.body.replaceChildren(form);
  await turn();
  return field;
};
const parts = (field: HTMLElement): HTMLElement[] => [...field.querySelectorAll<HTMLElement>('[data-ir-seg]')];
const part = (field: HTMLElement, name: string, end = 0): HTMLElement => field.querySelector(`[data-ir-seg="${name}"][data-ir-of="${end}"]`) as HTMLElement;
const press = (target: HTMLElement, key: string): void => {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
};
const type = (field: HTMLElement, text: string): void => {
  for (const letter of text) press(document.activeElement as HTMLElement, letter);
};
const shown = (field: HTMLElement): string => (field.querySelector('[role=group]') as HTMLElement).textContent ?? '';
const sent = (field: HTMLElement): string => [...field.querySelectorAll('input')].map(one => `${one.name}=${one.value}`).join('&');
const seen: Record<string, unknown> = {};

for (const language of ['en', 'fr']) {
  const field = await make(language, { value: '2026-12-07' });
  seen[language] = { order: parts(field).map(one => one.getAttribute('aria-label')), shown: shown(field), month: part(field, 'month').getAttribute('aria-valuetext') };
}

{
  const field = await make('en', {});
  const first = parts(field)[0] as HTMLElement;
  const empty = { role: first.getAttribute('role'), text: first.getAttribute('aria-valuetext'), now: first.getAttribute('aria-valuenow'), sent: sent(field) };
  first.focus();
  type(field, '1');
  const waiting = (document.activeElement as HTMLElement).dataset['irSeg'];
  type(field, '2');
  const moved = (document.activeElement as HTMLElement).dataset['irSeg'];
  type(field, '72026');
  seen['typed'] = { empty, waiting, moved, sent: sent(field), heard: [...heard] };
}

{
  const field = await make('en', { value: '2026-01-31' });
  press(part(field, 'month'), 'ArrowUp');
  part(field, 'month').dispatchEvent(new Event('focusout', { bubbles: true }));
  const clamped = sent(field);
  press(part(field, 'day'), 'ArrowUp');
  const wrapped = part(field, 'day').getAttribute('aria-valuenow');
  press(part(field, 'year'), 'PageUp');
  press(part(field, 'day'), 'End');
  press(part(field, 'month'), 'Home');
  const moved = sent(field);
  press(part(field, 'day'), 'Backspace');
  seen['keys'] = { clamped, wrapped, moved, cleared: sent(field), heard: heard.at(-1) };
}

{
  const field = await make('en-GB', { holds: 'date-time', seconds: 'true', hourcycle: '12', step: '15' });
  const paste = new Event('paste', { bubbles: true, cancelable: true });
  Reflect.set(paste, 'clipboardData', { getData: () => '07/12/2026 13:05:09' });
  part(field, 'day').dispatchEvent(paste);
  const pastedIn = { sent: sent(field), hour: part(field, 'hour').getAttribute('aria-valuenow'), period: part(field, 'period').getAttribute('aria-valuetext') };
  press(part(field, 'minute'), 'ArrowUp');
  const stepped = part(field, 'minute').getAttribute('aria-valuenow');
  part(field, 'period').focus();
  press(part(field, 'period'), 'a');
  seen['time'] = { pastedIn, stepped, sent: sent(field), type: field.querySelector('input')?.type };
}

{
  const field = await make('en', { holds: 'time', range: 'true', name: 'from', endname: 'to', startlabel: 'Start', endlabel: 'End', value: '09:30', endvalue: '17:00', hourcycle: '24' });
  seen['range'] = { sent: sent(field), groups: [...field.querySelectorAll('[role=group] [role=group]')].map(one => one.getAttribute('aria-label')), stops: parts(field).filter(one => one.tabIndex === 0).length };
  (field.closest('form') as HTMLFormElement).dispatchEvent(new Event('reset'));
}

{
  const field = await make('en', { value: '2026-12-07', disabled: 'true', reason: 'Booked' });
  press(part(field, 'day'), 'ArrowUp');
  const group = field.querySelector('[role=group]') as HTMLElement;
  const off = { sent: sent(field), disabled: part(field, 'day').getAttribute('aria-disabled'), editable: part(field, 'day').hasAttribute('contenteditable'), tied: group.getAttribute('aria-describedby') === field.querySelector('[data-ir-reason]')?.id };
  field.removeAttribute('disabled');
  field.setAttribute('readonly', 'true');
  await turn();
  press(part(field, 'day'), 'ArrowUp');
  seen['fixed'] = { off, sent: sent(field), readonly: part(field, 'day').getAttribute('aria-readonly'), heard: [...heard] };
}

{
  const field = await make('en', { separator: 'dot', dayplaceholder: 'DD', monthplaceholder: 'MM', yearplaceholder: 'YYYY' });
  const note = document.createElement('ir-field-error');
  note.setAttribute('for', 'arrive');
  note.setAttribute('text', 'Pick a date');
  field.after(note);
  await turn();
  seen['chosen'] = { shown: shown(field), wrong: parts(field).map(one => one.getAttribute('aria-invalid')) };
}

console.log(JSON.stringify(seen));
