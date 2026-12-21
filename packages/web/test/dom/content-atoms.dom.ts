/**
 * Rich text with headings, lists and pictures, the busy size, badge and tag steps and the image ring and glow, in a real
 * DOM (happy-dom). Run in its own process by `content-atoms.test.ts`. It prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
const { fromContentfulRichText } = await import('../../src/adapters/contentful.ts');
const { definition } = await import('../../src/definition.ts');
const { useDefinition } = await import('../../src/defaults.ts');
useDefinition(definition);
defineRegistered();

const warnings: string[] = [];
console.warn = (message: unknown) => {
  warnings.push(String(message));
};

function place(tag: string, attributes: Record<string, string>): HTMLElement {
  const wrap = document.createElement('div');
  wrap.setAttribute('lang', 'en');
  const block = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) block.setAttribute(name, value);
  wrap.append(block);
  document.body.append(wrap);
  return block;
}

/** A short outline of what was drawn: each element by tag, with its words or its children. */
function outline(node: Element): unknown {
  const kids = [...node.children];
  if (kids.length === 0) return `${node.tagName.toLowerCase()}:${node.textContent ?? ''}`;
  return { [node.tagName.toLowerCase()]: kids.map(outline) };
}

// A CMS document with a heading, a bulleted list with a list inside, a numbered list, a picture, and a table it cannot draw.
const text = (value: string): unknown => ({ nodeType: 'text', value, marks: [], data: {} });
const paragraph = (...content: unknown[]): unknown => ({ nodeType: 'paragraph', data: {}, content });
const item = (...content: unknown[]): unknown => ({ nodeType: 'list-item', data: {}, content });
const value = fromContentfulRichText(
  {
    nodeType: 'document',
    data: {},
    content: [
      { nodeType: 'heading-2', data: {}, content: [text('What we cook')] },
      paragraph(text('Every day:')),
      { nodeType: 'unordered-list', data: {}, content: [item(paragraph(text('Bread')), { nodeType: 'unordered-list', data: {}, content: [item(paragraph(text('Rye')))] }), item(paragraph(text('Soup')))] },
      { nodeType: 'ordered-list', data: {}, content: [item(paragraph(text('Order'))), item(paragraph(text('Eat')))] },
      { nodeType: 'embedded-asset-block', data: { target: { sys: { id: 'hill' } } }, content: [] },
      { nodeType: 'table', data: {}, content: [] },
    ],
  },
  { warn: () => {}, image: target => ((target as { sys?: { id?: string } }).sys?.id === 'hill' ? 'landscape' : undefined) },
);
const rich = place('ir-rich-text', {});
(rich as unknown as { value: unknown }).value = value;
const richText = {
  outline: [...rich.children].map(outline),
  picture: rich.querySelector('img')?.getAttribute('alt') ?? null,
  heading: rich.querySelector('h2')?.className ?? '',
  warned: warnings.filter(message => message.includes('rich-text')),
};

// A picture that is not registered is left out with a warning, and a heading of a level rich text does not draw is a paragraph.
warnings.length = 0;
const odd = place('ir-rich-text', { value: JSON.stringify([{ image: 'nowhere' }, { heading: 1, parts: [{ text: 'Big' }] }, { item: 'bullets', depth: 3, parts: [{ text: 'Deep' }] }]) });
const oddText = { outline: [...odd.children].map(outline), warned: warnings.filter(message => message.includes('rich-text')).length };

// The busy ring: the shared icon size, or a step of the icon scale.
const ringClass = (block: HTMLElement): string => block.querySelector('[aria-hidden="true"]')?.className ?? '';
const busy = { plain: ringClass(place('ir-busy', { label: 'Loading' })), huge: ringClass(place('ir-busy', { label: 'Loading', size: 'huge' })), typed: ringClass(place('ir-busy', { label: 'Loading', size: '40px' })) };

// Badges and tags.
const inner = (block: HTMLElement): HTMLElement | null => block.querySelector('span');
const badgePlain = inner(place('ir-badge', { label: 'New' }))?.className ?? '';
const badgeSteps = inner(place('ir-badge', { label: 'New', size: 'body', face: 'code', paddinginline: '3', paddingblock: '2' }))?.className ?? '';
// A tag with something at its end, as the removable-tag recipe puts its icon button there (#268).
const tagWith = ((): HTMLElement => {
  const wrap = document.createElement('div');
  const block = document.createElement('ir-tag');
  block.setAttribute('label', 'Red');
  const end = document.createElement('ir-button');
  end.setAttribute('iconframe', 'square');
  end.setAttribute('icon', 'close');
  end.setAttribute('label', 'Remove red');
  block.append(end);
  wrap.append(block);
  document.body.append(wrap);
  return block;
})();
const tagPlain = place('ir-tag', { label: 'Red', fill: 'data-2' });
const tag = {
  withButton: { classes: inner(tagWith)?.className ?? '', button: inner(tagWith)?.querySelector(':scope > span + ir-button button')?.getAttribute('aria-label') ?? null, missing: tagWith.dataset['irMissing'] ?? null },
  plain: { classes: inner(tagPlain)?.className ?? '', button: tagPlain.querySelector('button') !== null, missing: tagPlain.dataset['irMissing'] ?? null },
};

// The image ring and glow.
const imgClass = (block: HTMLElement): string => block.querySelector('img')?.className ?? '';
const image = {
  plain: imgClass(place('ir-image', { name: 'landscape' })),
  halo: imgClass(place('ir-image', { name: 'landscape', round: 'round', ratio: 'square', width: 'avatar', ring: 'thin', glow: 'soft' })),
  glowOnly: imgClass(place('ir-image', { name: 'landscape', glow: 'strong' })),
};

// Both kinds of picture together (0031): a content picture keeps the ring, glow and round shape, and rich text draws a
// resolved asset on a listed host, leaving out one from another host.
warnings.length = 0;
const roundFromContent = place('ir-image', { round: 'round', ratio: 'square', ring: 'thin', glow: 'soft' });
Reflect.set(roundFromContent, 'picture', { src: 'https://pictures.example.com/team.jpg', alt: 'The team', width: 640, height: 640 });
const asset = (id: string, url: string): unknown => ({ nodeType: 'embedded-asset-block', data: { target: { sys: { id }, fields: { description: `Photo ${id}`, file: { url } } } }, content: [] });
const mixed = place('ir-rich-text', {});
const mixedValue = fromContentfulRichText({ nodeType: 'document', data: {}, content: [asset('listed', '//pictures.example.com/a.jpg'), asset('other', '//cdn.example.net/b.jpg')] }, { warn: () => {} });
(mixed as unknown as { value: unknown }).value = mixedValue;
const both = {
  image: { classes: imgClass(roundFromContent), alt: roundFromContent.querySelector('img')?.getAttribute('alt') ?? null, src: roundFromContent.querySelector('img')?.getAttribute('src') ?? null },
  rich: { pictures: [...mixed.querySelectorAll('img')].map(img => [img.getAttribute('src'), img.getAttribute('alt')]), leftOut: mixedValue.filter(block => block.leftOut !== undefined).length },
};

console.log(JSON.stringify({ richText, oddText, busy, badgePlain, badgeSteps, tag, image, both }));
