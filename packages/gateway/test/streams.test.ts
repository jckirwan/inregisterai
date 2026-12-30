/** A live answer the gateway holds (0159): only for a session, only while it lasts, and never for anyone else. */
import { describe, expect, test } from 'bun:test';
import type { Api, Call } from '@inregister/definition';
import { createGateway, eventsOf } from '../src/index.ts';
import type { GatewayOptions, GatewaySaid, GatewayStream } from '../src/index.ts';
import { holdStream } from '../src/streams.ts';
import type { StreamEnd } from '../src/streams.ts';

const SITE = 'https://site.example';
const apis: Record<string, Api> = {
  account: { purpose: 'The account service.', base: { $setting: 'account.url' }, session: { source: 'provider', provider: 'stand-in-id' } },
  cms: { purpose: 'Words.', base: { $setting: 'account.url' }, session: { source: 'site-token', token: { $secret: 'cms.token' } } },
  own: { purpose: 'Passed through.', base: { $setting: 'account.url' }, session: { source: 'visitor-session' } },
};
const calls = {
  'orders.mine': { purpose: 'My orders.', backend: { method: 'GET', path: '/orders/{shop}', api: 'account' }, takes: { type: 'object', properties: { shop: { type: 'string' } }, required: ['shop'] }, returns: { type: 'object' } },
  'orders.add': { purpose: 'Orders.', backend: { method: 'POST', path: '/orders', api: 'account' }, returns: { type: 'object' } },
  'news.list': { purpose: 'News.', backend: { method: 'GET', path: '/news', api: 'cms' }, returns: { type: 'object' } },
  'own.list': { purpose: 'Own.', backend: { method: 'GET', path: '/own', api: 'own' }, returns: { type: 'object' } },
  'open.list': { purpose: 'Open.', backend: { method: 'GET', path: '/open' }, returns: { type: 'object' } },
} as unknown as Record<string, Call>;

/** The backend's answer to a stream: the test says each event. */
function backend() {
  const opened: { url: string; token: string; say: (data: unknown) => void; close: () => void; ended: boolean }[] = [];
  const fetch = async (url: string, init: RequestInit): Promise<Response> => {
    let to: ReadableStreamDefaultController<Uint8Array> | undefined;
    const body = new ReadableStream<Uint8Array>({ start: controller => void (to = controller) });
    const one = {
      url,
      token: String((init.headers as Record<string, string>)['authorization']),
      say: (data: unknown) => to?.enqueue(new TextEncoder().encode(`data: ${JSON.stringify(data)}\n\n`)),
      close: () => to?.close(),
      ended: false,
    };
    init.signal?.addEventListener('abort', () => {
      one.ended = true;
      to?.error(new Error('aborted'));
    });
    opened.push(one);
    return new Response(body, { headers: { 'content-type': 'text/event-stream' } });
  };
  return { opened, fetch };
}

const orders: GatewayStream = async function* (send, { url, signal }): AsyncGenerator<GatewaySaid> {
  for await (const event of eventsOf(await send(`${url}/live`, signal === undefined ? {} : { signal }))) yield { next: JSON.parse(event.data) };
};

