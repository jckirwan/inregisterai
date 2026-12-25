/**
 * A public site with no sign-in is not changed by the gateway or the signed-in visitor (0060). Run in a fake DOM
 * (happy-dom), in its own process, by `sample-unchanged.test.ts`, which compares what it prints with a pin made by this same
 * script on the code before 0060.
 *
 * Every sample page is drawn by `ir-page`, with the generated client and a contract layer made the way the plain demo makes
 * it. Every request the client sends is kept (method, address, headers, body, credentials), and the drawn page as HTML.
 * The repository to read is the first argument, so the same script can be run on another copy of the code.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Window } from 'happy-dom';

// The pin must hold on every machine. A time atom shows its moment in the machine's own zone, so the zone is fixed here,
// before anything is drawn (the pin first differed between a machine at UTC+13 and CI at UTC). Pages say their language.
process.env.TZ = 'UTC';

const ROOT = resolve(process.argv[2] ?? join(import.meta.dir, '..', '..', '..', '..'));
const window = new Window({ url: 'http://localhost/' });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'matchMedia', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'HTMLImageElement', 'SVGElement', 'DocumentFragment'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
if (!('CSS' in globalThis)) Reflect.set(globalThis, 'CSS', { supports: () => false, escape: (text: string) => text });
if (!('IntersectionObserver' in globalThis)) Reflect.set(globalThis, 'IntersectionObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} });

const { loadDefinition } = await import(join(ROOT, 'packages', 'definition', 'src', 'index.ts'));
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { definePage } = await import(join(ROOT, 'packages', 'web', 'src', 'render', 'page-element.ts'));
const { createContractLayer } = await import(join(ROOT, 'packages', 'web', 'src', 'contract', 'layer.ts'));
const { webBundle } = await import(join(ROOT, 'packages', 'generate', 'src', 'web.ts'));
const { createClient } = await import(join(ROOT, 'generated', 'contract', 'client.ts'));

const sample = loadDefinition(join(ROOT, 'definition'));
const built = webBundle(sample);
const settle = (): Promise<void> => new Promise(done => setTimeout(done, 60));

/** Each call's canned answer, found by the method and path the client sent. */
const calls = sample.contract.calls as Record<string, { backend: { method: string; path: string } }>;
function answerFor(method: string, url: string): Response {
  const path = new URL(url, 'http://localhost').pathname;
  const name = Object.keys(calls).find(call => calls[call]?.backend.method === method && calls[call]?.backend.path === path);
  if (name === undefined) return new Response('{}', { status: 404 });
  try {
    return new Response(readFileSync(join(ROOT, 'definition', 'contract', 'mock', `${name}.json`), 'utf8'), { headers: { 'content-type': 'application/json' } });
  } catch {
    return Response.json({ accepted: true, message: '' });
  }
}

const requests: unknown[] = [];
const client = createClient({
  baseUrl: 'https://backend.example',
  fetch: (async (url: string, init: RequestInit = {}) => {
    requests.push({ url, method: init.method, headers: init.headers ?? null, body: init.body ?? null, credentials: init.credentials ?? null });
    return answerFor(String(init.method ?? 'GET'), url);
  }) as typeof fetch,
});

const errors: string[] = [];
const error = console.error;
console.error = (...parts: unknown[]) => void errors.push(parts.map(String).join(' '));
const report: Record<string, unknown> = {};
try {
  definePage();
  const { contract, plan } = built as { contract: Record<string, unknown>; plan?: unknown };
  const layer = createContractLayer({ client, state: contract['state'], actions: contract['actions'], calls: contract['calls'], ...(plan === undefined ? {} : { plan }), keepAs: 'unchanged', throwOnDrawing: false });
  const pages = Object.values(sample.entries as Record<string, { level: string; name: string }>)
    .filter(card => card.level === 'page')
    .map(card => card.name)
    .sort();
  for (const name of pages) {
    requests.length = 0;
    const page = document.createElement('ir-page') as HTMLElement & { definition: unknown; contract: unknown };
    page.definition = built;
    page.contract = layer;
    page.setAttribute('page', name);
    page.setAttribute('lang', 'en');
    document.body.append(page);
    await settle();
    await settle();
    // A long page is drawn in steps (0121): it is whole once this mark has gone.
    while (page.hasAttribute('data-ir-drawing')) await settle();
    // Each atom marks itself for the stylesheet (record 0076, after the pin). Without the marks, the HTML is the pinned one.
    report[name] = { requests: [...requests], html: page.outerHTML.replaceAll(' data-ir-atom=""', '') };
    page.remove();
  }
  report['state'] = Object.keys(layer.state.get()).sort();
  layer.close();
} catch (thrown) {
  errors.push(String(thrown instanceof Error ? thrown.stack : thrown));
} finally {
  console.error = error;
}
// Waited for: it is most of a megabyte, and a plain log can be cut short when the process ends.
await new Promise(done => process.stdout.write(`${JSON.stringify({ pages: report, errors })}\n`, done));
await window.happyDOM.close();
