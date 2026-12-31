/** Periods, a week in one press, the calendar's settings and the dial (0202) in a fake DOM. Run by `calendar-more.test.ts`. Prints one JSON line. */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
for (const name of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'CustomEvent', 'Event', 'KeyboardEvent', 'MouseEvent', 'MutationObserver', 'customElements', 'getComputedStyle'] as const) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineBlocks } = await import('../../src/blocks/define.ts');
defineBlocks();

const turn = (): Promise<void> => new Promise(done => setTimeout(done, 0));
const heard: unknown[] = [];
const make = async (tag: string, settings: Record<string, string>): Promise<HTMLElement> => {
  const host = document.createElement('div');
  host.lang = 'en';
  const made = document.createElement(tag);
  for (const [name, value] of Object.entries(settings)) made.setAttribute(name, value);
  for (const name of ['change', 'view']) made.addEventListener(name, event => heard.push({ [name]: (event as CustomEvent<unknown>).detail }));
  host.append(made);
  document.body.replaceChildren(host);
  await turn();
  heard.length = 0;
  return made;
};
const cell = (grid: HTMLElement, day: string): HTMLElement => grid.querySelector(`td[data-ir-day="${day}"]`) as HTMLElement;
const press = (target: Element, key: string): void => void target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
const seen: Record<string, unknown> = {};

{
  const grid = await make('ir-day-grid', { month: '', unit: 'month', start: '2026-03' });
  const stop = (): string | undefined => (grid.querySelector('td[tabindex="0"]') as HTMLElement).dataset['irDay'];
  const made = { heads: grid.querySelectorAll('th').length, cells: grid.querySelectorAll('td').length, stop: stop() };
  press(grid.querySelector('td[tabindex="0"]') as Element, 'ArrowDown');
  const down = stop();
  cell(grid, '2026-09-01').click();
  seen['months'] = { ...made, down, heard: [...heard] };
}

{
  const grid = await make('ir-day-grid', { month: '', pick: 'week', firstday: 'monday', start: '2026-12-09' });
  const picked = [...grid.querySelectorAll('td[aria-selected="true"]')].length;
  cell(grid, '2026-12-16').click();
  seen['week'] = { picked, heard: [...heard] };
}

{
  const grid = await make('ir-day-grid', { month: '', view: 'month', start: '2026-12-07' });
  cell(grid, '2026-03-01').click();
  seen['view'] = [...heard];
}

{
  const grid = await make('ir-day-grid', { month: '', start: '2026-12-07', weekdaynames: 'two', notes: JSON.stringify([{ date: '2026-12-09', label: 'Booked' }]), pick: 'range', startprompt: 'First', endprompt: 'Last', promptunseen: 'true' });
  seen['settings'] = {
    head: grid.querySelector('th')?.textContent?.length,
    note: cell(grid, '2026-12-09').getAttribute('aria-label')?.endsWith('Booked'),
    unseen: grid.querySelector('[role=status]')?.classList.contains('ir:sr-only'),
  };
}

{
  const dial = await make('ir-dial', { field: 'angle', name: 'angle', label: 'Angle', max: '359', wrap: 'true', value: '359' });
  const face = dial.querySelector('input[type=range]') as HTMLElement;
  press(face, 'ArrowRight');
  seen['dial'] = { now: (face as HTMLInputElement).value, name: face.getAttribute('aria-label'), sent: (dial.querySelector('input') as HTMLInputElement).value, heard: [...heard] };
}

console.log(JSON.stringify(seen));
