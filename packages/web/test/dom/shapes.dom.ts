/**
 * Pictures that take shape, corner and width steps, drawn in a real DOM (happy-dom). Run in its own process by `shapes.test.ts`.
 * It prints one JSON line of the classes each block ended up with.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
defineRegistered();

function make(tag: string, attributes: Readonly<Record<string, string>>): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  document.body.append(element);
  return element;
}
const list = (element: Element | null): string[] => [...(element?.classList ?? [])];

const avatar = make('avatar', { name: 'Ada', initials: 'A', width: 'thumb', round: 'card' });
const plainAvatar = make('avatar', { name: 'Ada', initials: 'A' });
const photo = make('avatar', { name: 'Ada', src: 'http://localhost/a.png', width: 'icon' });
const box = make('ratio-box', { ratio: 'portrait', round: 'card', cap: 'screen' });
const plainBox = make('ratio-box', {});
const video = make('video', { label: 'Demo', src: 'http://localhost/a.mp4', ratio: 'square', fit: 'cover', round: 'none' });
const typed = make('avatar', { name: 'Ada', initials: 'A', width: '300px' });

const layer = make('layer', {});
for (const place of ['fill', 'top-end', 'bottom-start']) {
  const child = document.createElement('span');
  child.dataset['irSlot'] = place;
  layer.append(child);
}
const stray = document.createElement('span');
layer.append(stray);
const bar = make('bar', { stick: 'bottom' });
const topBar = make('bar', {});
// A drawer from the bottom is an overlay on that side (0056).
const drawerBottom = make('overlay', { label: 'Filters', side: 'bottom' });

// A watcher places blocks that arrive after the first draw, a moment later.
await new Promise(done => setTimeout(done, 20));

console.log(
  JSON.stringify({
    avatar: list(avatar.firstElementChild),
    plainAvatar: list(plainAvatar.firstElementChild),
    photo: list(photo.querySelector('img')),
    box: list(box),
    plainBox: list(plainBox),
    video: list(video.querySelector('video')),
    typed: list(typed.firstElementChild),
    layer: [...layer.children].map(child => list(child).join(' ')),
    bar: list(bar),
    topBar: list(topBar),
    drawerBottom: list(drawerBottom.querySelector('dialog')),
  }),
);
