/**
 * The `api-wordpress` recipe. No real WordPress is contacted: a small local server answers as the REST API handbook and
 * WordPress's own controllers document. Every name, password and nonce here is a made-up stand-in.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Window } from 'happy-dom';
import { loadDefinition } from '../../../definition/src/index.ts';
import { applyOverlay, check } from '../../../check/src/index.ts';
import type { Overlay } from '../../../check/src/index.ts';
import { createGateway } from '../../../gateway/src/index.ts';
import type { GatewayContract } from '../../../gateway/src/index.ts';
import { contractFiles } from '../../../generate/src/contract.ts';
import { wordpressConnector } from '../../../../recipes/api-wordpress/connector.ts';
import type { WordPressRequest } from '../../../../recipes/api-wordpress/connector.ts';
import { wordpressMaps, wordpressRichText, wordpressText } from '../../../../recipes/api-wordpress/content.ts';
import type { Block, HtmlNode } from '../../../../recipes/api-wordpress/content.ts';
import { isSafeAddress, pictureAddressProblem } from '../../src/address.ts';
import type { RichText } from '../../src/blocks/rich-text.ts';
import type { Connector } from '../../src/contract/connector.ts';
import { createContractLayer } from '../../src/contract/layer.ts';
import type { WebPageCard } from '../../src/definition.ts';

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const overlay = { contract: JSON.parse(readFileSync(join(ROOT, 'recipes', 'api-wordpress', 'contract.json'), 'utf8')) } as Overlay;
const definition = applyOverlay(loadDefinition(join(ROOT, 'definition')), overlay, 'api-wordpress');

// The recipe's connector is the contract's connector type.
const typed: Connector = wordpressConnector();
void typed;

const PICTURE_HOSTS = ['blog.example'];
const dom = new Window();
const parse = (html: string): HtmlNode => new dom.DOMParser().parseFromString(html, 'text/html').body as unknown as HtmlNode;
const said: string[] = [];
const options = { isSafeAddress, pictureAddressProblem, pictureHosts: PICTURE_HOSTS, parse, warn: (message: string) => void said.push(message) };

const POSTS = Array.from({ length: 23 }, (_, index) => ({
  id: index + 1,
  slug: `post-${index + 1}`,
  date: '2026-01-02T03:04:05',
  title: { rendered: `Post &#8217;${index + 1}&#8217; &amp; more` },
  content: { rendered: `<!-- wp:paragraph -->\n<p>Body of <strong>${index + 1}</strong></p>\n<!-- /wp:paragraph -->`, protected: false },
  meta: [],
}));

interface Seen {
  readonly method: string;
  readonly url: string;
  readonly headers: Headers;
}
const seen: Seen[] = [];
let aborted = 0;

const refusal = (status: number, code: string): Response => Response.json({ code, message: `<strong>Error:</strong> ${code}`, data: { status } }, { status });

function answer(request: Request): Response | Promise<Response> {
  const url = new URL(request.url);
  // Without pretty permalinks the route is in the query.
  const route = url.searchParams.get('rest_route') ?? url.pathname.replace(/^\/wp-json/, '');
  const query = url.searchParams;
  const fields = query.get('_fields')?.split(',');
  const pick = (item: object): object => (fields === undefined ? item : Object.fromEntries(Object.entries(item).filter(([key]) => fields.includes(key))));
  const collection = (items: readonly object[], strict: boolean): Response => {
    const per = Number(query.get('per_page') ?? 10);
    const page = Number(query.get('page') ?? 1);
    if (per < 1 || per > 100) return refusal(400, 'rest_invalid_param');
    const pages = Math.ceil(items.length / per);
    // The posts controller refuses a page past the end; the terms controller answers an empty list.
    if (strict && page > pages && items.length > 0) return refusal(400, 'rest_post_invalid_page_number');
    return Response.json(items.slice((page - 1) * per, page * per).map(pick), { headers: { 'X-WP-Total': String(items.length), 'X-WP-TotalPages': String(pages) } });
  };
  if (route === '/wp/v2/posts') {
    const slug = query.get('slug');
    const search = query.get('search') ?? '';
    const order = query.get('order') ?? 'desc';
    if (order !== 'asc' && order !== 'desc') return refusal(400, 'rest_invalid_param');
    const found = POSTS.filter(post => (slug === null || slug === '' || post.slug === slug) && post.title.rendered.includes(search));
    return collection(order === 'desc' && query.get('orderby') === 'date' ? [...found].reverse() : found, true);
  }
  if (route === '/wp/v2/categories') return collection([{ id: 1, slug: 'news', name: 'News &amp; notes', count: 2 }], false);
  if (route === '/wp/v2/books') return collection([{ id: 9, slug: 'a-book', title: { rendered: 'A book' }, meta: [], acf: false }], true);
  if (route === '/wp/v2/users/me') {
    if (request.headers.get('x-wp-nonce') === 'stale-nonce') return refusal(403, 'rest_cookie_invalid_nonce');
    return request.headers.get('x-wp-nonce') === 'example-nonce' ? Response.json({ id: 1, name: 'Editor' }) : refusal(401, 'rest_not_logged_in');
  }
  if (route === '/wp/v2/comments' && request.method === 'POST') return Response.json({ id: 5 }, { status: 201 });
  if (route === '/wp/v2/broken') return new Response('<br />Warning: something in PHP', { headers: { 'content-type': 'application/json' } });
  if (route === '/wp/v2/down') return new Response('<html>Back soon</html>', { status: 503 });
  if (route === '/wp/v2/slow') {
    return new Promise(resolve => {
      request.signal.addEventListener('abort', () => {
        aborted += 1;
        resolve(new Response('', { status: 499 }));
      });
    });
  }
  return refusal(404, 'rest_no_route');
}

let server: ReturnType<typeof Bun.serve>;
let site = '';
let folder = '';
/** The plain client the product generates for this contract. */
let generated: {
  buildRequest(name: string, input: unknown, given: unknown): { url: string; method: string; headers: Record<string, string>; body?: string };
  createClient(options: unknown): { call(name: string, input?: unknown): Promise<unknown> };
};

