/**
 * The region a page is written for (record 0164), in a real DOM (happy-dom). Run in its own process by `region.test.ts`.
 * It prints one JSON line with what each page said.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere' });
const names = ['document', 'HTMLElement', 'HTMLImageElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { definition } = await import('../../src/definition.ts');
const { definePage } = await import('../../src/render/page-element.ts');
type WebDefinition = import('../../src/definition.ts').WebDefinition;
type IrPage = import('../../src/render/page-element.ts').IrPage;
definePage();

/** A page with a date an atom writes on its own, and a word beside it, so both are seen to stay or change. */
const withPage = (manifest: object): WebDefinition =>
  ({
    ...definition,
    manifest: { ...definition.manifest, ...manifest },
    entries: { ...definition.entries, 'day-page': { name: 'day-page', level: 'page', kind: 'composition', purpose: 'A day.', route: '/day', composition: [{ use: 'date-time', props: { value: '2026-02-03' } }] } },
  }) as unknown as WebDefinition;

const wait = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 60));
const day = (page: Element): string => page.querySelector('time')?.textContent ?? '';

const page = document.createElement('ir-page') as unknown as IrPage;
page.setAttribute('page', 'day-page');
page.setAttribute('lang', 'en');
page.definition = withPage({});
document.body.append(page as never);
await wait();
const none = day(page);
const unmarked = page.getAttribute('data-ir-locale');

// The registry says a default region: the open page follows, in the element it already has.
const element = page.querySelector('time');
page.definition = withPage({ regions: ['NZ', 'US'], defaultRegion: 'NZ' });
await wait();
const standard = day(page);
const sameElement = page.querySelector('time') === element;

// The reader's own region wins, and one the definition does not list is written for too.
page.setAttribute('region', 'US');
await wait();
const readers = day(page);
page.setAttribute('region', 'GB');
await wait();
const unlisted = day(page);
page.removeAttribute('region');
await wait();
const back = day(page);

// A change of language alone reaches the atom too.
page.setAttribute('lang', 'es');
await wait();
const spanish = day(page);

console.log(JSON.stringify({ none, unmarked, standard, sameElement, readers, unlisted, back, spanish }));
process.exit(0);
