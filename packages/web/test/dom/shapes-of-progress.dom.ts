/**
 * The newer settings of the waiting and measuring blocks, drawn in a real DOM (happy-dom). Run in its own process by
 * `shapes-of-progress.test.ts`. It prints one JSON line of what each block ended up with.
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
const inner = (element: Element, selector: string): HTMLElement => element.querySelector(selector) as HTMLElement;

const wide = make('placeholder', { boxwidth: 'md' });
const dressed = make('placeholder', { wash: 'muted', round: 'none', motion: 'sweep' });
const plain = make('placeholder', {});
const thin = make('progress', { label: 'Upload', value: '0.4', thickness: 'thin', tone: 'accent' });
const striped = make('progress', { label: 'Upload', value: '0.4', finish: 'flowing' });
const full = make('progress', { label: 'Upload', value: '1', finish: 'shine' });
const sections = make('meter', {
  label: 'Disk',
  value: '60',
  max: '100',
  look: 'ring',
  sections: JSON.stringify([
    { value: 40, name: 'Used', fill: 'data-1' },
    { value: 20, name: 'Free', fill: 'data-2' },
    { value: 30, name: 'Cache', ring: 1 },
  ]),
});
const dots = make('busy', { label: 'Loading', look: 'dots' });
const qr = make('qr-code', { label: 'Opens the ticket', value: 'ticket 42' });
const watermark = make('watermark', { words: 'Draft' });

const bar = (element: Element): { control: string; finish: string } => ({ control: inner(element, 'progress').className, finish: inner(element, '[data-ir-bar] > span > span').className });

console.log(
  JSON.stringify({
    wide: { host: wide.className, width: wide.style.getPropertyValue('inline-size'), shape: inner(wide, 'div').style.getPropertyValue('inline-size') },
    dressed: inner(dressed, 'div').className,
    plain: inner(plain, 'div').className,
    thin: { classes: inner(thin, 'progress').className, bar: inner(thin, 'progress').style.getPropertyValue('--ir-bar') },
    striped: bar(striped),
    full: bar(full),
    sections: { paths: sections.querySelectorAll('path').length, said: inner(sections, 'meter').getAttribute('aria-valuetext') },
    dots: dots.querySelectorAll('i').length,
    qr: { role: inner(qr, 'svg').getAttribute('role'), name: inner(qr, 'svg').getAttribute('aria-label'), box: inner(qr, 'svg').getAttribute('viewBox') },
    watermark: { hidden: inner(watermark, 'svg').getAttribute('aria-hidden'), words: watermark.textContent },
  }),
);
process.exit(0);