function gateway(extra: Partial<GatewayOptions> = {}) {
  const { opened, fetch } = backend();
  const sessions: Record<string, string> = { ana: 'token-ana', ben: 'token-ben', old: 'token-old' };
  const made = createGateway({
    contract: { calls, apis, providers: ['stand-in-id'] },
    settings: { 'account.url': 'https://account.example' },
    secrets: { 'cms.token': 'token-site' },
    adapters: {
      'stand-in-id': {
        token: async session => sessions[session],
        subject: async session => session,
        refresh: async () => undefined,
        signOut: async () => undefined,
      },
    },
    // The contract has an API whose session is passed through, so sign-out needs a hook.
    endSession: async () => undefined,
    clientOf: () => 'caller',
    singleCopy: true,
    fetch,
    streams: { 'orders.mine': orders },
    ...extra,
  });
  return { made, opened, sessions };
}
const ask = (session = 'ana', { name = 'orders.mine', input = { shop: 'a' }, headers = {}, signal }: { name?: string; input?: unknown; headers?: Record<string, string>; signal?: AbortSignal } = {}): Request =>
  new Request(`${SITE}/ir-gateway/stream/${name}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(session === '' ? {} : { cookie: `__Host-ir-session=${session}` }), ...headers }, body: JSON.stringify({ input }), ...(signal === undefined ? {} : { signal }) });
const after = (ms = 10): Promise<void> => new Promise(done => setTimeout(done, ms));

/** Reads the lines of a held stream as they come. */
function lines(answer: Response) {
  const heard: unknown[] = [];
  let over: 'closed' | 'cut' | undefined;
  const reader = (answer.body as ReadableStream<Uint8Array>).getReader();
  void (async () => {
    let rest = '';
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        rest += new TextDecoder().decode(value);
        const all = rest.split('\n');
        rest = all.pop() ?? '';
        heard.push(...all.filter(line => line !== '').map(line => JSON.parse(line) as unknown));
      }
      over = 'closed';
    } catch {
      over = 'cut';
    }
  })();
  return { heard, over: () => over, leave: () => reader.cancel() };
}

describe('a stream the gateway holds', () => {
  test('passes on what the backend says, with the token added here', async () => {
    const { made, opened } = gateway();
    const answer = await made.handle(ask());
    expect([answer.status, answer.headers.get('content-type'), answer.headers.get('cache-control')]).toEqual([200, 'application/x-ndjson; charset=utf-8', 'no-store, no-transform']);
    const read = lines(answer);
    await after();
    opened[0]?.say({ of: 1 });
    opened[0]?.say({ of: 2 });
    await after();
    expect(read.heard).toEqual([{ next: { of: 1 } }, { next: { of: 2 } }]);
    expect(opened.map(one => [one.url, one.token])).toEqual([['https://account.example/orders/a/live', 'Bearer token-ana']]);
    await read.leave();
    await after();
    expect(opened[0]?.ended).toBe(true);
  });

  test('is one for each request, so one visitor hears nothing of another', async () => {
    const { made, opened } = gateway();
    const ana = lines(await made.handle(ask('ana')));
    const ben = lines(await made.handle(ask('ben')));
    await after();
    opened.find(one => one.token === 'Bearer token-ana')?.say({ of: 'ana' });
    await after();
    expect([ana.heard, ben.heard, opened.length]).toEqual([[{ next: { of: 'ana' } }], [], 2]);
    await Promise.all([ana.leave(), ben.leave()]);
  });

  test('is refused with no session, with a wrong input, from another site, and for a call with none', async () => {
    const { made, opened } = gateway();
    const statuses = await Promise.all([ask(''), ask('nobody'), ask('ana', { input: {} }), ask('ana', { input: { shop: 'a', more: 1 } }), ask('ana', { headers: { origin: 'https://other.example' } }), ask('ana', { name: 'orders.add', input: {} })].map(async one => (await made.handle(one)).status));
    expect(statuses).toEqual([401, 401, 400, 400, 403, 404]);
    expect(opened).toEqual([]);
  });

  test('is cut at sign-out, and gives nothing more', async () => {
    const { made, opened } = gateway();
    const ana = lines(await made.handle(ask('ana')));
    const ben = lines(await made.handle(ask('ben')));
    await after();
    const out = await made.handle(new Request(`${SITE}/ir-gateway/sign-out`, { method: 'POST', headers: { 'content-type': 'application/json', cookie: '__Host-ir-session=ana' }, body: '{}' }));
    expect(out.status).toBeLessThan(300);
    await after();
    expect([ana.over(), ana.heard, ben.over()]).toEqual(['cut', [], undefined]);
    expect(opened.map(one => one.ended)).toEqual([true, false]);
    await ben.leave();
  });

  test('ends when the backend refuses its token, so the page asks a call, which renews it', async () => {
    const { made } = gateway({ fetch: async () => new Response(null, { status: 401 }) });
    const read = lines(await made.handle(ask()));
    await after();
    expect([read.heard, read.over()]).toEqual([[{ end: 'renew' }], 'closed']);
  });

  test('ends when the backend does not answer in the time the call has', async () => {
    const slow = { ...calls, 'orders.mine': { ...calls['orders.mine'], wait: 20 } as unknown as Call };
    const { made } = gateway({ contract: { calls: slow, apis, providers: ['stand-in-id'] }, fetch: () => new Promise(() => {}) });
    const read = lines(await made.handle(ask()));
    await after(60);
    expect(read.heard).toEqual([{ end: 'failed' }]);
  });

  test('is so many for each visitor, and so many in all, and an ended one gives its place back', async () => {
    const { made } = gateway({ streaming: { each: 1, atOnce: 2 } });
    const ana = lines(await made.handle(ask('ana')));
    expect((await made.handle(ask('ana'))).status).toBe(429);
    const ben = lines(await made.handle(ask('ben')));
    expect((await made.handle(ask('old'))).status).toBe(503);
    await ana.leave();
    await after();
    const again = lines(await made.handle(ask('ana')));
    await Promise.all([ben.leave(), again.leave()]);
  });

  test('goes only to the API of its call', async () => {
    const away: GatewayStream = async function* (send): AsyncGenerator<GatewaySaid> {
      await send('https://elsewhere.example/live');
      yield { changed: true };
    };
    const { made, opened } = gateway({ streams: { 'orders.mine': away } });
    const read = lines(await made.handle(ask()));
    await after();
    expect([read.heard, opened]).toEqual([[{ end: 'failed' }], []]);
  });

  test('is refused when the gateway is made, for a call that cannot have one', () => {
    const having = (name: string, more: Partial<GatewayOptions> = {}) => () => gateway({ streams: { [name]: orders }, ...more });
    expect(having('none')).toThrow('does not have');
    expect(having('orders.add')).toThrow('does not read');
    expect(having('open.list')).toThrow('does not go through the gateway');
    expect(having('own.list')).toThrow('cannot tell when it ends');
    expect(having('news.list')).not.toThrow();
  });
});

describe('holding one stream', () => {
  const never = (signal: AbortSignal): AsyncIterable<GatewaySaid> => ({ [Symbol.asyncIterator]: () => ({ next: () => new Promise((_done, fail) => signal.addEventListener('abort', () => fail(new Error('aborted')))) }) });
  const hold = (more: Partial<Parameters<typeof holdStream>[0]> = {}) => {
    const ends: StreamEnd[] = [];
    const held = holdStream({ open: never, gone: () => false, refused: () => false, recheck: 5, life: 10_000, done: why => ends.push(why), ...more });
    return { ends, held, read: lines(new Response(held.body)) };
  };

  test('ends when its session is not good any more, also when it was ended on another copy of the server', async () => {
    let good = true;
    const { read, ends } = hold({ good: async () => good });
    await after(30);
    expect(ends).toEqual([]);
    good = false;
    await after(30);
    expect([read.heard, ends]).toEqual([[{ end: 'renew' }], ['renew']]);
  });

  test('ends when no one can tell, and when the one who can does not answer', async () => {
    const { ends } = hold({ good: () => Promise.reject(new Error('down')) });
    const { ends: silent } = hold({ good: () => new Promise(() => {}) });
    await after(40);
    expect([ends, silent]).toEqual([['renew'], ['renew']]);
  });

  test('is open for so long and no longer', async () => {
    const { read, ends } = hold({ life: 20 });
    await after(60);
    expect([read.heard, ends]).toEqual([[{ end: 'later' }], ['later']]);
  });

  test('takes no more from the backend than the page reads', async () => {
    let taken = 0;
    const big = 'x'.repeat(40_000);
    const held = holdStream({
      open: async function* () {
        for (;;) {
          taken += 1;
          yield { next: big };
        }
      },
      gone: () => false,
      refused: () => false,
      recheck: 10_000,
      life: 10_000,
      done: () => {},
    });
    await after(30);
    expect(taken).toBeLessThan(5);
    held.end('later');
  });
});

describe('reading server-sent events', () => {
  const read = async (parts: readonly string[]): Promise<unknown[]> => {
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const part of parts) controller.enqueue(new TextEncoder().encode(part));
        controller.close();
      },
    });
    const out: unknown[] = [];
    for await (const event of eventsOf(new Response(body))) out.push([event.event, event.data]);
    return out;
  };

  test('whole events only, however they are cut and whichever line end they use', async () => {
    expect(await read(['data: a\n', '\nevent: more\ndata: b\ndata: c\n\n: note\n\nda', 'ta:d\n\ndata: lost\n'])).toEqual([['message', 'a'], ['more', 'b\nc'], ['message', 'd']]);
    expect(await read(['data: a\r', '\n\r\ndata: b\r\n\r\n'])).toEqual([['message', 'a'], ['message', 'b']]);
  });

  test('a refusal is thrown with its status', async () => {
    const problem = await eventsOf(new Response(null, { status: 403 })).next().catch((thrown: unknown) => thrown);
    expect((problem as { status?: number }).status).toBe(403);
  });
});
