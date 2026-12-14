/**
 * An image with a picture for each brand (#134), in a real DOM (happy-dom) with the generated brand stylesheet.
 * Run in its own process by `brand-pictures.test.ts`. It prints one JSON line with what it saw.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere' });
const names = ['document', 'HTMLElement', 'HTMLImageElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
const { definition } = await import('../../src/definition.ts');
const { useDefinition } = await import('../../src/defaults.ts');
const { holdPictures } = await import('../../src/blocks/pictures.ts');
useDefinition(definition);
defineRegistered();

// The generated brand stylesheet's rules for the logo, as written: each brand sets which picture shows, and each picture's class
// reads it. happy-dom cannot read the whole stylesheet, so only these lines are taken from it.
const brands = readFileSync(join(ROOT, 'generated', 'web', 'brands.css'), 'utf8');
const gates = [...brands.matchAll(/((?:^|\n)(?::root, :host|\[data-brand="[a-z]+"\])[^{]*)\{([^}]*)\}/g)].map(([, gate, body]) => {
  const settings = (body ?? '').split('\n').filter(line => line.includes('--ir-img-logo-'));
  return `${(gate ?? '').split(',')[0]?.trim()}{${settings.join('')}}`;
});
const rules = brands.split('\n').filter(line => line.startsWith('.ir-img-logo-'));
const style = document.createElement('style');
style.textContent = [...gates, ...rules].join('\n');
document.head.append(style);

const wait = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 30));
/** Each picture of the block: its brand key, whether it has its address, and whether it holds it back. */
const seen = (block: Element): { key: string; src: boolean; held: boolean }[] =>
  [...block.querySelectorAll('img')].map(img => ({ key: (img.className.match(/ir-img-logo-(\w+)/) ?? [])[1] ?? '', src: img.hasAttribute('src'), held: img.hasAttribute('data-ir-src') }));

// A logo on a page in brand a: only the default picture has its address.
const page = document.createElement('div');
page.dataset.brand = 'a';
document.body.append(page);
const logo = document.createElement('ir-image');
logo.setAttribute('name', 'logo');
page.append(logo);
await wait();
const inA = seen(logo);

// Brand b is chosen: its picture gets its address. Nothing loads in happy-dom, so the default, not loaded, is held again.
page.dataset.brand = 'b';
await wait();
const inB = seen(logo);

// Drawn off the page first, as the page drawer does, then put on the page in brand c.
const off = document.createElement('ir-image');
off.setAttribute('name', 'logo');
const third = document.createElement('div');
third.dataset.brand = 'c';
third.append(off);
document.body.append(third);
await wait();
const drawnOff = seen(off);

// Held back by `loads: false`, then let load: only the brand's own picture gets its address.
const shut = document.createElement('ir-image');
shut.setAttribute('name', 'logo');
shut.setAttribute('loads', 'false');
const fourth = document.createElement('div');
fourth.dataset.brand = 'b';
fourth.append(shut);
document.body.append(fourth);
await wait();
const shutSeen = seen(shut);
shut.setAttribute('loads', 'true');
await wait();
const openSeen = seen(shut);

// In a hidden part, a newly chosen brand's picture stays held until the part is shown.
const hiddenPart = document.createElement('div');
hiddenPart.dataset.brand = 'a';
hiddenPart.hidden = true;
const tucked = document.createElement('ir-image');
tucked.setAttribute('name', 'logo');
hiddenPart.append(tucked);
document.body.append(hiddenPart);
await wait();
hiddenPart.dataset.brand = 'c';
await wait();
const tuckedSeen = seen(tucked);
// What a tab panel does when it is shown.
hiddenPart.hidden = false;
holdPictures(hiddenPart, false, new WeakSet());
const tuckedOpen = seen(tucked);

// A picture inside rich text holds the other brands' pictures too.
const rich = document.createElement('ir-rich-text') as HTMLElement & { value: unknown };
const fifth = document.createElement('div');
fifth.dataset.brand = 'c';
document.body.append(fifth);
fifth.append(rich);
rich.value = [{ image: 'logo' }];
await wait();
const richSeen = seen(rich);

console.log(JSON.stringify({ inA, inB, drawnOff, shutSeen, openSeen, tuckedSeen, tuckedOpen, richSeen }));
await window.happyDOM.close();
process.exit(0);
