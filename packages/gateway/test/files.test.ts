/** A visitor's files through the gateway (0158): only for a session, only so big, and only to the API of the call. */
import { describe, expect, test } from 'bun:test';
import type { Api, Call } from '@inregister/definition';
import { FILES_HEADER, createGateway } from '../src/index.ts';
import type { GatewayOptions } from '../src/index.ts';

const SITE = 'https://site.example';
const apis: Record<string, Api> = { account: { purpose: 'The account service.', base: { $setting: 'account.url' }, session: { source: 'provider', provider: 'stand-in-id' } } };
const calls = {
  'account.photo': { purpose: 'My photo.', backend: { method: 'POST', path: '/photo', api: 'account' }, takes: { type: 'object', properties: { title: { type: 'string' }, photo: { type: 'file' }, more: { type: 'array', items: { type: 'file' } } }, required: ['photo'] }, returns: { type: 'object' } },
  'account.name': { purpose: 'My name.', backend: { method: 'POST', path: '/name', api: 'account' }, takes: { type: 'object', properties: { name: { type: 'string' } } }, returns: { type: 'object' } },
} as unknown as Record<string, Call>;

interface Sent {
  readonly url: string;
  readonly init: RequestInit;
}
function gateway(extra: Partial<GatewayOptions> = {}, answer: (sent: Sent) => Response | Promise<Response> = () => Response.json({ ok: true })) {
  const sent: Sent[] = [];
  const asked: string[] = [];
  const made = createGateway({
    contract: { calls, apis, providers: ['stand-in-id'] },
    settings: { 'account.url': 'https://account.example' },
    adapters: {
      'stand-in-id': {
        token: async session => (asked.push(session), { good: 'token-good', old: 'token-old', new: 'token-new' }[session]),
        refresh: async session => (session === 'old' ? 'new' : undefined),
        signOut: async () => undefined,
      },
    },
    clientOf: () => 'caller',
    singleCopy: true,
    fetch: async (url, init) => {
      const one = { url, init };
      sent.push(one);
      return answer(one);
    },
    ...extra,
  });
  return { made, sent, asked };
}

const photo = new File(['a photo'], 'me.png', { type: 'image/png' });
function form(parts: readonly (readonly [string, string | File])[]): FormData {
  const made = new FormData();
  for (const [name, value] of parts) made.append(name, value as string);
  return made;
}
const fine = (): FormData => form([['input', '{"title":"Me"}'], ['files.photo', photo], ['files.more', photo]]);
const send = (body: BodyInit, { session = 'good', headers = { [FILES_HEADER]: '1' }, name = 'account.photo' }: { session?: string | undefined; headers?: Record<string, string>; name?: string } = {}): Request =>
  new Request(`${SITE}/ir-gateway/call/${name}`, { method: 'POST', headers: { ...headers, ...(session === '' ? {} : { cookie: `__Host-ir-session=${session}` }) }, body });
const partsOf = (body: unknown): unknown[] => [...(body as FormData).entries()].map(([name, value]) => [name, typeof value === 'string' ? value : `${(value as File).name} ${(value as File).type} ${(value as File).size}`]);

