/**
 * The signed-in visitor, end to end (0060), in a fake DOM (happy-dom), in its own process, run by `sign-in.test.ts`. It
 * prints one JSON line with what it saw.
 *
 * The sample's team page is made to need a signed-in visitor and to read its people from an API that takes the visitor's
 * session. The real gateway answers it, with a stand-in identity provider and a stand-in API: no real secret anywhere.
 * The page cannot read the session cookie, as a browser keeps an HttpOnly cookie from page code: only the stand-in client
 * below holds it, as the browser would, and sends it to the gateway.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'https://site.example/' });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'InputEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'matchMedia', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'HTMLImageElement', 'SVGElement', 'DocumentFragment', 'localStorage', 'sessionStorage'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
if (!('CSS' in globalThis)) Reflect.set(globalThis, 'CSS', { supports: () => false, escape: (text: string) => text });
if (!('IntersectionObserver' in globalThis)) Reflect.set(globalThis, 'IntersectionObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} });

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { definePage } = await import('../../src/render/page-element.ts');
const { createContractLayer } = await import('../../src/contract/layer.ts');
const { webBundle } = await import('../../../generate/src/web.ts');
const { createGateway } = await import('../../../gateway/src/index.ts');

// Stand-ins only. None of these is a real token.
const BACKEND_TOKEN = 'stand-in-backend-token';
const SESSION = 'stand-in-session';
/** Another person's session, on the same browser after the first one's ran out. */
const OTHER = 'stand-in-other-session';
/** A sign-in gives a new session each time, as an adapter must: the person, then a number. */
let signIns = 0;
const signInAs = (person: string): string => `${person}.${(signIns += 1)}`;
const personOf = (given: string): string => given.split('.')[0] ?? '';
const PEOPLE = [{ id: 'p1', name: 'Ana Reyes', role: 'owner' }];

const sample = loadDefinition(join(ROOT, 'definition'));
const team = sample.entries['team-page'];
if (team === undefined || team.level !== 'page') throw new Error('no team page');
const teamList = sample.contract.calls['team.list'];
if (teamList === undefined) throw new Error('no team.list');
const session = sample.contract.state['session'];
if (session === undefined) throw new Error('no session slice');
const definition = {
  ...sample,
  manifest: { ...sample.manifest, signIn: 'home-page' },
  entries: { ...sample.entries, 'team-page': { ...team, needs: 'signed-in' as const, data: { people: { call: 'account.people' } } } },
  contract: {
    ...sample.contract,
    apis: { account: { purpose: 'The account service.', base: { $setting: 'account.url' }, session: { source: 'visitor-session' as const } } },
    calls: { ...sample.contract.calls, 'account.people': { ...teamList, backend: { method: 'GET' as const, path: '/people', api: 'account' } } },
    // The chosen plan is marked as the visitor's own, so sign-out clears it.
    state: { ...sample.contract.state, session: { ...session, visitor: true } },
  },
};
const built = webBundle(definition) as never;

// The stand-in identity provider: one session it knows. Once `refuseAll` is set, the API refuses every token and nothing renews.
let refuseAll = false;
const asked: string[] = [];
const provider = {
  async token(given: string) {
    asked.push('token');
    return personOf(given) === SESSION || personOf(given) === OTHER ? BACKEND_TOKEN : undefined;
  },
  async subject(given: string) {
    return { [SESSION]: 'stand-in-user-1', [OTHER]: 'stand-in-user-2' }[personOf(given)];
  },
  async refresh() {
    asked.push('refresh');
    return undefined;
  },
  async signOut() {
    asked.push('signOut');
  },
};
const apiCalls: string[] = [];
const gateway = createGateway({
  contract: { calls: definition.contract.calls, apis: definition.contract.apis, pages: { 'team-page': { needs: 'signed-in', data: { people: { call: 'account.people' } } } } },
  settings: { 'account.url': 'https://account.example' },
  // One browser in this scenario. A real server gives the address its socket saw.
  clientOf: () => 'the-one-browser',
  visitor: provider,
  fetch: async (url, init) => {
    apiCalls.push(url);
    const auth = (init.headers as Record<string, string>)['authorization'];
    return !refuseAll && auth === `Bearer ${BACKEND_TOKEN}` ? Response.json(PEOPLE) : new Response(null, { status: 401 });
  },
});

