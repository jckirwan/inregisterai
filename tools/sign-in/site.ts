/** A small site for one run: one of the sign-in recipes and the real gateway, over https on this machine. */
import type { Api, Call } from '../../packages/definition/src/index.ts';
import { createGateway } from '../../packages/gateway/src/index.ts';
import type { SessionAdapter } from '../../packages/gateway/src/index.ts';
import type { Keys } from './keys.ts';

const ADAPTER = 'company-id';
const orders: Api = { purpose: 'Orders.', base: { $setting: 'orders.url' }, session: { source: 'provider', provider: ADAPTER } };
const list: Call = { purpose: 'My orders.', backend: { method: 'GET', path: '/orders', api: 'orders' }, returns: { type: 'object', properties: { count: { type: 'number' } }, required: ['count'] } };
const PAGE = '<!doctype html><html lang="en"><title>A page</title><h1>A page</h1><form id="out" method="post" action="/sign-in/sign-out"><button>Sign out</button></form></html>';

export interface Site {
  /** Every answer a browser was given, as text: what must never hold a token. */
  readonly answers: readonly string[];
  stop(): void;
}

export function startSite(options: {
  readonly port: number;
  readonly tls: Keys;
  readonly adapter: SessionAdapter;
  readonly signIn: { owns(url: string): boolean; handle(request: Request): Promise<Response> };
  /** The backend: is this token good? */
  readonly takes: (token: string) => Promise<boolean>;
  readonly log: (line: string) => void;
  readonly gatewayMade?: (gateway: ReturnType<typeof createGateway>) => void;
}): Site {
  const answers: string[] = [];
  const gateway = createGateway({
    contract: { calls: { 'orders.list': list }, apis: { orders }, providers: [ADAPTER], pages: { 'orders-page': { needs: 'signed-in', data: { orders: { call: 'orders.list' } } } } },
    // Answered by `fetch` below. Nothing is sent to this address.
    settings: { 'orders.url': 'https://orders.example' },
    adapters: { [ADAPTER]: options.adapter },
    clientOf: () => 'this machine',
    log: options.log,
    fetch: async (_url, init) => {
      const token = new Headers(init.headers).get('authorization')?.replace(/^Bearer /, '') ?? '';
      return (await options.takes(token)) ? Response.json({ count: 3 }) : new Response(null, { status: 401 });
    },
  });
  options.gatewayMade?.(gateway);
  const server = Bun.serve({
    hostname: 'localhost',
    port: options.port,
    tls: { cert: options.tls.certificate, key: options.tls.privateKey },
    async fetch(request) {
      const answer = gateway.owns(request.url) ? await gateway.handle(request) : options.signIn.owns(request.url) ? await options.signIn.handle(request) : new Response(PAGE, { headers: { 'content-type': 'text/html; charset=utf-8' } });
      answers.push(`${JSON.stringify([...answer.headers])}\n${await answer.clone().text()}`);
      return answer;
    },
  });
  return { answers, stop: () => void server.stop(true) };
}

export { ADAPTER };