describe('files through the gateway', () => {
  test('go to the API as a form, with the token added here', async () => {
    const { made, sent } = gateway();
    const answer = await made.handle(send(fine()));
    expect([answer.status, await answer.json()]).toEqual([200, { ok: true }]);
    expect(sent[0]?.url).toBe('https://account.example/photo');
    expect(sent[0]?.init.headers).toEqual({ authorization: 'Bearer token-good' });
    expect(partsOf(sent[0]?.init.body)).toEqual([['title', 'Me'], ['photo', 'me.png image/png 7'], ['more', 'me.png image/png 7']]);
  });

  test('are sent once more, whole, after the session was renewed', async () => {
    const { made, sent } = gateway({}, ({ init }) => ((init.headers as Record<string, string>)['authorization'] === 'Bearer token-old' ? new Response(null, { status: 401 }) : Response.json({ ok: true })));
    const answer = await made.handle(send(fine(), { session: 'old' }));
    expect(answer.status).toBe(200);
    expect(sent.map(one => partsOf(one.init.body).length)).toEqual([3, 3]);
  });

  test('are not read at all for a visitor with no session', async () => {
    const { made, sent } = gateway();
    for (const session of ['', 'nobody']) {
      const request = send(fine(), { session });
      expect((await made.handle(request)).status).toBe(401);
      expect(request.bodyUsed).toBe(false);
    }
    expect(sent).toEqual([]);
  });

  test('are taken only with the header another site cannot add', async () => {
    const { made, asked } = gateway();
    expect((await made.handle(send(fine(), { headers: {} }))).status).toBe(415);
    expect((await made.handle(send('{"input":{}}', { headers: { 'content-type': 'application/json' } }))).status).toBe(415);
    // A call that takes no file takes no form.
    expect((await made.handle(send(fine(), { name: 'account.name' }))).status).toBe(415);
    expect(asked).toEqual([]);
  });

  test('may be only so big, and take only so long', async () => {
    const small = gateway({ files: { most: 200 } });
    const refused = await small.made.handle(send(form([['input', '{}'], ['files.photo', new File(['x'.repeat(500)], 'big.png')]])));
    expect(refused.status).toBe(413);
    const slow = gateway({ files: { wait: 20 } });
    const never = new ReadableStream<Uint8Array>({ start: () => undefined });
    const late = new Request(`${SITE}/ir-gateway/call/account.photo`, { method: 'POST', headers: { [FILES_HEADER]: '1', 'content-type': 'multipart/form-data; boundary=x', cookie: '__Host-ir-session=good' }, body: never, duplex: 'half' } as RequestInit);
    expect((await slow.made.handle(late)).status).toBe(408);
    expect([...small.sent, ...slow.sent]).toEqual([]);
  });

  test('are held for only so many calls at once, and the place is given back', async () => {
    let open: () => void = () => undefined;
    const wait = new Promise<void>(done => (open = done));
    const { made } = gateway({ files: { atOnce: 1 } }, async () => (await wait, Response.json({})));
    const first = made.handle(send(fine()));
    expect((await made.handle(send(fine()))).status).toBe(503);
    open();
    expect((await first).status).toBe(200);
    expect((await made.handle(send(fine()))).status).toBe(200);
  });

  test.each([
    ['a part the call does not take', form([['input', '{}'], ['files.photo', photo], ['files.other', photo]])],
    ['a file beside the parts', form([['photo', photo]])],
    ['words in place of a file', form([['files.photo', 'me.png']])],
    ['two files where one goes', form([['files.photo', photo], ['files.photo', photo]])],
    ['a needed file left out', form([['input', '{"title":"Me"}']])],
    ['a file written in the input', form([['input', '{"photo":"me.png"}']])],
    ['an input that is not JSON', form([['input', '{'], ['files.photo', photo]])],
    ['an input that is a list', form([['input', '[]'], ['files.photo', photo]])],
  ])('%s is refused, and nothing is sent', async (_what, body) => {
    const { made, sent } = gateway();
    expect((await made.handle(send(body))).status).toBe(400);
    expect(sent).toEqual([]);
  });

  test('reach a connector apart from the input, and it sends them with the token added', async () => {
    const seen: unknown[] = [];
    const { made, sent } = gateway({
      connectors: {
        account: held => async request => {
          seen.push(request.input, Object.keys(request.files ?? {}), request.body);
          const answer = await held(request.url, { method: 'POST', body: request.form ?? '' });
          return answer.json();
        },
      },
    });
    expect((await made.handle(send(fine()))).status).toBe(200);
    expect(seen).toEqual([{ title: 'Me' }, ['photo', 'more'], undefined]);
    const headers = sent[0]?.init.headers as Record<string, string>;
    expect(headers['authorization']).toBe('Bearer token-good');
    expect(headers['content-type']).toStartWith('multipart/form-data; boundary=');
  });
});
