/**
 * Links that are off, a waiting link, the current mark, a picture as a button and the new settings of tags, badges, keys and
 * dots (0196). Drawn by the live runtime in a fake DOM (happy-dom). Run in its own process by `button-looks.test.ts`.
 * Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLImageElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { useDefinition } = await import('../../src/defaults.ts');
const { definition: bundle } = await import('../../src/definition.ts');

const composition = [
  { use: 'link', props: { to: '/', disabled: true, weight: 'bold', underline: 'hover', currentmark: 'fill' }, text: { label: 'Off', reason: 'Sign in first' } },
  { use: 'outside-link', props: { href: 'https://example.com', waiting: true }, text: { label: 'Get the file' } },
  { use: 'button', props: { current: true, waitingplace: 'beside', fullwidth: true }, text: { label: 'Today' } },
  { use: 'button', slots: { picture: [{ use: 'image', props: { name: 'logo' } }] }, text: { label: 'Open the picture' } },
  { use: 'tag', props: { disabled: true, density: 'compact' }, text: { label: 'Red', reason: 'Sold out' } },
  { use: 'badge', props: { icon: 'info', tone: 'accent', maxwidth: 'short', ring: 'thin' }, text: { label: 'new' } },
  { use: 'key', props: { icon: 'info', iconalone: true, weight: 'bold' }, text: { label: 'Command' } },
  { use: 'region', props: { kind: 'side', look: 'side', currentmark: 'bar' }, slots: { body: [] } },
  { use: 'layer', props: { overhang: true }, slots: { top: [{ use: 'badge', text: { label: 'New' } }] } },
  { use: 'status-dot', props: { state: 'online', tone: 'accent', iconsize: 'large', ring: 'thin' }, text: { label: 'Unread' } },
];
const page = { name: 'button-looks-test', level: 'page', kind: 'composition', route: '/button-looks-test', purpose: 'Test page.', frame: 'plain', composition };
const definition = { ...bundle, entries: { ...bundle.entries, [page.name]: page } };
useDefinition(definition as never);
const target = document.createElement('div');
document.body.append(target);
drawPage(target, { definition: definition as never, page: page.name, language: 'en', onAction: () => {} });
// Past the brand's short wait, so the spinner is drawn.
await new Promise<void>(done => setTimeout(done, 400));

const off = target.querySelector('ir-link a');
const busy = target.querySelector('ir-outside-link a');
const [chosen, pictured] = [...target.querySelectorAll('ir-button')];
const classes = (at: Element | null | undefined): string[] => [...(at?.classList ?? [])];
const seen = {
  off: { href: off?.getAttribute('href') ?? null, role: off?.getAttribute('role'), tab: off?.getAttribute('tabindex'), disabled: off?.getAttribute('aria-disabled'), described: (off?.getAttribute('aria-describedby') ?? '') !== '', line: classes(off).includes('ir:hover:underline') },
  busy: [...(busy?.children ?? [])].filter(part => !part.hasAttribute('data-ir-ring')).map(part => part.classList.contains('ir:opacity-0')),
  chosen: { current: chosen?.querySelector('button')?.getAttribute('aria-current'), mark: classes(chosen?.querySelector('button')).includes('ir-current-bar') },
  pictured: { name: pictured?.querySelector('button')?.getAttribute('aria-label'), holds: pictured?.querySelector('button > ir-image') !== null },
  tag: { off: classes(target.querySelector('ir-tag > span')).includes('ir-tag-off'), reason: target.querySelector('ir-tag > [data-ir-reason]')?.textContent },
  badge: { tone: classes(target.querySelector('ir-badge > span')).includes('ir-tone-accent'), symbol: target.querySelector('ir-badge [data-ir-icon]') !== null },
  key: { words: target.querySelector('ir-key kbd')?.textContent, unseen: target.querySelector('ir-key kbd span.ir\\:sr-only') !== null },
  apart: classes(target.querySelector('ir-region')).includes('ir-current-apart'),
  edge: classes(target.querySelector('ir-layer > ir-badge')).includes('ir:start-1/2'),
  dot: classes(target.querySelector('ir-status-dot span')).filter(name => ['ir-iconsize-large', 'ir-dot-tone', 'ir-ring-thin'].includes(name)),
};
console.log(JSON.stringify({ seen, errors }));
