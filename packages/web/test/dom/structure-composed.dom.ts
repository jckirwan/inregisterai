/**
 * The structure group composed (0055): alert, breadcrumb and navbar, each a composition of atoms with looks and behaviours,
 * drawn by the live runtime in a fake DOM (happy-dom), and the navbar again on a server. Each is held to what the coded block
 * did: its ARIA, its keyboard, its words, its print mark, and a redraw that keeps every element. Run in its own process by
 * `structure-composed.test.ts`. Prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/atoms', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
if (!('IntersectionObserver' in globalThis)) Reflect.set(globalThis, 'IntersectionObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} });

/** Anything said on the console. */
const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { renderPageToHtml } = await import('../../src/server/render-html.ts');
const { generate } = await import('../../../generate/src/index.ts');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };

const bind = (path: string): unknown => ({ $bind: path });
const link = (to: string, label: string): unknown => ({ use: 'link', props: { to }, text: { label } });
const page = {
  name: 'structure-test',
  level: 'page',
  kind: 'composition',
  route: '/structure-test',
  purpose: 'Test page.',
  frame: 'plain',
  content: { key: 'structure-test', handedIn: true, shape: { type: 'object', properties: Object.fromEntries(['word'].map(name => [name, {}])) } },
  composition: [
    {
      use: 'alert',
      props: { tone: 'danger' },
      text: { headline: 'Payment failed', toneword: 'Error' },
      slots: { body: [{ use: 'text', text: { text: 'Try another card.' } }], actions: [{ use: 'button', text: { label: 'Retry' } }] },
    },
    { use: 'alert', props: { announce: 'now' }, text: { headline: 'Saved', toneword: { $bind: 'content.word' } } },
    { use: 'breadcrumb', text: { label: 'Breadcrumb' }, slots: { items: [link('/', 'Home'), link('/atoms', 'Atoms'), link('/atoms/table', 'Table')] } },
    {
      use: 'navbar',
      text: { label: 'Main', togglelabel: 'Menu' },
      slots: {
        brand: [{ use: 'text', text: { text: 'Brand words' } }],
        links: [link('/', 'Home'), link('/atoms', 'Atoms'), { use: 'divider' }, link('/elsewhere', 'Here')],
        actions: [{ use: 'button', text: { label: 'Sign in' } }],
      },
    },
    { use: 'navbar', props: { toggletap: 'roomy' }, text: { label: 'Other', togglelabel: 'Menu' }, slots: { links: [link('/', 'Home')] } },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, [page.name]: page } };
const target = document.createElement('div');
document.body.append(target);
const drawn = drawPage(target, { definition: definition as never, page: page.name, content: { word: 'Info' } });
const tick = (ms = 0): Promise<void> => new Promise(done => setTimeout(done, ms));
const $ = <E extends Element = HTMLElement>(selector: string, inside: ParentNode | null = target): E => (inside ?? target).querySelector(selector) as E;
const $$ = (selector: string, inside: ParentNode | null = target): HTMLElement[] => [...(inside ?? target).querySelectorAll<HTMLElement>(selector)];
const attr = (element: Element | null | undefined, name: string): string | null => element?.getAttribute(name) ?? null;
const seen: Record<string, unknown> = {};
await tick(150);

// ---- alert ----
{
  const [first, second] = $$('ir-card');
  const head = first?.querySelector('ir-text:not([unseen])');
  seen['alert'] = {
    role: attr(first, 'role'),
    named: attr(first, 'aria-labelledby') === head?.id && head?.id !== '',
    edge: (first?.className ?? '').includes('ir:border-s-ir-danger'),
    icon: attr(first?.querySelector('ir-icon'), 'tone'),
    symbol: first?.querySelector('ir-icon [data-ir-icon]')?.getAttribute('data-ir-icon'),
    word: attr(first?.querySelector('ir-text[unseen]'), 'text'),
    headline: attr(head, 'text'),
    body: (first?.querySelector('ir-stack[look="quiet"]')?.textContent ?? '').includes('Try another card.'),
    action: attr(first?.querySelector('ir-button'), 'label'),
    liveRegions: first?.nextElementSibling?.localName === 'ir-announce' ? 1 : 0,
    defaultTone: attr(second?.querySelector('ir-icon'), 'tone'),
    emptySlots: second?.querySelectorAll('ir-stack[look="quiet"], ir-row ir-row').length,
    spoken: { urgency: attr($('ir-announce'), 'urgency'), words: $('ir-announce output')?.textContent },
  };
}

