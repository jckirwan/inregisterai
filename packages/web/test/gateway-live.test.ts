/** The page's side of a stream its gateway holds (0159): it says what it heard, opens again, and knows when to stop. */
import { describe, expect, spyOn, test } from 'bun:test';
import { gatewayStreams } from '../src/contract/gateway-live.ts';
import type { GatewayStreamOptions } from '../src/contract/gateway-live.ts';

const after = (ms = 10): Promise<void> => new Promise(done => setTimeout(done, ms));

function start(answer: (nth: number) => Response, options: GatewayStreamOptions = {}) {
  const asked: { url: string; init: RequestInit }[] = [];
  const said: { to: ReadableStreamDefaultController<Uint8Array>; line: (value: unknown) => void }[] = [];
  const heard: unknown[] = [];
  const open = (): Response => {
    const nth = asked.length - 1;
    return new Response(
      new ReadableStream<Uint8Array>({
        start(to) {
          said.push({ to, line: value => to.enqueue(new TextEncoder().encode(`${JSON.stringify(value)}\n`)) });
          asked[nth]?.init.signal?.addEventListener('abort', () => {
            try {
              to.error(new Error('aborted'));
            } catch {
              // Closed by the test already.
            }
          });
        },
      }),
    );
  };
  const streams = gatewayStreams('/ir-gateway', ['orders.mine', 'orders.other'], {
    pause: 1,
    fetch: async (url, init) => {
      asked.push({ url, init });
      const given = answer(asked.length);
      return given.status === 299 ? open() : given;
    },
    ...options,
  });
  const sink = { next: (value: unknown) => void heard.push(value), changed: () => void heard.push('changed') };
  return { streams, sink, asked, said, heard };
}
const HELD = (): Response => new Response(null, { status: 299 });

describe('a stream from the gateway', () => {
  test('is asked for by name, with the input, and says what it hears', async () => {
    const { streams, sink, asked, said, heard } = start(HELD);
    const stop = streams['orders.mine']({ shop: 'a' }, sink);
    await after();
    expect([asked[0]?.url, asked[0]?.init.method, asked[0]?.init.credentials, asked[0]?.init.body]).toEqual(['/ir-gateway/stream/orders.mine', 'POST', 'same-origin', '{"input":{"shop":"a"}}']);
    said[0]?.line({ next: { of: 1 } });
    said[0]?.line({ changed: true });
    await after();
    expect(heard).toEqual([{ of: 1 }, 'changed']);
    stop();
    await after();
    expect([asked[0]?.init.signal?.aborted, asked.length]).toEqual([true, 1]);
  });

  test('opens again when it ended, and asks the call for what it missed', async () => {
    const { streams, sink, asked, said, heard } = start(HELD);
    const stop = streams['orders.mine']({}, sink);
    await after();
    said[0]?.line({ end: 'later' });
    await after(30);
    expect([asked.length, heard]).toEqual([2, ['changed']]);
    stop();
  });

  test('has a call renew the session first', async () => {
    const { streams, sink, asked, heard } = start(nth => (nth === 1 ? new Response(null, { status: 401 }) : HELD()));
    const stop = streams['orders.mine']({}, sink);
    await after(30);
    expect([asked.length, heard]).toEqual([2, ['changed', 'changed']]);
    stop();
  });

  test('stops asking a server that cannot hold one', async () => {
    const { streams, sink, asked, heard } = start(() => new Response(null, { status: 503 }));
    streams['orders.mine']({}, sink);
    await after(150);
    expect([asked.length, heard]).toEqual([6, ['changed']]);
  });

  test('stops at once when the gateway has no such stream', async () => {
    const warned = spyOn(console, 'warn').mockImplementation(() => {});
    const { streams, sink, asked } = start(() => new Response(null, { status: 404 }));
    streams['orders.mine']({}, sink);
    await after(30);
    expect([asked.length, warned.mock.calls.length]).toEqual([1, 1]);
    warned.mockRestore();
  });

  test('holds only so many at once, and the next takes the place of one that ended', async () => {
    const { streams, sink, asked } = start(HELD, { most: 1 });
    const first = streams['orders.mine']({}, sink);
    const second = streams['orders.other']({}, sink);
    await after();
    expect(asked).toHaveLength(1);
    first();
    await after();
    expect(asked.map(one => one.url)).toEqual(['/ir-gateway/stream/orders.mine', '/ir-gateway/stream/orders.other']);
    second();
  });
});
