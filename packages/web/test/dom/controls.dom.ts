/**
 * Round three controls and pictures (#138, #140, #141, #149, #150), drawn in a real DOM (happy-dom). Run in its own process
 * by `controls.test.ts`. It prints one JSON line of what was seen.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere' });
const names = ['document', 'HTMLElement', 'HTMLImageElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'KeyboardEvent', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'MutationObserver'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
const { definition } = await import('../../src/definition.ts');
const { useDefinition } = await import('../../src/defaults.ts');
useDefinition(definition);
defineRegistered();

function make(tag: string, attributes: Readonly<Record<string, string>> = {}): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  document.body.append(element);
  return element;
}
const classes = (element: Element | null | undefined): string[] => [...(element?.classList ?? [])];
const anchor = (element: HTMLElement) => {
  const link = element.querySelector('a');
  return { target: link?.getAttribute('target') ?? null, rel: link?.getAttribute('rel') ?? null, name: link?.textContent ?? '', hint: link?.querySelector('[data-ir-newwindow]')?.className ?? null, icon: link?.querySelector('[data-ir-newwindow-icon]')?.getAttribute('aria-hidden') ?? null, classes: classes(link) };
};

// #140: a new tab, only with its hint; the name's own look; no line only with a heavy weight.
const newTab = make('outside-link', { label: 'Profile', href: 'https://example.com', opens: 'new', newwindowlabel: 'opens in a new window' });
const newTabNoHint = make('outside-link', { label: 'Profile', href: 'https://example.com', opens: 'new' });
const newTabOwnIcon = make('outside-link', { label: 'Profile', href: 'https://example.com', icon: 'next', opens: 'new', newwindowlabel: 'opens in a new window' });
const pageNewWindow = make('link', { label: 'Pricing', to: '/pricing', opens: 'new', newwindowlabel: 'opens in a new window' });
const pageHere = make('link', { label: 'Pricing', to: '/pricing', opens: 'here', newwindowlabel: 'opens in a new window' });
const sameTab = make('outside-link', { label: 'Profile', href: 'https://example.com' });
const bareBold = make('outside-link', { label: 'Reference', href: 'https://example.com', weight: 'bold', underline: 'none', size: 'lede', face: 'heading', case: 'upper' });
const bareRegular = make('outside-link', { label: 'Reference', href: 'https://example.com', underline: 'none' });
// #141: an icon's own tone and size, a bare close symbol, a text button as short as its words.
const tonedLink = make('outside-link', { label: 'Read', href: 'https://example.com', look: 'button', emphasis: 'quiet', icon: 'next', icontone: 'accent', iconsize: 'large' });
const tonedPrimary = make('outside-link', { label: 'Read', href: 'https://example.com', look: 'button', icon: 'next', icontone: 'accent' });
const tonedButton = make('button', { label: 'Next', emphasis: 'secondary', icon: 'next', icontone: 'accent', iconsize: 'small' });
const plainClose = make('button', { iconframe: 'square', icon: 'close', label: 'Close' });
const bareClose = make('button', { iconframe: 'square', icon: 'close', label: 'Close', emphasis: 'text', icontone: 'accent' });
const quietClose = make('button', { iconframe: 'square', icon: 'close', label: 'Close', emphasis: 'quiet' });
const shortText = make('button', { label: 'View details', emphasis: 'text', reach: 'words' });
const shortLoud = make('button', { label: 'View details', reach: 'words' });
// #283 (0065): a link keeps its underline class and adds only a rule keyed on a nav; the arrow of a button that opens a box reads the brand's size and gap.
const navLink = make('link', { label: 'Docs', to: '/docs' });
const opener = make('button', { label: 'Open', expands: 'true' });
const bareOpener = make('button', { label: 'Open', emphasis: 'text', expands: 'true' });
// #149: weight, corners and no edge on a tag and a badge.
const softTag = make('tag', { label: 'Design', fill: 'data-2', weight: 'regular', round: 'control', edge: 'none' });
const edgeNoFill = make('tag', { label: 'Design', edge: 'none' });
const plainTag = make('tag', { label: 'Design' });
const softBadge = make('badge', { label: 'Owner', weight: 'bold', round: 'none' });
const plainBadge = make('badge', { label: 'Owner' });
// #150 and #138: a picture cut to a height, placed, and a link to its full size; a picture from an answer that arrives later.
const picture = { src: 'https://pictures.example.com/shot.png', alt: 'The home page', width: 800, height: 1600 };
const capped = make('image', { maxheight: 'regular', place: 'top' });
(capped as unknown as { picture: unknown }).picture = picture;
const logo = make('image', { place: 'end' });
(logo as unknown as { picture: unknown }).picture = picture;
// #268: the image draws no link; a picture that is a link is an outside-link holding the image.
const pictureLink = (attributes: Readonly<Record<string, string>>): HTMLElement => {
  const shown = document.createElement('ir-image');
  (shown as unknown as { picture: unknown }).picture = picture;
  const link = document.createElement('ir-outside-link');
  for (const [name, value] of Object.entries(attributes)) link.setAttribute(name, value);
  link.append(shown);
  document.body.append(link);
  return link;
};
const linked = pictureLink({ href: picture.src, opens: 'new', newwindowlabel: 'opens in a new window' });
const linkedNoHint = pictureLink({ href: picture.src });
const linkedHere = make('image', {});
(linkedHere as unknown as { picture: unknown }).picture = picture;
const pending = make('image', {});
const whilePending = { children: pending.children.length, missing: pending.dataset['irMissing'] ?? null, images: pending.querySelectorAll('img').length };
(pending as unknown as { picture: unknown }).picture = picture;
const answered = { src: pending.querySelector('img')?.getAttribute('src') ?? null, alt: pending.querySelector('img')?.getAttribute('alt') ?? null, missing: pending.dataset['irMissing'] ?? null };
const offList = make('image', {});
(offList as unknown as { picture: unknown }).picture = { src: 'https://elsewhere.example.org/a.png', alt: 'A photo' };

console.log(
  JSON.stringify({
    newTab: anchor(newTab),
    newTabNoHint: anchor(newTabNoHint),
    sameTab: anchor(sameTab),
    newTabOwnIcon: { icons: newTabOwnIcon.querySelectorAll('[data-ir-icon]').length, own: newTabOwnIcon.querySelector('[data-ir-newwindow-icon]') === null },
    pageNewWindow: anchor(pageNewWindow),
    pageHere: anchor(pageHere),
    bareBold: anchor(bareBold).classes,
    bareRegular: anchor(bareRegular).classes,
    tonedLink: classes(tonedLink.querySelector('[data-ir-icon]')),
    tonedPrimary: classes(tonedPrimary.querySelector('[data-ir-icon]')),
    tonedButton: classes(tonedButton.querySelector('[data-ir-icon]')),
    plainClose: classes(plainClose.querySelector('button')),
    bareClose: { button: classes(bareClose.querySelector('button')), icon: classes(bareClose.querySelector('[data-ir-icon]')), name: bareClose.querySelector('button')?.getAttribute('aria-label') },
    quietClose: classes(quietClose.querySelector('button')),
    shortText: classes(shortText.querySelector('button')),
    shortLoud: classes(shortLoud.querySelector('button')),
    navLink: classes(navLink.querySelector('a')),
    opener: classes(opener.querySelector('[data-ir-icon]')),
    bareArrow: classes(bareOpener.querySelector('[data-ir-icon]')),
    bareOpenerButton: classes(bareOpener.querySelector('button')),
    openerButton: classes(opener.querySelector('button')),
    softTag: classes(softTag.querySelector('span')),
    edgeNoFill: classes(edgeNoFill.querySelector('span')),
    plainTag: classes(plainTag.querySelector('span')),
    softBadge: classes(softBadge.querySelector('span')),
    plainBadge: classes(plainBadge.querySelector('span')),
    capped: classes(capped.querySelector('img')),
    logo: classes(logo.querySelector('img')),
    linked: { ...anchor(linked), img: linked.querySelector('a img')?.getAttribute('alt') ?? null, href: linked.querySelector('a')?.getAttribute('href') ?? null, links: linked.querySelectorAll('a').length, underline: classes(linked.querySelector('a')).some(name => name.includes('underline')) },
    linkedNoHint: { ...anchor(linkedNoHint), links: linkedNoHint.querySelectorAll('a').length },
    linkedHere: { links: linkedHere.querySelectorAll('a').length, images: linkedHere.querySelectorAll('img').length },
    whilePending,
    answered,
    offList: { images: offList.querySelectorAll('img').length, missing: offList.dataset['irMissing'] ?? null },
  }),
);
