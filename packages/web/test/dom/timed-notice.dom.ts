/**
 * The notice with a time and a pause button, drawn by the live runtime in a fake DOM (happy-dom). Run in its own process by
 * `timed-notice.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLImageElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLButtonElement', 'HTMLTextAreaElement', 'HTMLSelectElement', 'HTMLDialogElement', 'HTMLDetailsElement', 'SVGElement', 'DocumentFragment'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
(await import('../../src/blocks/define.ts')).defineBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { definition } = await import('../../src/definition.ts');

const wait = (ms = 5): Promise<void> => new Promise(done => setTimeout(done, ms));
const draw = async (stay?: string): Promise<HTMLElement> => {
  const host = document.createElement('div');
  document.body.replaceChildren(host);
  const use = { use: 'timed-notice', props: { shown: true, ...(stay === undefined ? {} : { stay }) }, text: { message: 'Saved', timelabel: 'Time before this closes', pauselabel: 'Pause', resumelabel: 'Resume', closelabel: 'Dismiss' } };
  const page = { name: 'notice-page', level: 'page', kind: 'composition', route: '/notice-page', purpose: 'Test page.', frame: 'plain', composition: [use] };
  drawPage(host, { definition: { ...definition, entries: { ...definition.entries, 'notice-page': page } } as never, page: 'notice-page', language: 'en' });
  await wait();
  return host;
};
const read = (host: HTMLElement) => ({
  buttons: [...host.querySelectorAll('button')].map(one => (one.textContent?.trim() || one.getAttribute('aria-label')) ?? ''),
  bars: host.querySelectorAll('ir-progress').length,
});

const timed = await draw();
const running = read(timed);
const pause = [...timed.querySelectorAll('button')].find(one => one.textContent?.trim() === 'Pause');
pause?.click();
await wait();
const held = read(timed);
const same = [...timed.querySelectorAll('button')].includes(pause as HTMLButtonElement);
const kept = read(await draw('until-closed'));

process.stdout.write(`${JSON.stringify({ running, held, same, kept, errors })}\n`);
process.exit(0);
