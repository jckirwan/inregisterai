/** The new settings of `slides` and `reveal` (record 0209), on the behaviours themselves, in happy-dom. */
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
for (const name of ['window', 'document', 'HTMLElement', 'Element', 'Node', 'Event', 'PointerEvent', 'getComputedStyle'] as const) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const { behaviour: slides } = await import('../../src/behaviours/slides.ts');
const { behaviour: reveal } = await import('../../src/behaviours/reveal.ts');

const element = document.createElement('div');
const items = ['a', 'b', 'c'].map(key => {
  const one = document.createElement('div');
  element.append(one);
  return { element: one, control: one, key };
});
const previous = Object.assign(document.createElement('button'), { id: 'previous' });
const next = Object.assign(document.createElement('button'), { id: 'next' });
document.body.append(element, previous, next);
const moved: string[] = [];
const context = { element, control: () => element, items: () => items, raise: (_: string, detail: { key: string }) => void moved.push(detail.key), motion: () => 0, lessMotion: () => false, time: () => 10, rightToLeft: () => false } as never;

const attached = slides.attach(context);
attached.update({ current: 'b', perview: 2, loop: false, previous: 'previous', next: 'next', playing: true });
const hidden = items.map(item => item.element.hidden);
next.dispatchEvent(new window.Event('press') as never);
previous.dispatchEvent(new window.Event('press') as never);
// No play button is named, so nothing moves by itself.
await new Promise(done => setTimeout(done, 30));
attached.detach();

const range = Object.assign(document.createElement('input'), { type: 'range', min: '0', max: '100', value: '25' });
const upper = Object.assign(document.createElement('div'), { id: 'upper' });
document.body.append(range, upper);
reveal.attach({ element: range, control: () => range, rightToLeft: () => false } as never).update({ part: 'upper' });

console.log(JSON.stringify({ hidden, moved, clip: upper.style.clipPath }));