// ---- breadcrumb ----
{
  const nav = $('nav[aria-label="Breadcrumb"]');
  const links = $$('ir-link', nav);
  seen['breadcrumb'] = {
    list: attr(nav?.querySelector('ir-list'), 'role'),
    items: links.map(one => attr(one, 'role')),
    current: links.map(one => one.querySelector('a')?.getAttribute('aria-current') ?? null),
    separators: links.map(one => (one.nextElementSibling?.matches('[data-ir-separator][aria-hidden=true]') === true ? 1 : 0)),
    print: attr(nav?.closest('ir-region'), 'data-ir-print'),
  };
}

// ---- navbar ----
{
  const header = $('header');
  const region = header?.closest('ir-region') as HTMLElement;
  const panel = $('ir-region[data-ir-fold]');
  const nav = panel?.querySelector('nav');
  const toggle = $('ir-icon-button[data-ir-fold-toggle]');
  const button = toggle?.querySelector('button') as HTMLButtonElement;
  const before = $$('*').length;
  const state = (): unknown => ({ expanded: attr(button, 'aria-expanded'), open: panel?.hasAttribute('data-ir-open') });
  seen['navbarShape'] = {
    header: header !== null,
    container: region?.style.containerType,
    navLabel: attr(nav, 'aria-label'),
    controls: attr(button, 'aria-controls') === panel?.id && panel?.id !== '',
    toggleLabel: attr(button, 'aria-label'),
    toggleIcon: attr(toggle, 'icon'),
    fold: [attr(panel, 'data-ir-fold'), attr(toggle, 'data-ir-fold-toggle')],
    links: $$('a', nav).map(one => one.textContent),
    current: $$('a', nav).map(one => one.getAttribute('aria-current')),
    look: (panel?.className ?? '').includes('ir:@2xl:grow'),
    brand: (header?.querySelector('ir-row[look="brand"]')?.textContent ?? '').includes('Brand words'),
    action: attr(header?.querySelector('ir-button'), 'label'),
    print: attr(region, 'data-ir-print'),
    tap: [attr(toggle, 'tap'), attr($$('ir-icon-button[data-ir-fold-toggle]')[1], 'tap')],
  };
  seen['navbarClosed'] = state();
  button.click();
  await tick();
  seen['navbarOpen'] = state();
  // Escape inside the open links folds them, and focus goes back to the button.
  $('a', nav)?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  await tick();
  seen['navbarEscape'] = { ...(state() as object), focusBack: document.activeElement === button };
  // Escape on the button itself folds them too.
  button.click();
  await tick();
  button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  await tick();
  seen['navbarEscapeOnButton'] = state();
  // A redraw with new content keeps every element: nothing is drawn again.
  const kept = $$('*');
  drawPage(target, { definition: definition as never, page: page.name, content: { word: 'Note' } });
  await tick(150);
  seen['redraw'] = { same: kept.every(one => one.isConnected), before, after: $$('*').length, spoken: $('ir-text[unseen]', $$('ir-card')[1])?.getAttribute('text') };
}

// ---- a page drawn on a server: folded by CSS before any script runs ----
{
  // The page drawn in the browser above leaves first, so the server draws the only copy, as a server does.
  target.remove();
  const html = renderPageToHtml({ definition: definition as never, page: page.name, content: { word: "Info" } });
  const box = document.createElement('div');
  box.innerHTML = html;
  seen['server'] = {
    fold: attr(box.querySelector('ir-region[data-ir-fold]'), 'data-ir-fold'),
    open: box.querySelector('ir-region[data-ir-fold]')?.hasAttribute('data-ir-open'),
    toggle: attr(box.querySelector('[data-ir-fold-toggle]'), 'data-ir-fold-toggle'),
    expanded: attr(box.querySelector('[data-ir-fold-toggle] button'), 'aria-expanded'),
    current: [...box.querySelectorAll('nav[aria-label="Breadcrumb"] a')].map(one => one.getAttribute('aria-current')),
  };
}

void drawn;
console.log(JSON.stringify({ ...seen, errors }));