/** The browser's cookie jar, which page code cannot read. */
let jar: string | undefined;
const sent: string[] = [];
async function viaGateway(path: string, init: RequestInit): Promise<Response> {
  sent.push(path);
  const headers = new Headers(init.headers);
  if (jar !== undefined) headers.set('cookie', `__Host-ir-session=${jar}`);
  const response = await gateway.handle(new Request(`https://site.example/ir-gateway${path}`, { ...init, headers }));
  const set = response.headers.get('set-cookie');
  if (set !== null) jar = /Max-Age=0/.test(set) ? undefined : decodeURIComponent(set.split(';')[0]?.split('=')[1] ?? '');
  return response;
}
class ApiError extends Error {
  constructor(readonly status: number) {
    super(`failed with ${status}`);
  }
}
const client = {
  async call(name: string, input?: unknown) {
    if (name !== 'account.people') return name === 'plans.list' ? { items: [], version: 1 } : { ok: true };
    const response = await viaGateway(`/call/${name}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ input: input ?? {} }) });
    if (!response.ok) throw new ApiError(response.status);
    return response.json();
  },
  async session() {
    return (await (await viaGateway('/session', {})).json()) as { signedIn: boolean };
  },
  async signOut() {
    await viaGateway('/sign-out', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  },
};

const settle = (): Promise<void> => new Promise(done => setTimeout(done, 60));
const report: Record<string, unknown> = {};
const errors: string[] = [];
const error = console.error;
console.error = (...parts: unknown[]) => {
  const line = parts.map(String).join(' ');
  // A call the gateway refused is said on the console by ir-page, as every failed call is. That is what this test makes happen.
  if (!line.includes('failed with 401')) errors.push(line);
};

/** Everything page code could read: the page, shared state, storage, and every cached answer. */
function everythingPageCodeSees(layer: { state: { get(): unknown } }): string {
  return [document.documentElement.outerHTML, JSON.stringify(layer.state.get()), JSON.stringify({ ...localStorage }), JSON.stringify({ ...sessionStorage }), document.cookie].join('\n');
}

try {
  definePage();
  const { contract, plan } = built as { contract: Record<string, never>; plan?: never };
  const layer = createContractLayer({ client: client as never, state: contract['state'] as never, actions: contract['actions'] as never, calls: contract['calls'] as never, apis: contract['apis'] as never, ...(plan === undefined ? {} : { plan }), keepAs: 'sign-in', throwOnDrawing: false });
  const page = document.createElement('ir-page') as HTMLElement & { definition: unknown; contract: unknown };
  page.definition = built;
  page.contract = layer;
  page.setAttribute('page', 'team-page');
  page.setAttribute('lang', 'en');
  // Before the gateway answers: nothing is drawn, the page says it is busy, and none of its calls is made.
  document.body.append(page);
  await Promise.resolve();
  await Promise.resolve();
  report['first'] = { busy: page.getAttribute('aria-busy'), children: page.children.length, calls: apiCalls.length };
  await settle();

  // No one is signed in: the sign-in step is drawn in the page's place, and the page's call never left.
  report['signedOut'] = { status: layer.visitor.status(), shown: page.dataset.irPage, calls: apiCalls.length, sent: [...sent] };

  // The site's own sign-in sets the cookie; the layer asks the gateway again.
  jar = signInAs(SESSION);
  await layer.visitor.check();
  await settle();
  await settle();
  const input = page.querySelector('input');
  if (input !== null) {
    input.value = 'kept@example.com';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  await layer.run({ action: 'session.choosePlan', args: { plan: 'team' } });
  report['signedIn'] = {
    status: layer.visitor.status(),
    shown: page.dataset.irPage,
    people: page.textContent?.includes('Ana Reyes') ?? false,
    hasField: input !== null,
    chosen: (layer.state.get() as { session?: { chosenPlan?: string } }).session?.chosenPlan,
    tokenSeen: everythingPageCodeSees(layer).includes(BACKEND_TOKEN) || everythingPageCodeSees(layer).includes(SESSION),
  };

  // The session runs out: the API refuses every token, and the provider cannot renew it.
  refuseAll = true;
  asked.length = 0;
  apiCalls.length = 0;
  const query = layer.query('account.people');
  const stop = query.subscribe(() => undefined);
  query.refetch();
  await settle();
  await settle();
  report['expired'] = {
    status: layer.visitor.status(),
    refreshes: asked.filter(item => item === 'refresh').length,
    apiCalls: apiCalls.length,
    shown: page.dataset.irPage,
    peopleGone: !(page.textContent?.includes('Ana Reyes') ?? false),
    cached: query.get().value === undefined ? 'nothing' : 'something',
    chosen: (layer.state.get() as { session?: { chosenPlan?: string } }).session?.chosenPlan,
    stored: Object.keys({ ...localStorage, ...sessionStorage }).filter(key => key.startsWith('sign-in:session')),
    cookie: jar ?? null,
  };
  stop();

  // Signed in again: the page comes back as it was, with what was typed.
  refuseAll = false;
  jar = signInAs(SESSION);
  await layer.visitor.check();
  await settle();
  await settle();
  report['back'] = {
    status: layer.visitor.status(),
    shown: page.dataset.irPage,
    people: page.textContent?.includes('Ana Reyes') ?? false,
    typedKept: (page.querySelector('input') as HTMLInputElement | null)?.value ?? null,
  };

  /** Types into the page, lets the session run out, then signs in with `session`. Answers what the field holds then. */
  const typeExpireAndSignIn = async (session: string, typed: string, later = 0): Promise<string | null> => {
    const field = page.querySelector('input');
    if (field !== null) {
      field.value = typed;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }
    refuseAll = true;
    const again = layer.query('account.people');
    const stopAgain = again.subscribe(() => undefined);
    again.refetch();
    await settle();
    await settle();
    stopAgain();
    refuseAll = false;
    const realNow = Date.now;
    if (later > 0) Date.now = () => realNow() + later;
    try {
      jar = signInAs(session);
      await layer.visitor.check();
      await settle();
      await settle();
    } finally {
      Date.now = realNow;
    }
    return (page.querySelector('input') as HTMLInputElement | null)?.value ?? null;
  };
  // Someone else signs in on this browser: the first visitor's typing is not theirs to see.
  report['other'] = { typedKept: await typeExpireAndSignIn(OTHER, 'first@example.com'), shown: page.dataset.irPage };
  // The same visitor, but long after: what was typed is no longer kept.
  await typeExpireAndSignIn(OTHER, 'mine@example.com');
  report['late'] = { typedKept: await typeExpireAndSignIn(OTHER, 'old@example.com', 60 * 60_000) };

  // Signed out by choice: every visitor answer and slice goes; a public answer stays.
  const plans = layer.query('plans.list');
  const stopPlans = plans.subscribe(() => undefined);
  await settle();
  await layer.run({ action: 'session.choosePlan', args: { plan: 'team' } });
  await layer.visitor.signOut();
  await settle();
  report['signOut'] = {
    status: layer.visitor.status(),
    visitorCached: layer.query('account.people').get().value === undefined ? 'nothing' : 'something',
    publicCached: plans.get().value === undefined ? 'nothing' : 'something',
    chosen: (layer.state.get() as { session?: { chosenPlan?: string } }).session?.chosenPlan,
    stored: Object.keys({ ...localStorage, ...sessionStorage }).filter(key => key.startsWith('sign-in:session')),
    cookie: jar ?? null,
    providerSignedOut: asked.includes('signOut'),
    shown: page.dataset.irPage,
    tokenSeen: everythingPageCodeSees(layer).includes(BACKEND_TOKEN) || everythingPageCodeSees(layer).includes(SESSION),
  };
  stopPlans();
  layer.close();
} catch (thrown) {
  errors.push(String(thrown instanceof Error ? thrown.stack : thrown));
} finally {
  console.error = error;
}
console.log(JSON.stringify({ ...report, errors }));
await window.happyDOM.close();
