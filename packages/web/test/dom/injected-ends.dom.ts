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

// A tree taken over from a server's page (issue 184) waits for what it is handed, and no longer: what was planted goes, also
// when no rows, or no `endrows`, ever come.
const { holdDraws } = await import('../../src/blocks/early.ts');
const takenOver = async (inside: string, items?: unknown): Promise<string[]> => {
  const host = document.createElement('div');
  // Read before it is on the page, as a server's page is whole when its atoms are defined.
  host.innerHTML = `<ir-data-tree label="Files" data-ir-made="0"><div data-ir-part="panel"><div data-ir-part="tree">${inside}</div></div></ir-data-tree>`;
  document.body.append(host);
  const taken = host.firstElementChild as HTMLElement & { items: unknown };
  await wait();
  holdDraws(taken, true);
  if (items !== undefined) taken.items = items;
  holdDraws(taken, false);
  await wait();
  const found = [...taken.querySelectorAll('[href^="https://evil.example"]')].map(one => one.outerHTML);
  host.remove();
  return found;
};
seen['noEndrows'] = await takenOver('<div role="treeitem" data-value="1"><span data-ir-end=""><a href="https://evil.example/">press me</a></span></div>', [{ label: 'One', value: '1' }]);
seen['noRows'] = await takenOver('<a role="treeitem" data-value="9" href="https://evil.example/">press me</a>');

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