beforeAll(async () => {
  server = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    fetch(request) {
      seen.push({ method: request.method, url: request.url, headers: request.headers });
      return answer(request);
    },
  });
  site = `http://127.0.0.1:${server.port}`;
  folder = mkdtempSync(join(tmpdir(), 'ir-wordpress-'));
  for (const file of contractFiles(definition)) {
    mkdirSync(dirname(join(folder, file.path)), { recursive: true });
    writeFileSync(join(folder, file.path), file.content);
  }
  generated = await import(join(folder, 'contract', 'client.ts'));
});

afterAll(() => {
  server.stop(true);
  rmSync(folder, { recursive: true, force: true });
});

const request = (name: string, input: Record<string, unknown> = {}, base = `${site}/wp-json`): WordPressRequest => ({ name, ...generated.buildRequest(name, input, { settings: { 'wp.url': base } }) });
const direct = (path: string, method = 'GET', headers: Record<string, string> = {}): WordPressRequest => ({ name: 'wp.test', method, url: `${site}/wp-json${path}`, headers });
const failure = (promise: Promise<unknown>): Promise<{ status?: number; code?: string; name?: string }> => promise.then(() => ({ name: 'it did not fail' }), (error: unknown) => error as { status?: number; code?: string });
const lists = ['wp.posts'];

describe('the contract examples', () => {
  test('pass the check as they are', () => {
    expect(check(definition)).toEqual([]);
  });
});

