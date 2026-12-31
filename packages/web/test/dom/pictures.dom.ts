/**
 * Slides, avatars, pictures, frames and saved files (record 0209), in a fake DOM (happy-dom), which lays nothing out and runs no
 * CSS. Run in its own process by `pictures.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'location', 'HTMLElement', 'HTMLImageElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLButtonElement', 'HTMLTextAreaElement', 'HTMLSelectElement', 'HTMLDialogElement', 'HTMLDetailsElement', 'SVGElement', 'DocumentFragment'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
Reflect.set(globalThis, 'matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));

const errors: string[] = [];
console.warn = () => {};
console.error = (...said: unknown[]) => void errors.push(said.map(String).join(' '));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
(await import('../../src/blocks/define.ts')).defineBlocks();
const { initialsOf } = await import('../../src/blocks/avatar.ts');
const { frameAddressProblem } = await import('../../src/blocks/embed.ts');
const { csv, fileName } = await import('../../src/behaviours/save-file.ts');

const put = (html: string): HTMLElement => {
  document.body.innerHTML = html;
  return document.body.firstElementChild as HTMLElement;
};

const avatar = put('<ir-avatar name="Ada Lovelace" fromname="true" src="/a.png"></ir-avatar>');
const loading = { letters: avatar.querySelector('[role=img]')?.textContent, picture: avatar.querySelector('img') !== null };
avatar.querySelector('img')?.dispatchEvent(new window.Event('load') as never);
const loaded = { letters: avatar.querySelector('[role=img]')?.textContent, picture: avatar.querySelector('img') !== null };

const picture = put('<ir-image picture=\'{"src":"/a.png","alt":"A"}\' stretch="true" turn="half" faded="true"></ir-image>');
const drawn = picture.querySelector('img')?.className ?? '';

const bare = put('<ir-embed label="Map" src="https://not-listed.example/x"></ir-embed>');

console.log(
  JSON.stringify({
    initials: [initialsOf('Ada Lovelace', 'en'), initialsOf('  plato ', 'en'), initialsOf('Grace Brewster Murray Hopper', 'en')],
    loading,
    loaded,
    stretched: ['ir:absolute', 'ir:rotate-180', 'ir:opacity-50'].map(one => drawn.includes(one)),
    refused: bare.querySelector('iframe') === null,
    frames: [
      frameAddressProblem('https://maps.example.com/a', ['maps.example.com']),
      frameAddressProblem('http://maps.example.com/a', ['maps.example.com']) !== undefined,
      frameAddressProblem('/a', ['maps.example.com']) !== undefined,
      frameAddressProblem('https://maps.example.com/a', ['maps.example.com'], 'https://maps.example.com') !== undefined,
    ],
    csv: csv([{ a: '=1+1', b: 'x,y' }, { a: -2, b: null }], [], ['First']),
    file: [fileName('../../etc/passwd', 'csv'), fileName('report.CSV', 'csv'), fileName('', 'txt')],
    errors,
  }),
);
