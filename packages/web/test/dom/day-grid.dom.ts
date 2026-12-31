/**
 * The grid of days (0086) in a fake DOM (happy-dom): the language, the limits, the refused days, the keys and what it raises.
 * Focus, touch and the recipes round it are held in a real browser by `bun run keys`. Run by `day-grid.test.ts`. Prints one JSON line.
 */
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
const make = async (language: string, settings: Record<string, string>, direction = 'ltr'): Promise<HTMLElement> => {
  heard.length = 0;
  const host = document.createElement('div');
  host.lang = language;
  host.style.direction = direction;
  const grid = document.createElement('ir-day-grid');
  for (const [name, value] of Object.entries(settings)) grid.setAttribute(name, value);
  if (direction !== 'ltr') grid.style.direction = direction;
  for (const name of ['change', 'month']) grid.addEventListener(name, event => heard.push({ [name]: (event as CustomEvent<unknown>).detail }));
  host.append(grid);
  document.body.replaceChildren(host);
  await turn();
  return grid;
};
const stop = (grid: HTMLElement): HTMLElement => grid.querySelector('td[tabindex="0"]') as HTMLElement;
const press = (grid: HTMLElement, key: string, more: KeyboardEventInit = {}): string => {
  stop(grid).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more }));
  return stop(grid).dataset['irDay'] ?? '';
};
const cells = (grid: HTMLElement, selected: string): (string | undefined)[] => [...grid.querySelectorAll(`td[aria-selected="${selected}"]`)].map(one => (one as HTMLElement).dataset['irDay']);
const seen: Record<string, unknown> = {};

for (const language of ['en', 'es', 'fr']) {
  const grid = await make(language, { month: '', start: '2026-12-07' });
  const heads = [...grid.querySelectorAll('th')];
  seen[language] = { name: grid.querySelector('table')?.getAttribute('aria-label'), head: heads[0]?.getAttribute('aria-label'), day: stop(grid).getAttribute('aria-label'), first: [...grid.querySelectorAll('td')].findIndex(one => one.textContent === '1') };
}

{
  const grid = await make('en', { month: '', start: '2026-12-07', min: '2026-12-03', max: '2027-01-10', unavailable: JSON.stringify([{ date: '2026-12-08', reason: 'Closed' }]) });
  const table = grid.querySelector('table');
  const day = (number: number): HTMLElement => grid.querySelector(`td[data-ir-day="2026-12-${String(number).padStart(2, '0')}"]`) as HTMLElement;
  seen['roles'] = { table: table?.getAttribute('role'), many: table?.getAttribute('aria-multiselectable'), stops: grid.querySelectorAll('td[tabindex="0"]').length, rows: grid.querySelectorAll('tbody tr:not([aria-hidden])').length };
  seen['outside'] = { disabled: day(2).getAttribute('aria-disabled'), reached: day(2).hasAttribute('tabindex') };
  seen['refused'] = { disabled: day(8).getAttribute('aria-disabled'), reached: day(8).hasAttribute('tabindex'), name: day(8).getAttribute('aria-label') };
  seen['told'] = [...heard];
  heard.length = 0;
  day(2).click();
  day(8).click();
  seen['nothingPicked'] = [...heard];
  seen['why'] = grid.lastElementChild?.textContent;
  day(9).click();
  seen['one'] = [...heard];
  const before = day(9);
  // The cells are kept as the month changes, so focus is not lost with them.
  grid.setAttribute('month', '2027-01');
  await turn();
  seen['moved'] = { day: stop(grid).dataset['irDay'], sameCells: before.isConnected, told: heard.at(-1) };
}

{
  const grid = await make('en', { month: '', start: '2028-02-29' });
  seen['keys'] = [press(grid, 'ArrowRight'), press(grid, 'PageUp'), press(grid, 'End'), press(grid, 'Home'), press(grid, 'PageDown', { shiftKey: true })];
  const arabic = await make('ar', { month: '', start: '2026-12-09' }, 'rtl');
  seen['rightToLeft'] = press(arabic, 'ArrowRight');
}

