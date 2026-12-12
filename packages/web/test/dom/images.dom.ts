/**
 * Images drawn by name, in a real DOM (happy-dom). Run in its own process by `images.test.ts`.
 * It draws the sample's own images, then a small definition of its own, and prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
const { definition } = await import('../../src/definition.ts');
const { useDefinition } = await import('../../src/defaults.ts');
defineRegistered();

type Sample = typeof definition;
const fixture = {
  ...definition,
  words: { en: { 'pic.alt': 'A red door' }, es: { 'pic.alt': 'Una puerta roja' } },
  images: {
    items: {
      door: { alt: 'pic.alt', variants: { default: { url: '/assets/files/aa.png', width: 40, height: 20 } } },
      pair: { alt: 'pic.alt', variants: { default: { url: '/assets/files/bb.svg', width: 32, height: 32 }, b: { url: 'https://registry.example/assets/files/cc.svg', width: 64, height: 32 } } },
      mist: { decorative: true, variants: { default: { url: '/assets/files/dd.png', width: 10, height: 10 } } },
      mute: { alt: 'pic.nope', variants: { default: { url: '/assets/files/ee.png', width: 10, height: 10 } } },
    },
  },
} as unknown as Sample;

function draw(name: string, lang?: string): { imgs: Record<string, string | null>[]; missing: string | undefined; classes: string } {
  const wrap = document.createElement('div');
  if (lang !== undefined) wrap.setAttribute('lang', lang);
  const block = document.createElement('ir-image');
  block.setAttribute('name', name);
  wrap.append(block);
  document.body.append(wrap);
  const imgs = [...block.querySelectorAll('img')].map(img => ({
    class: img.getAttribute('class'),
    alt: img.getAttribute('alt'),
    src: img.getAttribute('src'),
    width: img.getAttribute('width'),
    height: img.getAttribute('height'),
    loading: img.getAttribute('loading'),
  }));
  return { imgs, missing: (block as HTMLElement).dataset['irMissing'], classes: block.getAttribute('class') ?? '' };
}

// The sample's own images, in the sample's own words.
const sampleLogoEn = draw('logo', 'en');
const sampleLogoEs = draw('logo', 'es');
const sampleLandscape = draw('landscape', 'en');
const sampleUnknown = draw('logoo', 'en');

useDefinition(fixture);
const door = draw('door', 'en');
const doorEs = draw('door', 'es');
const doorRegion = draw('door', 'es-MX');
const doorOther = draw('door', 'de');
const pair = draw('pair', 'en');
const mist = draw('mist', 'en');
const mute = draw('mute', 'en');
const toString = draw('constructor', 'en');
const none = draw('', 'en');

// A change of the name draws the new picture in the same block.
const wrap = document.createElement('div');
wrap.setAttribute('lang', 'en');
const block = document.createElement('ir-image');
block.setAttribute('name', 'door');
wrap.append(block);
document.body.append(wrap);
const first = block.querySelector('img')?.getAttribute('src');
block.setAttribute('name', 'mist');
const second = block.querySelector('img')?.getAttribute('src');

useDefinition(definition);

/** Draws a picture from content (0031), handed in as a property, or as JSON in the attribute. */
function drawPicture(picture: unknown, how: 'property' | 'attribute' = 'property', settings: Readonly<Record<string, string>> = {}): ReturnType<typeof draw> {
  const block = document.createElement('ir-image');
  for (const [name, value] of Object.entries(settings)) block.setAttribute(name, value);
  if (how === 'attribute') block.setAttribute('picture', JSON.stringify(picture));
  else Reflect.set(block, 'picture', picture);
  document.body.append(block);
  const imgs = [...block.querySelectorAll('img')].map(img => ({ class: img.getAttribute('class'), alt: img.getAttribute('alt'), src: img.getAttribute('src'), width: img.getAttribute('width'), height: img.getAttribute('height'), loading: img.getAttribute('loading') }));
  return { imgs, missing: (block as HTMLElement).dataset['irMissing'], classes: block.getAttribute('class') ?? '' };
}

const warned: string[] = [];
const warn = console.warn;
console.warn = (message: string) => void warned.push(message);
const pictures = {
  listed: drawPicture({ src: 'https://pictures.example.com/team.jpg', alt: 'The team', width: 640, height: 360 }),
  attribute: drawPicture({ src: 'https://pictures.example.com/team.jpg', alt: 'The team' }, 'attribute', { ratio: 'wide', fit: 'contain' }),
  otherHost: drawPicture({ src: 'https://elsewhere.example.org/team.jpg', alt: 'The team' }),
  plainHttp: drawPicture({ src: 'http://pictures.example.com/team.jpg', alt: 'The team' }),
  script: drawPicture({ src: 'javascript:alert(1)', alt: 'The team' }),
  noAlt: drawPicture({ src: 'https://pictures.example.com/team.jpg', alt: '  ' }),
  notObject: drawPicture('https://pictures.example.com/team.jpg'),
};
console.warn = warn;

console.log(JSON.stringify({ sampleLogoEn, sampleLogoEs, sampleLandscape, sampleUnknown, door, doorEs, doorRegion, doorOther, pair, mist, mute, toString, none, renamed: { first, second }, pictures, warned }));