describe('the connector', () => {
  test('answers what the plain client answers, with the input in the address', async () => {
    seen.length = 0;
    const plain = await generated.createClient({ baseUrl: '', settings: { 'wp.url': `${site}/wp-json` } }).call('wp.categories');
    const through = await wordpressConnector()(request('wp.categories'));
    expect(through).toEqual(plain);
    expect(seen.at(-1)?.url).toBe(seen.at(-2)?.url ?? '');
    expect(seen.at(-1)?.url).toContain('_fields=id%2Cslug%2Cname%2Ccount');
  });

  test('a list takes its totals from the headers, and turns the paged list direction into WordPress order', async () => {
    const out = (await wordpressConnector({ lists })(request('wp.posts', { search: 'more', orderby: 'date', order: 'ascending', page: 2, per_page: '10' }))) as { rows: { id: number }[]; total: number; pages: number };
    expect([out.total, out.pages, out.rows.length, out.rows[0]?.id]).toEqual([23, 3, 10, 11]);
    expect(seen.at(-1)?.url).toContain('search=more&orderby=date&order=asc&page=2&per_page=10');
  });

  test('past the last page is no rows, with the totals to go back by', async () => {
    seen.length = 0;
    const out = await wordpressConnector({ lists })(request('wp.posts', { page: 9, per_page: '10' }));
    expect(out).toEqual({ rows: [], total: 23, pages: 3 });
    expect(seen.map(one => new URL(one.url).searchParams.get('page'))).toEqual(['9', '1']);
    // A call that is not a list is refused as WordPress refused it.
    expect(await failure(wordpressConnector()(request('wp.posts', { page: 9 })))).toMatchObject({ status: 400, code: 'rest_post_invalid_page_number' });
  });

  test('a list whose totals cannot be read fails rather than guess', async () => {
    const stripped = wordpressConnector({ lists, fetch: async () => Response.json([]) });
    expect(await failure(stripped(request('wp.posts')))).toMatchObject({ status: 502, code: 'no_totals' });
  });

  test('works without pretty permalinks, through ?rest_route=', async () => {
    const out = (await wordpressConnector({ lists })(request('wp.posts', { page: 3, per_page: '10' }, `${site}/?rest_route=`))) as { rows: unknown[]; pages: number };
    expect([out.rows.length, out.pages]).toEqual([3, 3]);
    const asked = new URL(seen.at(-1)?.url ?? '');
    expect(asked.searchParams.get('rest_route')).toBe('/wp/v2/posts');
    expect(asked.searchParams.get('per_page')).toBe('10');
  });

  test('empty custom fields, which PHP writes as [] or false, become {}', async () => {
    expect(await wordpressConnector()(request('wp.books'))).toEqual([{ id: 9, slug: 'a-book', title: { rendered: 'A book' }, meta: {}, acf: {} }]);
  });

  test("turns WordPress's error body into a status", async () => {
    const send = wordpressConnector();
    expect(await failure(send(direct('/wp/v2/nothing')))).toMatchObject({ status: 404, code: 'rest_no_route' });
    expect(await failure(send(direct('/wp/v2/down')))).toMatchObject({ status: 503 });
    expect(await failure(send(direct('/wp/v2/broken')))).toMatchObject({ status: 502, code: 'not_json' });
  });

  test('a network failure rejects', async () => {
    await expect(wordpressConnector()({ name: 'wp.test', method: 'GET', url: 'http://127.0.0.1:1/wp-json', headers: {} })).rejects.toThrow();
  });

  test('abort reaches the request', async () => {
    const controller = new AbortController();
    const before = aborted;
    const asked = wordpressConnector()({ ...direct('/wp/v2/slow'), signal: controller.signal });
    await new Promise(resolve => setTimeout(resolve, 30));
    controller.abort();
    await expect(asked).rejects.toThrow();
    await new Promise(resolve => setTimeout(resolve, 30));
    expect(aborted).toBe(before + 1);
  });

  test('keeps nothing: two asks send twice, and two at once do not mix', async () => {
    const send = wordpressConnector({ lists });
    seen.length = 0;
    await send(request('wp.posts'));
    await send(request('wp.posts'));
    expect(seen.length).toBe(2);
    const [one, two] = (await Promise.all([send(request('wp.posts', { page: 1 })), send(request('wp.posts', { page: 3 }))])) as { rows: { id: number }[] }[];
    expect([one?.rows[0]?.id, two?.rows[0]?.id]).toEqual([1, 21]);
  });

  test('the nonce goes only to its own origin, with the cookie', async () => {
    const inits: RequestInit[] = [];
    const fake = async (_url: string, init: RequestInit): Promise<Response> => {
      inits.push(init);
      return Response.json({});
    };
    const me = { name: 'wp.me', method: 'GET', headers: {} };
    const send = wordpressConnector({ nonce: () => 'example-nonce', origin: 'https://blog.example', fetch: fake });
    await send({ ...me, url: '/wp-json/wp/v2/users/me' });
    await send({ ...me, url: 'https://elsewhere.example/wp-json/wp/v2/users/me' });
    expect(inits[0]).toMatchObject({ credentials: 'same-origin', redirect: 'error', cache: 'no-store', headers: { 'X-WP-Nonce': 'example-nonce' } });
    expect(inits[1]).toMatchObject({ credentials: 'omit', cache: 'no-store' });
    expect(inits[1]?.headers).toEqual({});
  });

  test('a signed-in call, a stale nonce and a write', async () => {
    const signed = wordpressConnector({ nonce: () => 'example-nonce', origin: site });
    expect(await signed(direct('/wp/v2/users/me'))).toEqual({ id: 1, name: 'Editor' });
    expect(await signed({ ...direct('/wp/v2/comments', 'POST', { 'content-type': 'application/json' }), body: '{"post":1}' })).toEqual({ id: 5 });
    expect(await failure(wordpressConnector({ nonce: () => 'stale-nonce', origin: site })(direct('/wp/v2/users/me')))).toMatchObject({ status: 403, code: 'rest_cookie_invalid_nonce' });
  });

  test('writes nothing without the nonce, or to another origin, and sends no password from a page', async () => {
    seen.length = 0;
    expect(await failure(wordpressConnector()(direct('/wp/v2/comments', 'POST')))).toMatchObject({ status: 401 });
    expect(await failure(wordpressConnector({ nonce: () => 'example-nonce', origin: 'https://blog.example' })(direct('/wp/v2/comments', 'DELETE')))).toMatchObject({ status: 401 });
    expect(await failure(wordpressConnector()(direct('/wp/v2/posts', 'GET', { Authorization: `Basic ${btoa('example-user:example-secret')}` })))).toMatchObject({ status: 401, code: 'password_in_page' });
    expect(seen.length).toBe(0);
  });
});

