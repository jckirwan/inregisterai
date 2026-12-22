/**
 * The step marker and the carousel recipes (0087), drawn by the live runtime in a fake DOM (happy-dom), which lays nothing out
 * and runs no CSS: the rings, lines and keys are held in a real browser by `bun run keys`. Run in its own process by
 * `steps-slides.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLImageElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLButtonElement', 'HTMLTextAreaElement', 'HTMLSelectElement', 'HTMLDialogElement', 'HTMLDetailsElement', 'SVGElement', 'DocumentFragment'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

let less = false;
Reflect.set(globalThis, 'matchMedia', (query: string) => ({ matches: less && query.includes('reduced-motion'), addEventListener() {}, removeEventListener() {} }));
// The brand's times, short enough to wait for. happy-dom loads no stylesheet, so they are answered here.
const styleOf = window.getComputedStyle.bind(window);
Reflect.set(globalThis, 'getComputedStyle', (element: never) => {
  const style = styleOf(element);
  return { getPropertyValue: (name: string) => (name === '--notice-time' ? '60ms' : name === '--motion-steady' ? '20ms' : style.getPropertyValue(name)) };
});
const slid: string[] = [];
Reflect.set(window.HTMLElement.prototype, 'animate', function (frames: { translate: string }[]) {
  slid.push(frames[0]?.translate ?? '');
});

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
(await import('../../src/blocks/define.ts')).defineBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { definition } = await import('../../src/definition.ts');

const wait = (ms = 5): Promise<void> => new Promise(done => setTimeout(done, ms));
const draw = async (composition: readonly object[]): Promise<HTMLElement> => {
  const host = document.createElement('div');
  document.body.replaceChildren(host);
  const page = { name: 'steps-slides', level: 'page', kind: 'composition', route: '/steps-slides', purpose: 'Test page.', frame: 'plain', composition };
  drawPage(host, { definition: { ...definition, entries: { ...definition.entries, 'steps-slides': page } } as never, page: 'steps-slides' });
  await wait();
  return host;
};

// The step marker.
const stepsHost = await draw([
  {
    use: 'step-marker',
    props: { current: 'build', steps: [{ key: 'plan', label: 'Plan', done: true }, { key: 'build', label: 'Build' }, { key: 'ship', label: 'Ship' }] },
    text: { done: 'Done' },
  },
]);
const list = stepsHost.querySelector('ir-list') as HTMLElement;
const buttons = [...list.querySelectorAll('button')];
const marker = {
  role: list.getAttribute('role'),
  items: [...list.children].map(item => item.getAttribute('role')),
  current: buttons.map(button => button.getAttribute('aria-current')),
  words: buttons.map(button => button.textContent?.trim()),
  marked: buttons.map(button => button.hasAttribute('data-ir-done')),
  checks: buttons.map(button => button.querySelector('[data-ir-icon]')?.getAttribute('data-ir-icon') ?? null),
  steps: list.className.includes('ir:ir-steps'),
};

// A button that merely shows the check is not a done step.
const plainHost = await draw([{ use: 'list', props: { kind: 'bare', look: 'steps' }, slots: { items: [{ use: 'button', props: { emphasis: 'text', icon: 'check' }, text: { label: 'Confirm' } }] } }]);
const guessed = { marked: plainHost.querySelector('button')?.hasAttribute('data-ir-done'), words: plainHost.querySelector('button')?.textContent?.trim() };

// The carousel.
const carouselText = { label: 'Highlights', previouslabel: 'Previous', nextlabel: 'Next', playlabel: 'Play', pauselabel: 'Pause' };
const slides = [{ key: 'a', title: 'One' }, { key: 'b', title: 'Two' }, { key: 'c', title: 'Three' }];
const open = async () => {
  const host = await draw([{ use: 'carousel', props: { slides }, text: carouselText }]);
  const stage = [...host.querySelectorAll('ir-stack')].find(one => one.hasAttribute('aria-live')) as HTMLElement;
  const named = (name: string): HTMLElement => [...host.querySelectorAll('button')].find(one => one.textContent?.trim() === name) as HTMLElement;
  const shown = (): string => [...stage.children].filter(one => !(one as HTMLElement).hidden).map(one => one.querySelector('h3')?.textContent ?? '').join(',');
  const press = async (name: string): Promise<void> => {
    named(name).click();
    await wait();
  };
  return { host, stage, named, shown, press };
};

const first = await open();
const still = { shown: first.shown(), live: first.stage.getAttribute('aria-live') };
await wait(150);
const stayed = first.shown();
await first.press('Next');
const next = first.shown();
await first.press('Previous');
await first.press('Previous');
const round = first.shown();
const animations = slid.splice(0);

const swipe = async (from: number, to: number): Promise<string> => {
  first.stage.dispatchEvent(new window.PointerEvent('pointerdown', { button: 0, clientX: from, clientY: 0, bubbles: true }) as never);
  first.stage.dispatchEvent(new window.PointerEvent('pointerup', { button: 0, clientX: to, clientY: 4, bubbles: true }) as never);
  await wait();
  return first.shown();
};
const swiped = { toStart: await swipe(200, 100), toEnd: await swipe(100, 200), short: await swipe(100, 120) };

await first.press('Play');
const playing = { live: first.stage.getAttribute('aria-live'), pause: first.named('Pause') !== undefined, from: first.shown(), to: '' };
await wait(90);
playing.to = first.shown();

const waits = async (target: Element, enter: Event, leave: Event) => {
  target.dispatchEvent(enter);
  const at = first.shown();
  await wait(150);
  const held = first.shown() === at;
  target.dispatchEvent(leave);
  await wait(90);
  return { held, after: first.shown() !== at };
};
const controls = first.named('Next').closest('ir-row') as HTMLElement;
const hover = await waits(first.stage, new window.Event('pointerenter') as never, new window.Event('pointerleave') as never);
const focus = await waits(controls, new window.Event('focusin', { bubbles: true }) as never, new window.Event('focusout', { bubbles: true }) as never);
await first.press('Pause');
const at = first.shown();
await wait(150);
const paused = first.shown() === at;

less = true;
slid.length = 0;
const calm = await open();
const playHidden = (calm.named('Play').closest('ir-button') as HTMLElement).hidden;
await calm.press('Play');
await wait(150);
const calmStayed = calm.shown();
await calm.press('Next');
const reduced = { playHidden, stayed: calmStayed, next: calm.shown(), slid: slid.length };

console.log(JSON.stringify({ guessed, marker, still, stayed, next, round, animations, swiped, playing, hover, focus, paused, reduced, errors }));
process.exit(0);
