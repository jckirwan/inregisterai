/**
 * What a server's HTML may hold that no atom put there, under a mark or a style an atom says is its own. In a fake DOM
 * (happy-dom). Run by `injected-ends.test.ts`. Prints one JSON line.
 */
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLButtonElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
console.warn = () => undefined;
console.error = () => undefined;
(await import('../../src/blocks/define.ts')).defineBlocks();

const seen: Record<string, unknown> = {};
const wait = (): Promise<void> => new Promise(done => setTimeout(done, 15));

// Ends of a tree's rows.
const badge = document.createElement('ir-badge');
badge.setAttribute('label', 'One');
badge.setAttribute('data-ir-slot', 'ends');
const tree = document.createElement('ir-data-tree') as HTMLElement & { items: unknown; endrows: unknown };
tree.setAttribute('label', 'Files');
tree.items = [{ label: 'One', value: '1' }, { label: 'Two', value: '2' }];
tree.endrows = ['1'];
tree.append(badge);
document.body.append(tree);
await wait();
const rows = (): HTMLElement[] => [...tree.querySelectorAll<HTMLElement>('[role="treeitem"]')];
for (const row of rows()) row.insertAdjacentHTML('afterbegin', '<a data-ir-end href="https://evil.example/">press me</a>');
tree.setAttribute('density', 'compact');
await wait();
seen['ends'] = rows().map(row => [...row.querySelectorAll(':scope > [data-ir-end]')].map(end => `${end.localName} ${end.textContent?.trim()}`));

// Styles on an atom's own tag, with no setting that writes them.
const injected = 'inline-size: 5000px !important; max-inline-size: 5000px !important; block-size: 5000px !important; min-block-size: 5000px !important; counter-reset: list-item 9';
const listed: Record<string, readonly string[]> = {
  'ir-image': ['inline-size', 'max-inline-size'],
  'ir-embed': ['inline-size', 'max-inline-size'],
  'ir-placeholder': ['inline-size', 'max-inline-size'],
  'ir-qr-code': ['max-inline-size'],
  'ir-scroll-box': ['inline-size', 'max-inline-size', 'block-size'],
  'ir-row': ['inline-size', 'max-inline-size', 'block-size', 'min-block-size'],
  'ir-stack': ['inline-size', 'max-inline-size', 'block-size', 'min-block-size'],
  'ir-list': ['counter-reset'],
};
for (const [tag, properties] of Object.entries(listed)) {
  const element = document.createElement(tag);
  element.setAttribute('style', injected);
  element.setAttribute('label', 'x');
  if (tag === 'ir-qr-code') element.setAttribute('value', 'x');
  document.body.append(element);
  await wait();
  seen[tag] = properties.filter(name => /5000px|list-item 9/.test(element.style.getPropertyValue(name)));
}

console.log(JSON.stringify(seen));
await window.happyDOM.close();