describe("an application password, through the gateway's site token", () => {
  const password = btoa('example-user:example-secret');
  const sent: { url: string; headers: Record<string, string> }[] = [];
  const gateway = createGateway({
    contract: { calls: definition.contract.calls, apis: definition.contract.apis ?? {}, pages: {} } as GatewayContract,
    settings: { 'wp.url': 'https://blog.example/wp-json' },
    secrets: { 'wp.basic': password },
    clientOf: () => 'test-caller',
    fetch: async (url, init) => {
      sent.push({ url, headers: init.headers as Record<string, string> });
      return Response.json([{ id: 1, slug: 'a', title: { rendered: 'A' } }]);
    },
  });
  const ask = (input: unknown): Promise<Response> =>
    gateway.handle(new Request('https://site.example/ir-gateway/call/wp.keyedPosts', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://site.example' }, body: JSON.stringify({ input }) }));

  test('is sent as Basic, and the page never holds it', async () => {
    const response = await ask({ page: 1 });
    expect(response.status).toBe(200);
    expect(sent[0]?.headers['authorization']).toBe(`Basic ${password}`);
    expect(await response.text()).not.toContain(password);
    // The page's client has neither the secret's name nor the header: it asks the gateway by the call's name.
    const client = String(contractFiles(definition).find(file => file.path === 'contract/client.ts')?.content);
    expect(client).not.toContain('wp.basic');
    expect(client).not.toContain('Basic ');
  });

  test('a caller cannot ask for drafts or edit fields', async () => {
    const before = sent.length;
    for (const input of [{ status: 'draft' }, { context: 'edit' }, { _fields: 'password' }]) expect((await ask(input)).status).toBe(400);
    expect(sent.length).toBe(before);
  });
});

describe('WordPress HTML as rich text', () => {
  const rich = (html: string): Block[] => wordpressRichText(html, options);
  const words = (blocks: readonly Block[]): string => blocks.flatMap(block => block.parts ?? []).map(part => part.text ?? '').join('');

  test('keeps what rich-text draws, and its shape is the atom shape', () => {
    const blocks: RichText = rich(`
      <!-- wp:heading --><h2 class="wp-block-heading">News &amp; notes</h2><!-- /wp:heading -->
      <div class="wp-block-group"><p>Read <a href="https://blog.example/more"><em>more</em></a>,   <b>now</b>.<br> Twice.</p></div>
      <ol><li>One<ul><li>Inside</li></ul></li><li><p>Two</p></li></ol>
      <figure class="wp-block-image"><img src="https://blog.example/uploads/a.jpg" alt="A boat" width="640" height="480"><figcaption>At sea</figcaption></figure>`) as RichText;
    expect(blocks).toEqual([
      { heading: 2, parts: [{ text: 'News & notes' }] },
      { parts: [{ text: 'Read ' }, { text: 'more', emphasis: true, link: 'https://blog.example/more' }, { text: ', ' }, { text: 'now', bold: true }, { text: '.' }, { break: true }, { text: 'Twice.' }] },
      { item: 'numbered', parts: [{ text: 'One' }] },
      { item: 'bullets', depth: 2, parts: [{ text: 'Inside' }] },
      { item: 'numbered', parts: [{ text: 'Two' }] },
      { picture: { src: 'https://blog.example/uploads/a.jpg', alt: 'A boat', width: 640, height: 480 } },
      { parts: [{ text: 'At sea' }] },
    ]);
  });

  test('says what it left out, at its place, and once on the console for each kind', () => {
    said.length = 0;
    const blocks = rich('<h1>Top</h1><blockquote><p>Said</p></blockquote><table><tr><td>x</td></tr></table><p><u>under</u> <img src="https://other.example/a.jpg" alt="x"><img src="https://blog.example/b.jpg"></p><blockquote>again</blockquote>[gallery ids="1,2"]');
    expect(blocks.filter(block => block.leftOut !== undefined).map(block => block.leftOut)).toEqual([
      'a "blockquote" element',
      'a "table" element',
      'a picture whose address is on "other.example", which the definition does not list in pictureHosts',
      'a picture with no alt text',
      'a "blockquote" element',
    ]);
    expect(words(blocks)).toContain('under');
    expect(said.filter(message => message.includes('"blockquote"')).length).toBe(1);
    expect(said.some(message => message.includes('shortcode'))).toBe(true);
  });

  const HOSTILE = [
    '<script>alert(1)</script>',
    '<p onclick="alert(1)" onmouseover="alert(2)">words</p>',
    '<img src="x" onerror="alert(1)" alt="x">',
    '<img src="javascript:alert(1)" alt="x">',
    '<img src="data:image/svg+xml,<svg onload=alert(1)>" alt="x">',
    '<a href="javascript:alert(1)">words</a>',
    '<a href=" JaVaScRiPt:alert(1)">words</a>',
    '<a href="java&#x09;script:alert(1)">words</a>',
    '<a href="//other.example/x">words</a>',
    '<a href="https://blog.example@other.example/">words</a>',
    '<a href="data:text/html,<script>alert(1)</script>">words</a>',
    '<iframe src="https://other.example"><p>inside</p></iframe>',
    '<svg><a href="javascript:alert(1)"><script>alert(1)</script></a></svg>',
    '<math><mi><img src=x onerror=alert(1)></mi></math>',
    '<style>body{display:none}</style><object data="x"></object><embed src="x"><form action="javascript:alert(1)"><button>go</button></form>',
    '<p><b><i>broken</p></b></i><div><p><ul><li>nest</div></p>',
    '<table><script>alert(1)</script><tr><td><a href="javascript:x">y',
    '<noscript><p title="</noscript><img src=x onerror=alert(1)>">',
    '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>',
  ];

  test('lets nothing executable through', () => {
    for (const html of HOSTILE) {
      for (const block of rich(html)) {
        expect(Object.keys(block).every(key => ['parts', 'heading', 'item', 'depth', 'picture', 'leftOut'].includes(key))).toBe(true);
        if (block.picture !== undefined) expect(pictureAddressProblem(block.picture.src, PICTURE_HOSTS)).toBeUndefined();
        for (const part of block.parts ?? []) {
          expect(Object.keys(part).every(key => ['text', 'bold', 'emphasis', 'link', 'break', 'leftOut'].includes(key))).toBe(true);
          if (part.link !== undefined) expect(isSafeAddress(part.link)).toBe(true);
          if (part.link !== undefined) expect(part.link).toStartWith('https://blog.example/');
        }
      }
    }
    // Text that looks like markup stays text: rich-text draws it as words.
    expect(words(rich(HOSTILE.at(-1) as string))).toBe('<script>alert(1)</script>');
    expect(words(rich('<p>a<script>b</script><style>c</style>d</p>'))).toBe('ad');
  });

  test('a very deep nest stops rather than spending the stack', () => {
    expect(() => rich(`${'<div>'.repeat(3000)}deep${'</div>'.repeat(3000)}`)).not.toThrow();
    expect(() => rich(`${'<span>'.repeat(3000)}deep`)).not.toThrow();
    expect(() => rich(`${'<ul><li>'.repeat(1000)}deep`)).not.toThrow();
  });

  test('a title is plain words with its entities read', () => {
    expect(wordpressText('A &#8217;title&#8217; &amp; <em>more</em><script>x</script>', options)).toBe('A ’title’ & more');
  });

  test('with no DOMParser and no parse given, it says so', () => {
    expect(() => wordpressRichText('<p>x</p>', { isSafeAddress, pictureAddressProblem, pictureHosts: [] })).toThrow('no DOMParser');
  });
});

describe('through the contract layer and its maps', () => {
  const layer = () => {
    const send = wordpressConnector({ lists });
    return createContractLayer({
      state: {},
      actions: {},
      calls: definition.contract.calls,
      maps: definition.contract.maps ?? {},
      mappers: wordpressMaps(options),
      keepAs: 'wordpress-test',
      client: { call: (name: string, input?: unknown) => send(request(name, input as Record<string, unknown>)) },
    } as never);
  };
  const page = (data: unknown): WebPageCard => ({ name: 'x-page', data }) as unknown as WebPageCard;

  test('a post list becomes paged rows, and a post by slug becomes a title and body, or not found', async () => {
    const held = layer();
    const rows = (await held.load(page({ posts: { call: 'wp.posts', input: { per_page: '2' }, map: 'wp.postRows' } })))['posts'];
    expect(rows).toMatchObject({ total: 23, pages: 12, rows: [{ key: '1', cells: ['Post ’1’ & more', '2026-01-02'] }, { key: '2' }] });
    const one = (await held.load(page({ post: { call: 'wp.postBySlug', input: { slug: 'post-3' }, map: 'wp.article' } })))['post'];
    expect(one).toEqual({ found: true, title: 'Post ’3’ & more', body: [{ parts: [{ text: 'Body of ' }, { text: '3', bold: true }] }] });
    for (const slug of ['no-such-post', '']) {
      const none = (await held.load(page({ post: { call: 'wp.postBySlug', input: { slug }, map: 'wp.article' } })))['post'];
      expect(none).toEqual({ found: false, title: '', body: [] });
    }
    held.close();
  });
});

test('a long run of unclosed shortcodes is read in time that grows with its size', () => {
  const from = performance.now();
  wordpressRichText(`<p>${'[a b='.repeat(50_000)}</p>`, options);
  expect(performance.now() - from).toBeLessThan(5000);
}, 60_000);