{
  const grid = await make('en', { month: '', pick: 'range', startprompt: 'First', endprompt: 'Last', start: '2026-12-01', end: '2026-12-02', unavailable: JSON.stringify([{ date: '2026-12-24', to: '2026-12-26', reason: 'Closed' }]) });
  heard.length = 0;
  const click = (number: number): void => (grid.querySelector(`td[data-ir-day="2026-12-${number}"]`) as HTMLElement).click();
  const prompt = (): string => grid.querySelector('[role=status]')?.textContent ?? '';
  const range = [prompt()];
  click(20);
  range.push(prompt(), String(heard.length));
  click(28);
  range.push(stop(grid).dataset['irDay'] ?? '', String(heard.length));
  click(15);
  range.push(prompt(), JSON.stringify(heard));
  click(28);
  click(22);
  range.push(stop(grid).dataset['irDay'] ?? '');
  // The page gives new dates: half a range is let go.
  grid.setAttribute('start', '2026-12-10');
  range.push(prompt());
  // One press held down takes one end, not both.
  press(grid, 'Enter');
  press(grid, 'Enter', { repeat: true });
  range.push(prompt());
  seen['range'] = range;
}

{
  const grid = await make('en', { month: '', start: '2026-12-07', outside: 'true', weekends: 'true', weeknumbers: 'true', weekheading: 'Week', firstday: 'monday', weekdaynames: 'narrow' });
  const cells = (): HTMLElement[] => [...grid.querySelectorAll('td')] as HTMLElement[];
  const head = [...grid.querySelectorAll('thead th')];
  seen['shape'] = {
    head: head.map(one => one.textContent).join(''),
    corner: head[0]?.getAttribute('aria-label'),
    weeks: [...grid.querySelectorAll('th[scope=row]')].map(one => one.textContent).join(' '),
    first: cells()[0]?.dataset['irDay'],
    quiet: cells()[0]?.classList.contains('ir:text-ir-muted'),
    weekend: cells().filter((one, index) => index < 7 && one.hasAttribute('data-ir-weekend')).length,
  };
  press(grid, 'Home');
  const home = stop(grid).dataset['irDay'];
  heard.length = 0;
  (grid.querySelector('td[data-ir-day="2027-01-02"]') as HTMLElement).click();
  await turn();
  seen['outsidePick'] = { home, heard: [...heard], stop: stop(grid).dataset['irDay'] };
}

{
  const grid = await make('en', { month: '2026-12', pick: 'several', days: JSON.stringify(['2026-12-07']) });
  heard.length = 0;
  const day = (number: string): HTMLElement => grid.querySelector(`td[data-ir-day="2026-12-${number}"]`) as HTMLElement;
  day('09').click();
  day('07').click();
  seen['several'] = { heard: heard.filter(one => 'change' in (one as object)), picked: cells(grid, 'true'), many: grid.querySelector('table')?.getAttribute('aria-multiselectable') };
}

{
  // A chosen day in December, so the one stop does not start on today's date.
  const grid = await make('en', { month: '2026-12', start: '2026-12-10', months: '2', outside: 'true', max: '2027-03-31' });
  await turn();
  const names = [...grid.querySelectorAll('table')].map(one => one.getAttribute('aria-label'));
  const days = [...grid.querySelectorAll('td[data-ir-day]')].map(one => (one as HTMLElement).dataset['irDay']);
  const told = heard.at(-1);
  press(grid, 'PageDown');
  press(grid, 'PageDown');
  await turn();
  seen['two'] = { names, repeated: days.length - new Set(days).size, told, after: [...grid.querySelectorAll('table')].map(one => one.getAttribute('aria-label')), stops: grid.querySelectorAll('td[tabindex="0"]').length };
}

{
  const grid = await make('en', { month: '', start: '2026-12-07', disabled: 'true', reason: 'Booking is closed' });
  heard.length = 0;
  (grid.querySelector('td[data-ir-day="2026-12-09"]') as HTMLElement).click();
  const table = grid.querySelector('table') as HTMLElement;
  const note = grid.querySelector('[data-ir-reason]') as HTMLElement;
  seen['off'] = { heard: [...heard], disabled: table.getAttribute('aria-disabled'), why: note?.textContent, tied: table.getAttribute('aria-describedby') === note?.id, stops: grid.querySelectorAll('td[tabindex="0"]').length };
  grid.removeAttribute('disabled');
  grid.setAttribute('readonly', 'true');
  await turn();
  heard.length = 0;
  (grid.querySelector('td[data-ir-day="2026-12-09"]') as HTMLElement).click();
  seen['fixed'] = { heard: [...heard], only: table.getAttribute('aria-readonly'), disabled: table.getAttribute('aria-disabled'), stop: stop(grid).dataset['irDay'], picked: cells(grid, 'true') };
}

console.log(JSON.stringify(seen));
