/** A server's HTML with parts put into it, taken over. Run by `taken-parts.test.ts`. Prints one JSON line. */
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLButtonElement', 'HTMLTextAreaElement', 'HTMLSelectElement', 'HTMLFormElement', 'HTMLAnchorElement', 'SVGElement', 'DocumentFragment', 'DOMParser'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
console.warn = () => {};

(await import('../../../../generated/web/registered.ts')).registerOwnBlocks();
const { probeOf, withShapes } = await import('../../../../tools/saved-html/mixes.ts');
const { atomShapes } = await import('../../../../tools/saved-html/shapes.ts');
const { definition: bundle } = await import('../../src/definition.ts');
// What a page is handed says no shapes, and the probe needs them to take each setting.
const source = withShapes(bundle as never, atomShapes() as never) as never as typeof bundle;
const { drawBlock } = await import('../../src/render/draw-block.ts');
const { renderBlockToHtml } = await import('../../src/server/render-html.ts');

/** The atom as taken over, after `put` has changed the server's HTML of it while nothing looked. */
const taken = async (name: string, props: object, text: object, put: (atom: Element) => void): Promise<Element> => {
  const card = (source.entries as Record<string, unknown>)[name];
  const given = { definition: probeOf(source, card as never), id: 'zq', block: 'zq-probe', props, text, language: 'en' } as never;
  const parsed = new DOMParser().parseFromString(renderBlockToHtml(given), 'text/html').body;
  put(parsed.querySelector(`ir-${name}`) as Element);
  const host = document.createElement('main');
  host.innerHTML = parsed.innerHTML;
  document.body.replaceChildren(host);
  drawBlock(host.firstElementChild as HTMLElement, given);
  await new Promise(done => setTimeout(done, 30));
  return host.querySelector(`ir-${name}`) as Element;
};
const part = (atom: Element, tag: string, attributes: Record<string, string>): void => {
  const made = atom.ownerDocument.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) made.setAttribute(name, value);
  made.textContent = 'Not a bank';
  atom.append(made);
};
const count = (atom: Element, selector: string): number => atom.querySelectorAll(`:scope > ${selector}`).length;
const bank = (atom: Element): boolean => atom.innerHTML.includes('Not a bank');
const seen: Record<string, unknown> = {};

{
  const atom = await taken('option', { value: 'v' }, { label: 'L' }, atom => {
    part(atom, 'span', { 'data-ir-lead': '' });
    part(atom, 'span', { 'data-ir-lead': '' });
  });
  seen['leads'] = { leads: count(atom, '[data-ir-lead]'), bank: bank(atom) };
}
{
  const atom = await taken('option', { value: 'v', icon: 'close' }, { label: 'L' }, atom => {
    part(atom, 'span', { 'data-ir-icon': 'close' });
    part(atom, 'span', { 'data-ir-icon': 'check' });
  });
  seen['icons'] = { icons: count(atom, '[data-ir-icon]'), bank: bank(atom) };
}
{
  const atom = await taken('option', { value: 'v' }, { label: 'L', hint: 'H' }, atom => atom.querySelector('[data-ir-hint]')?.setAttribute('aria-hidden', 'true'));
  seen['hint'] = atom.querySelector('[data-ir-hint]')?.getAttribute('aria-hidden') ?? null;
}
{
  const atom = await taken('select', { name: 'n', field: 'f' }, { label: 'L', description: 'D' }, atom => {
    atom.querySelector('[data-ir-description]')?.setAttribute('aria-hidden', 'true');
    part(atom, 'span', { 'data-ir-description': '' });
    part(atom, 'a', { 'data-ir-description': '', href: 'https://example.org/' });
  });
  seen['lines'] = { lines: [...atom.querySelectorAll(':scope > [data-ir-description]')].map(one => `${one.localName} ${one.textContent} ${one.getAttribute('aria-hidden')}`), bank: bank(atom) };
}
{
  const atom = await taken('select', { name: 'n', field: 'f' }, { label: 'L' }, atom => {
    part(atom, 'span', { 'data-ir-description': '' });
    part(atom, 'span', { 'data-ir-reason': '' });
    part(atom, 'label', { 'data-ir-hint': '' });
  });
  seen['none'] = { labels: count(atom, 'label'), bank: bank(atom) };
}
{
  const atom = await taken('select', { name: 'n', field: 'f', labelplace: 'above' }, { label: 'L' }, atom => atom.querySelector('label')?.setAttribute('aria-hidden', 'true'));
  seen['label'] = atom.querySelector('label')?.getAttribute('aria-hidden') ?? null;
}

{
  const atom = await taken('select', { name: 'n', field: 'f' }, { label: 'L', description: 'D' }, () => {});
  const line = atom.querySelector('[data-ir-description]') as Element;
  seen['tied'] = (atom.querySelector('select')?.getAttribute('aria-describedby') ?? '').split(' ').includes(line.id);
}
{
  const atom = await taken('link', { to: '/a' }, { label: 'L' }, atom => {
    atom.querySelector('a')?.setAttribute('role', 'link');
    atom.querySelector('a')?.setAttribute('tabindex', '0');
    atom.setAttribute('disabled', 'false');
  });
  seen['link'] = atom.querySelector('a')?.getAttribute('role') ?? null;
}

process.stdout.write(`${JSON.stringify(seen)}\n`);
await window.happyDOM.close();
