/**
 * The settings for text, code and marked words, and the rich text editor, drawn in a real DOM (happy-dom). Run in its own
 * process by `text-settings.test.ts`. It prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere' });
const names = ['window', 'document', 'HTMLElement', 'HTMLBRElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver', 'HTMLInputElement', 'HTMLTextAreaElement'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
defineRegistered();

function block(tag: string, attributes: Readonly<Record<string, string>> = {}): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  document.body.append(element);
  return element;
}
const wait = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 150));

const balanced = block('text', { text: 'words', wrap: 'balance' });
const middle = block('text', { text: 'screenshot.png', truncate: 'true', cut: 'middle' });
const [said, shown] = [...(middle.querySelector('p')?.children ?? [])];
const start = block('text', { text: 'a/long/path', truncate: 'true', cut: 'start' });

const heading = block('heading', { text: 'Open', rank: '3', pressable: 'true' });
let pressed = 0;
heading.addEventListener('press', () => (pressed += 1));
heading.querySelector('button')?.click();

const code = block('code-sample', { code: 'a\n    b', linenumbers: 'true', firstline: '4', added: '2', addedlabel: 'Added' });
const rows = [...code.querySelectorAll('.ir\\:ir-code-line')];

const found = block('highlight', { text: 'Tea and tea', find: 'tea' });
const inline = block('inline-code', { code: 'x', wash: 'muted' });
const quote = block('quote', { text: 'Said', edge: 'line' });
const figure = block('figure', { caption: 'by the sea', captionlead: 'Name' });

const rich = block('rich-text', {
  strucklabel: 'Removed',
  value: JSON.stringify([{ parts: [{ text: 'x', code: true }, { text: 'K', key: true }, { text: 'old', strike: true }] }, { quote: true, parts: [{ text: 'one' }] }, { quote: true, parts: [{ text: 'two' }] }, { code: 'a\n  b' }, { rule: true }, { table: { head: [[{ text: 'Head' }]], rows: [[[{ text: 'cell' }]]] } }]),
});

const editor = block('rich-text-editor', { label: 'Notes' });
let value: unknown;
editor.addEventListener('change', event => (value = (event as CustomEvent<{ value: unknown }>).detail.value));
await wait();
const surface = editor.querySelector<HTMLElement>('[role="textbox"]') as HTMLElement;
surface.focus();
const spot = surface.querySelector('p') as HTMLElement;
document.getSelection()?.setBaseAndExtent(spot, 0, spot, 0);
const paste = new Event('paste', { bubbles: true, cancelable: true });
Reflect.set(paste, 'clipboardData', { getData: (type: string) => (type === 'text/plain' ? 'hi<img src=x>' : '<img src=x onerror=alert(1)>') });
surface.dispatchEvent(paste);

console.log(
  JSON.stringify({
    balance: balanced.querySelector('p')?.classList.contains('ir:text-balance'),
    middle: { said: said?.textContent, hidden: shown?.getAttribute('aria-hidden'), shown: shown?.textContent },
    start: start.querySelector('p > span')?.classList.contains('ir:ir-cut-start') === true ? 'rtl-cut' : 'none',
    heading: { tag: heading.firstElementChild?.localName, button: heading.querySelector('button')?.type, pressed },
    code: { numbers: rows.map(row => row.querySelector<HTMLElement>('[data-ir-line]')?.dataset['irLine']), added: rows[1]?.textContent, indent: rows[1]?.textContent?.endsWith('    b') },
    found: [...found.querySelectorAll('mark')].map(mark => mark.textContent),
    inline: inline.querySelector('code')?.classList.contains('ir-wash-muted'),
    quote: quote.querySelector('figure')?.classList.contains('ir:ir-frame-quote-line'),
    lead: figure.querySelector('figcaption strong')?.textContent,
    rich: {
      code: rich.querySelector('p code')?.textContent,
      key: rich.querySelector('kbd')?.textContent,
      quoted: rich.querySelectorAll('blockquote p').length,
      pre: rich.querySelector('pre code')?.textContent,
      rule: rich.querySelector('hr') !== null,
      head: rich.querySelector('th')?.getAttribute('scope'),
      struck: rich.querySelector('del')?.textContent,
    },
    editor: { role: surface.getAttribute('role'), images: editor.querySelectorAll('img').length, value },
  }),
);
