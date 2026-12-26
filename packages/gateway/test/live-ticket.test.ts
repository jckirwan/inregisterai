import { describe, expect, test } from 'bun:test';
import { createGateway } from '../src/index.ts';
import { askLiveTicket } from '../../web/src/server/live-ticket.ts';
import type { GatewayOptions } from '../src/index.ts';

/** The site's gateway asks the registry for the one-time code, and hands the browser only the code (#380, 0123). */

const KEY = 'project-key-that-no-browser-may-see';
const REGISTRY = 'https://registry.example.com/p/shop';
const SITE = 'https://site.example';

interface Sent {
  url: string;
  init: RequestInit;
}

function gateway(answer: () => Response | Promise<Response>, extra: Partial<GatewayOptions> = {}) {
  const sent: Sent[] = [];
  const lines: string[] = [];
  const made = createGateway({
    contract: { calls: {} },
    clientOf: () => 'caller',
    live: { registry: REGISTRY, key: KEY },
    log: line => lines.push(line),
    fetch: async (url, init) => {
      sent.push({ url, init });
      return answer();
    },
    ...extra,
  });
  return { made, sent, lines };
}

const ask = (made: ReturnType<typeof createGateway>, init: RequestInit = { method: 'POST' }): Promise<Response> => made.handle(new Request(`${SITE}/ir-gateway/live-ticket`, init));

/** Everything a browser is given: the status line's parts, every header and the body. */
const seen = async (response: Response): Promise<string> => `${response.status} ${[...response.headers].join(' ')} ${await response.text()}`;

describe('POST /live-ticket', () => {
  test('asks the registry with the key, and answers the code and nothing else', async () => {
    const { made, sent, lines } = gateway(() => Response.json({ ticket: 'abc123', expiresIn: 30, note: 'x' }));
    const answered = await ask(made);
    expect(answered.status).toBe(200);
    expect(answered.headers.get('cache-control')).toBe('no-store');
    expect(await answered.json()).toEqual({ ticket: 'abc123' });
    expect(sent).toHaveLength(1);
    expect(sent[0]?.url).toBe(`${REGISTRY}/live-ticket`);
    expect(sent[0]?.init.method).toBe('POST');
    expect(sent[0]?.init.redirect).toBe('manual');
    expect(sent[0]?.init.signal).toBeInstanceOf(AbortSignal);
    expect(new Headers(sent[0]?.init.headers).get('authorization')).toBe(`Bearer ${KEY}`);
    expect(lines.join('\n')).not.toContain(KEY);
  });

  test('the key is in no answer and no log, whatever the registry says', async () => {
    for (const answer of [() => Response.json({ ticket: KEY }), () => new Response(`bad ${KEY}`, { status: 401 }), () => new Response(null, { status: 302, headers: { location: `https://elsewhere.example/${KEY}` } }), () => Promise.reject(new Error(`no route with ${KEY}`))]) {
      const { made, lines } = gateway(answer);
      const answered = await ask(made);
      expect(answered.status).toBe(502);
      expect(await seen(answered)).not.toContain(KEY);
      expect(lines.join('\n')).not.toContain(KEY);
      expect(lines.some(line => line.includes('live-ticket'))).toBe(true);
    }
  });

  test("another site's page is refused before the registry is asked, and each caller has a limit", async () => {
    const other = gateway(() => Response.json({ ticket: 'abc' }));
    expect((await ask(other.made, { method: 'POST', headers: { origin: 'https://other.example' } })).status).toBe(403);
    expect(other.sent).toHaveLength(0);
    const limited = gateway(() => Response.json({ ticket: 'abc' }), { over: () => true });
    expect((await ask(limited.made)).status).toBe(429);
    expect(limited.sent).toHaveLength(0);
  });

  test('only a POST, and only when the gateway was given a project', async () => {
    const { made, sent } = gateway(() => Response.json({ ticket: 'abc' }));
    expect((await ask(made, { method: 'GET' })).status).toBe(405);
    const none = createGateway({ contract: { calls: {} }, clientOf: () => 'caller' });
    expect((await ask(none)).status).toBe(404);
    expect(sent).toHaveLength(0);
  });

  test('a gateway does not start with no key, or an address the key may not be sent to', () => {
    for (const live of [{ registry: REGISTRY, key: '' }, { registry: 'http://registry.example.com/p/shop', key: KEY }, { registry: `${REGISTRY}?key=1`, key: KEY }, { registry: 'not an address', key: KEY }]) {
      expect(() => createGateway({ contract: { calls: {} }, clientOf: () => 'caller', live })).toThrow();
    }
  });
});

describe('asking for a code with a key that cannot be sent', () => {
  test.each(['stand-in-key\nsecond-line', 'stand-in-key-\u2603', 'stand-in-key\r\n'.repeat(2)])('says only our own words for %j', async key => {
    const problem = await askLiveTicket('http://127.0.0.1:9', key, AbortSignal.timeout(2_000)).then(
      () => undefined,
      (thrown: unknown) => thrown,
    );
    expect(problem).toBeInstanceOf(Error);
    const all = `${String(problem)}\n${(problem as Error).stack ?? ''}\n${JSON.stringify(problem, Object.getOwnPropertyNames(problem as object))}`;
    expect(all).not.toContain('stand-in-key');
    expect((problem as Error).message).toBe('the registry could not be asked');
  });
});
