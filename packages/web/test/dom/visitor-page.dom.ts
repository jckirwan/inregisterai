/**
 * A mounted `ir-page` as the visitor changes under it (0075), in a fake DOM, run by `visitor-page.test.ts`: what is drawn,
 * typed and open before and after each change, on a page that needs a visitor and on one that does not. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'https://site.example/' });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'InputEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'matchMedia', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'HTMLImageElement', 'SVGElement', 'DocumentFragment', 'localStorage', 'sessionStorage'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
if (!('CSS' in globalThis)) Reflect.set(globalThis, 'CSS', { supports: () => false, escape: (text: string) => text });
if (!('IntersectionObserver' in globalThis)) Reflect.set(globalThis, 'IntersectionObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} });

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { definePage } = await import('../../src/render/page-element.ts');
const { createContractLayer } = await import('../../src/contract/layer.ts');
const { overlayStack } = await import('../../src/contract/overlays.ts');
const { visitorBundle } = await import('./visitor-def.ts');
definePage();

const settle = (): Promise<void> => new Promise(done => setTimeout(done, 40));
const report: Record<string, unknown> = {};

for (const needs of [true, false]) {
  for (const how of ['routine', 'site', 'message', 'sign out', 'sign out, then another']) {
    const built = visitorBundle(needs) as { contract: Record<string, never> };
    const { contract } = built;
    let cookie = 'ana';
    let out = false;
    const sent: unknown[] = [];
    const keepAs = `page-${needs}-${how}`;
    const layer = createContractLayer({
      client: {
        call: async (name: string, input: unknown) => (sent.push({ name, input }), { name: `data of ${cookie}` }),
        session: async () => (out ? { signedIn: false } : { signedIn: true, subject: cookie }),
        signOut: async () => void (out = true),
      } as never,
      state: contract['state'] as never, actions: contract['actions'] as never, calls: contract['calls'] as never, apis: contract['apis'] as never, keepAs, throwOnDrawing: false,
    });
    const page = document.createElement('ir-page') as HTMLElement & { definition: unknown; contract: unknown };
    page.definition = built;
    page.contract = layer;
    page.setAttribute('page', 'team-page');
    page.setAttribute('lang', 'en');
    document.body.append(page);
    await settle();
    await settle();
    const press = async (label: string): Promise<void> => {
      [...page.querySelectorAll<HTMLButtonElement>('ir-button button')].find(button => button.textContent?.trim() === label)?.click();
      await settle();
    };
    const field = (): HTMLInputElement | null => page.querySelector<HTMLInputElement>('input[name=note]');
    const see = () => ({
      data: /data of (?:ana|ben)/.exec(page.textContent ?? '')?.[0] ?? null,
      typed: field()?.value ?? '',
      open: overlayStack().opened().length + [...page.querySelectorAll('dialog')].filter(one => one.open).length,
      marked: page.textContent?.includes('This is marked') ?? false,
    });
    const input = field();
    if (input !== null) {
      input.value = 'ana private words';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    await press('Edit');
    await press('Mark this');
    const start = see();
    if (how === 'routine') (cookie = 'ben'), await layer.visitor.check({ routine: true });
    if (how === 'site') (cookie = 'ben'), await layer.visitor.check();
    if (how === 'sign out') await layer.visitor.signOut();
    if (how === 'sign out, then another') {
      await layer.visitor.signOut();
      await settle();
      (out = false), (cookie = 'ben');
      await layer.visitor.check();
    }
    if (how === 'message') {
      cookie = 'ben';
      new BroadcastChannel(`${keepAs}:visitor`).postMessage({ kind: 'signed-in', subject: 'ben' });
      await settle();
    }
    await settle();
    await settle();
    const end = see();
    await press('Send');
    report[`${needs ? 'needs' : 'open'}: ${how}`] = { start, end, sent: sent.filter(one => (one as { name: string }).name === 'me.send') };
    page.remove();
    layer.close();
  }
}
// Sign-in checked again on a page anyone may see: what is typed meanwhile is newer than what was kept aside.
{
  const built = visitorBundle(false) as { contract: Record<string, never> };
  const { contract } = built;
  let answer: (() => void) | undefined;
  let held = false;
  const layer = createContractLayer({
    client: { call: async () => ({ name: 'data of ana' }), session: () => new Promise(done => ((answer = () => done({ signedIn: true, subject: 'ana' })), held || answer())), signOut: async () => undefined } as never,
    state: contract['state'] as never, actions: contract['actions'] as never, calls: contract['calls'] as never, apis: contract['apis'] as never, keepAs: 'typed-again', throwOnDrawing: false,
  });
  const page = document.createElement('ir-page') as HTMLElement & { definition: unknown; contract: unknown };
  page.definition = built;
  page.contract = layer;
  page.setAttribute('page', 'team-page');
  page.setAttribute('lang', 'en');
  document.body.append(page);
  await settle();
  await settle();
  const type = (text: string): void => {
    const input = page.querySelector<HTMLInputElement>('input[name=note]');
    if (input === null) return;
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const typed = (): string | undefined => page.querySelector<HTMLInputElement>('input[name=note]')?.value;
  const again = async (meanwhile: string | undefined): Promise<string | undefined> => {
    held = true;
    // Back from the browser's cache: held until the gateway answers.
    const back = new Event('pageshow');
    Object.defineProperty(back, 'persisted', { value: true });
    window.dispatchEvent(back as never);
    await settle();
    if (meanwhile !== undefined) type(meanwhile);
    held = false;
    answer?.();
    await settle();
    await settle();
    return typed();
  };
  type('older words');
  const untouched = await again(undefined);
  report['typed again'] = { untouched, newer: await again('newer words'), erased: await again('') };
  page.remove();
  layer.close();
}
console.log(JSON.stringify(report));
process.exit(0);
