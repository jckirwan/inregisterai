import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { SOURCE_LIVE } from '../src/cli.ts';
import type { Live } from '../src/live.ts';
import { Registry } from '../src/registry.ts';
import { parseServeArgs, startLiveFor } from '../src/serve.ts';

setDefaultTimeout(60_000);

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const KEY = 'secret-key-123';
const HOST = 'demo.example';
const made: string[] = [];
const lives: Live[] = [];

/** A copy of the sample inside the repository (the git-ignored `generated/`), with the code paths of its cards rewritten to still reach the product. */
function copySample(): string {
  mkdirSync(join(ROOT, 'generated'), { recursive: true });
  const tmp = join(ROOT, 'generated', `test-hosted-${crypto.randomUUID().slice(0, 8)}`);
  made.push(tmp);
  cpSync(join(ROOT, 'definition'), join(tmp, 'definition'), { recursive: true });
  cpSync(join(ROOT, 'registered'), join(tmp, 'registered'), { recursive: true });
  cpSync(join(ROOT, 'recipes'), join(tmp, 'recipes'), { recursive: true });
  for (const [folder, from, to] of [
    [join(tmp, 'definition', 'blocks'), '"../../packages/', '"../../../../packages/'],
    [join(tmp, 'definition', 'behaviours'), '"../../packages/', '"../../../../packages/'],
    [join(tmp, 'registered'), "'../../packages/", "'../../../../packages/"],
  ] as const) {
    for (const file of readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter(name => name.endsWith('.json') || name.endsWith('.ts'))) {
      const path = join(folder, file);
      const text = readFileSync(path, 'utf8');
      if (text.includes(from)) writeFileSync(path, text.replaceAll(from, to));
    }
  }
  return realpathSync(join(tmp, 'definition'));
}

/** Every file under a folder, with its text. */
function snapshot(folder: string): Record<string, string> {
  const files: Record<string, string> = {};
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) files[join(entry.parentPath, entry.name)] = readFileSync(join(entry.parentPath, entry.name), 'utf8');
  }
  return files;
}

async function start(publicOptions: { hosts: string[]; writeKey?: string } | undefined): Promise<{ live: Live; root: string; registry: Registry }> {
  const root = copySample();
  const registry = new Registry(root);
  const live = await startLiveFor(registry, SOURCE_LIVE, { version: '0.5.0', ...(publicOptions === undefined ? {} : { public: publicOptions }) });
  lives.push(live);
  return { live, root, registry };
}

afterAll(async () => {
  for (const live of lives) await live.close();
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

interface Reply {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: string;
}

function send(live: Live, path: string, options: { method?: string; host?: string; headers?: Record<string, string>; body?: string } = {}): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const headers: Record<string, string> = { ...(options.host === undefined ? {} : { host: options.host }), ...options.headers };
    const req = request({ host: '127.0.0.1', port: live.port, path, method: options.method ?? 'GET', headers }, response => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode ?? 0, headers: response.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end(options.body);
  });
}

/** One JSON-RPC call to /mcp. The answer is read from the SSE body or from plain JSON. */
async function rpc(live: Live, method: string, params: unknown, options: { key?: string; host?: string } = {}): Promise<{ reply: Reply; message: { result?: Record<string, unknown>; error?: { message?: string } } | undefined }> {
  const reply = await send(live, '/mcp', {
    method: 'POST',
    host: options.host ?? HOST,
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(options.key === undefined ? {} : { authorization: `Bearer ${options.key}` }) },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const data = /^data: (.*)$/m.exec(reply.body)?.[1] ?? (reply.body.trim().startsWith('{') ? reply.body : undefined);
  return { reply, message: data === undefined ? undefined : (JSON.parse(data) as never) };
}

const toolNames = async (live: Live, key?: string): Promise<string[]> => {
  const { message } = await rpc(live, 'tools/list', {}, key === undefined ? {} : { key });
  return ((message?.result?.['tools'] ?? []) as { name: string }[]).map(tool => tool.name).sort();
};

const textOf = (message: { result?: Record<string, unknown> } | undefined): string => ((message?.result?.['content'] ?? []) as { text?: string }[]).map(part => part.text ?? '').join('\n');
const GOOD = { edits: [{ card: 'home-page', at: '0', append: { heading: { rank: 2, text: '#signup.name' } } }] };

describe('/health', () => {
  test('says the commit the registry was built from, when the host gives one', async () => {
    // The deploy workflow waits for this before it lets the site go out, so the registry is always first.
    const live = await startLiveFor(new Registry(copySample()), SOURCE_LIVE, { version: '0.5.0', commit: 'abc1234' });
    lives.push(live);
    const reply = await send(live, '/health', {});
    expect(JSON.parse(reply.body)).toEqual({ ok: true, version: 1, release: '0.5.0', saved: false, commit: 'abc1234' });
  });

  test('says not ok, with the reason, when the definition fails the check, so a deploy stops before the site follows it (issue 247)', async () => {
    const folder = copySample();
    rmSync(join(folder, 'compositions'), { recursive: true, force: true });
    const registry = new Registry(folder);
    expect(registry.problems.some(problem => problem.severity === 'error')).toBe(true);
    const live = await startLiveFor(registry, SOURCE_LIVE, { version: '0.5.0', commit: 'abc1234' });
    lives.push(live);
    const reply = await send(live, '/health', {});
    expect(reply.status).toBe(503);
    const body = JSON.parse(reply.body) as { ok: boolean; reason: string; problems: number; commit: string };
    expect(body.ok).toBe(false);
    expect(body.problems).toBeGreaterThan(0);
    expect(body.reason).toMatch(/^IR\d{3}/);
    expect(body.commit).toBe('abc1234');
  });

  test('answers 200 JSON for any Host, hosted and local', async () => {
    const hosted = await start({ hosts: [HOST], writeKey: KEY });
    const local = await start(undefined);
    for (const live of [hosted.live, local.live]) {
      for (const host of [undefined, 'evil.example', HOST, 'localhost', 'nonsense host']) {
        const reply = await send(live, '/health', host === undefined ? {} : { host });
        expect(reply.status).toBe(200);
        expect(String(reply.headers['content-type'])).toContain('application/json');
        // release is the product's release the registry runs: start() above starts it as 0.5.0.
        expect(JSON.parse(reply.body)).toEqual({ ok: true, version: 1, release: '0.5.0', saved: false });
      }
    }
  });
});

describe('hosted: who is answered', () => {
  let live: Live;
  let registry: Registry;
  beforeAll(async () => {
    ({ live, registry } = await start({ hosts: ['Demo.Example'], writeKey: KEY }));
  });

  test('the url is the first host over https', () => {
    expect(live.url).toBe('https://demo.example');
  });

  test('a listed host is answered; an unlisted one is 403; localhost still is answered', async () => {
    expect((await send(live, '/', { host: HOST })).status).toBe(200);
    const refused = await send(live, '/', { host: 'evil.example' });
    expect(refused.status).toBe(403);
    expect(refused.body).toContain('does not answer for that host name');
    expect((await send(live, '/', { host: `localhost:${live.port}` })).status).toBe(200);
    expect((await send(live, '/', { host: `127.0.0.1:${live.port}` })).status).toBe(200);
  });

  test('host matching ignores the port and letter case', async () => {
    expect((await send(live, '/', { host: 'DEMO.EXAMPLE' })).status).toBe(200);
    expect((await send(live, '/', { host: `demo.example:8443` })).status).toBe(200);
    expect((await send(live, '/', { host: `Demo.Example:443` })).status).toBe(200);
    expect((await send(live, '/', { host: `demo.example.evil.example` })).status).toBe(403);
    expect((await send(live, '/', { host: `xdemo.example` })).status).toBe(403);
    expect((await send(live, '/', { host: `evil.example:${live.port}` })).status).toBe(403);
  });

  test('a request with no Host at all is not answered as a listed host', async () => {
    const reply = await send(live, '/', { headers: { host: '' } });
    expect(reply.status).toBe(403);
  });

  test('a foreign Origin may read a page and the stylesheet', async () => {
    const origin = { origin: 'https://some-other-site.example' };
    const page = await send(live, '/pages/pricing-page', { host: HOST, headers: origin });
    expect(page.status).toBe(200);
    expect(page.body).toContain('<!doctype html>');
    expect((await send(live, '/stylesheet.css', { host: HOST, headers: origin })).status).toBe(200);
    expect((await send(live, '/state/stylesheet', { host: HOST, headers: origin })).status).toBe(200);
  });

  test('a foreign Origin may subscribe on the web socket; an unlisted host may not', async () => {
    const socket = new WebSocket(`ws://127.0.0.1:${live.port}/live`, { headers: { Host: HOST, Origin: 'https://some-other-site.example' } });
    const got = await new Promise<{ type?: string; key?: string }>((resolve, reject) => {
      socket.on('open', () => socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: ['stylesheet'] })));
      socket.on('message', data => resolve(JSON.parse(data.toString()) as never));
      socket.on('error', reject);
    });
    expect(got).toMatchObject({ type: 'state', key: 'stylesheet' });
    socket.close();
    const bad = new WebSocket(`ws://127.0.0.1:${live.port}/live`, { headers: { Host: 'evil.example' } });
    bad.on('error', () => undefined);
    await expect(new Promise<void>((resolve, reject) => { bad.once('open', () => resolve()); bad.once('error', reject); bad.once('unexpected-response', () => reject(new Error('refused'))); })).rejects.toThrow();
    expect(registry.version).toBe(1);
  });
});

describe('hosted: /mcp', () => {
  let live: Live;
  let root: string;
  beforeAll(async () => {
    ({ live, root } = await start({ hosts: [HOST], writeKey: KEY }));
  });
  const page = (): string => readFileSync(join(root, 'pages', 'home.json'), 'utf8');

  test('with no key it still lists register, so a tool learns it must sign in, and calling it is 401', async () => {
    expect(await toolNames(live)).toEqual(['find', 'get', 'register']);
  });

  test('with no key a register call fails and writes nothing', async () => {
    const files = snapshot(root);
    const { reply, message } = await rpc(live, 'tools/call', { name: 'register', arguments: GOOD });
    const failed = reply.status >= 400 || message?.error !== undefined || (message?.result?.['isError'] as boolean | undefined) === true;
    expect(failed).toBe(true);
    expect(snapshot(root)).toEqual(files);
  });

  test('with the right key it names all three, and a good edit is accepted and written', async () => {
    expect(await toolNames(live, KEY)).toEqual(['find', 'get', 'register']);
    const before = page();
    const { message } = await rpc(live, 'tools/call', { name: 'register', arguments: GOOD }, { key: KEY });
    expect(textOf(message).startsWith('Accepted')).toBe(true);
    expect(page()).not.toBe(before);
    expect(page()).toContain('"heading"');
  });

  test('a wrong key is 401 and writes nothing', async () => {
    const files = snapshot(root);
    for (const key of ['wrong-key', 'secret-key-124', KEY.toUpperCase(), `${KEY}x`, `x${KEY}`]) {
      const { reply } = await rpc(live, 'tools/call', { name: 'register', arguments: GOOD }, { key });
      expect(reply.status).toBe(401);
    }
    expect((await rpc(live, 'tools/list', {}, { key: 'wrong-key' })).reply.status).toBe(401);
    expect(snapshot(root)).toEqual(files);
  });

  test('a key that is a prefix of the right one is 401', async () => {
    const files = snapshot(root);
    for (const key of [KEY.slice(0, -1), KEY.slice(0, 6), 's']) {
      expect((await rpc(live, 'tools/call', { name: 'register', arguments: GOOD }, { key })).reply.status).toBe(401);
    }
    expect(snapshot(root)).toEqual(files);
  });

  test('other Authorization shapes are not the key', async () => {
    const files = snapshot(root);
    for (const authorization of [KEY, `Basic ${KEY}`, `bearer ${KEY}`, `Bearer`, `Bearer `]) {
      const reply = await send(live, '/mcp', { method: 'POST', host: HOST, headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'register', arguments: GOOD } }) });
      if (reply.status === 200) expect(reply.body).not.toContain('Accepted');
      else expect([401, 400, 403, 404]).toContain(reply.status);
    }
    expect(snapshot(root)).toEqual(files);
  });

  test('a 401 and every answer leaks nothing about the key or the environment', async () => {
    const replies: Reply[] = [];
    for (const key of ['wrong-key', KEY.slice(0, 4), `${KEY}-and-more`]) replies.push((await rpc(live, 'tools/list', {}, { key })).reply);
    replies.push((await rpc(live, 'tools/list', {})).reply);
    replies.push((await rpc(live, 'tools/list', {}, { key: KEY })).reply);
    replies.push((await rpc(live, 'tools/call', { name: 'register', arguments: GOOD })).reply);
    replies.push((await rpc(live, 'tools/call', { name: 'get', arguments: { names: ['home-page'] } }, { key: KEY })).reply);
    replies.push((await rpc(live, 'tools/call', { name: 'register', arguments: { edits: [{ card: 'home-page', at: '9.9', remove: true }] } }, { key: KEY })).reply);
    replies.push(await send(live, '/health', { host: HOST }));
    replies.push(await send(live, '/mcp', { host: HOST }));
    const unauthorised = replies.slice(0, 3);
    for (const reply of unauthorised) {
      expect(reply.status).toBe(401);
      expect(JSON.parse(reply.body)).toEqual({ error: 'invalid_token', error_description: 'That is not the write key.' });
      expect(Object.keys(reply.headers).filter(name => /key|token/i.test(name))).toEqual([]);
    }
    // Every 401 is the same, whatever was shown.
    expect(new Set(unauthorised.map(reply => reply.body)).size).toBe(1);
    expect(new Set(unauthorised.map(reply => JSON.stringify(reply.headers['www-authenticate'] ?? null))).size).toBe(1);
    const environment = Object.entries(process.env).filter(([name, value]) => value !== undefined && value.length >= 8 && /^(HOME|USER|PATH|PWD|SHELL|TMPDIR)$/.test(name));
    for (const reply of replies) {
      const everything = reply.body + JSON.stringify(reply.headers);
      expect(everything).not.toContain(KEY);
      expect(everything).not.toContain(KEY.slice(0, 8));
      for (const [, value] of environment) expect(everything).not.toContain(value as string);
    }
  });

  test('get over hosted MCP says where the page is as HTML5', async () => {
    const { message } = await rpc(live, 'tools/call', { name: 'get', arguments: { names: ['pricing-page'] } });
    expect(textOf(message)).toContain(`As HTML5: https://${HOST}/pages/pricing-page`);
    const { message: block } = await rpc(live, 'tools/call', { name: 'get', arguments: { names: ['heading'] } });
    expect(textOf(block)).not.toContain('As HTML5');
  });

  test('find works with no key', async () => {
    const { message } = await rpc(live, 'tools/call', { name: 'find', arguments: { query: 'button' } });
    expect(textOf(message)).toContain('button');
  });

  test('an unlisted host gets 403 on /mcp, even with the key', async () => {
    const { reply } = await rpc(live, 'tools/list', {}, { key: KEY, host: 'evil.example' });
    expect(reply.status).toBe(403);
  });
});

describe('hosted with no write key', () => {
  let live: Live;
  let root: string;
  beforeAll(async () => {
    ({ live, root } = await start({ hosts: [HOST] }));
  });

  test('no key is read-only', async () => {
    expect(await toolNames(live)).toEqual(['find', 'get']);
  });

  test('any bearer value is 401, and nothing is written', async () => {
    const files = snapshot(root);
    for (const key of ['anything', 'undefined', 'null', 'x y']) {
      const { reply } = await rpc(live, 'tools/call', { name: 'register', arguments: GOOD }, { key });
      expect(reply.status).toBe(401);
    }
    // "Bearer " with nothing after it shows no key at all, which is the same as no header: read-only.
    const { reply, message } = await rpc(live, 'tools/call', { name: 'register', arguments: GOOD }, { key: '' });
    expect(reply.status === 401 || message?.error !== undefined || (message?.result?.['isError'] as boolean | undefined) === true).toBe(true);
    expect(snapshot(root)).toEqual(files);
  });

  test('PUT /content is 401 whatever is shown', async () => {
    for (const headers of [{}, { authorization: 'Bearer anything' }, { authorization: 'Bearer ' }]) {
      expect((await send(live, '/content/home-page', { method: 'PUT', host: HOST, headers, body: '{}' })).status).toBe(401);
    }
  });

  test('an empty write key is treated as no key', async () => {
    const other = await start({ hosts: [HOST], writeKey: '' });
    expect((await rpc(other.live, 'tools/list', {}, { key: 'anything' })).reply.status).toBe(401);
    expect(await toolNames(other.live)).toEqual(['find', 'get']);
  });
});

describe('hosted: PUT /content', () => {
  let live: Live;
  beforeAll(async () => {
    ({ live } = await start({ hosts: [HOST], writeKey: KEY }));
  });
  const put = (key?: string, path = '/content/home-page'): Promise<Reply> =>
    send(live, path, { method: 'PUT', host: HOST, headers: key === undefined ? {} : { authorization: `Bearer ${key}` }, body: JSON.stringify({ title: 'T', intro: 'I' }) });

  test('401 without the key, 401 with a wrong key, 200 with the right key', async () => {
    expect((await put()).status).toBe(401);
    expect((await put('wrong')).status).toBe(401);
    expect((await put(KEY.slice(0, -1))).status).toBe(401);
    expect((await put(KEY)).status).toBe(200);
  });

  test('the key is checked before the page is, so a stranger learns nothing about pages', async () => {
    expect((await put(undefined, '/content/no-such-page')).status).toBe(401);
    expect((await put(KEY, '/content/no-such-page')).status).toBe(404);
  });
});

describe('local mode /mcp', () => {
  let live: Live;
  beforeAll(async () => {
    ({ live } = await start(undefined));
  });

  test('names all three tools with no key', async () => {
    const reply = await send(live, '/mcp', {
      method: 'POST',
      host: `127.0.0.1:${live.port}`,
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
    });
    expect(reply.status).toBe(200);
    const data = /^data: (.*)$/m.exec(reply.body)?.[1] ?? reply.body;
    const names = (JSON.parse(data) as { result: { tools: { name: string }[] } }).result.tools.map(tool => tool.name).sort();
    expect(names).toEqual(['find', 'get', 'register']);
  });

  test('a foreign host or origin is still refused', async () => {
    expect((await rpc(live, 'tools/list', {}, { host: 'evil.example' })).reply.status).toBe(403);
  });

  test('get does not mention HTML5 as a public https address', async () => {
    const reply = await send(live, '/mcp', {
      method: 'POST',
      host: `127.0.0.1:${live.port}`,
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'get', arguments: { names: ['pricing-page'] } } }),
    });
    expect(reply.body).toContain(`As HTML5: http://127.0.0.1:${live.port}/pages/pricing-page`);
  });
});

describe('parseServeArgs --public', () => {
  test('--public gives public: true, and without it there is no public key', () => {
    expect(parseServeArgs(['definition', '--public'])).toEqual({ definitionDir: 'definition', public: true });
    expect(parseServeArgs(['--public', '--port', '8080'])).toEqual({ definitionDir: 'definition', port: 8080, public: true });
    const plain = parseServeArgs(['definition']);
    expect(plain).toEqual({ definitionDir: 'definition' });
    expect('public' in plain).toBe(false);
  });
});

describe('read-only is read-only', () => {
  let live: Live;
  let root: string;
  let registry: Registry;
  beforeAll(async () => {
    ({ live, root, registry } = await start({ hosts: [HOST], writeKey: KEY }));
  });

  test('nothing an unauthenticated caller does changes a file or the version', async () => {
    const files = snapshot(root);
    const everything = snapshot(join(root, '..'));
    const calls: unknown[] = [
      { name: 'register', arguments: GOOD },
      { name: 'register', arguments: { words: { en: { 'x.y': 'z' }, es: { 'x.y': 'z' }, fr: { 'x.y': 'z' } } } },
      { name: 'register', arguments: { removeCards: ['home-page'] } },
      { name: 'register', arguments: { brands: { a: { '--color-action': '#000000' } } } },
      { name: 'register', arguments: { languages: ['de'] } },
      { name: 'Register', arguments: GOOD },
      { name: '../register', arguments: GOOD },
      { name: 'get', arguments: { names: ['home-page'], edits: GOOD.edits, register: GOOD } },
      { name: 'find', arguments: { query: 'x', edits: GOOD.edits } },
    ];
    for (const params of calls) await rpc(live, 'tools/call', params);
    // Other protocol methods that might reach a write path.
    for (const method of ['resources/list', 'prompts/list', 'tasks/list', 'completion/complete', 'logging/setLevel', 'notifications/initialized', 'initialize', 'tools/register', 'register']) {
      await rpc(live, method, {});
    }
    // A batch.
    await send(live, '/mcp', {
      method: 'POST',
      host: HOST,
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      body: JSON.stringify([{ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'register', arguments: GOOD } }]),
    });
    // Content, with and without a key header of the wrong kind.
    for (const headers of [{}, { authorization: 'Bearer nope' }, { authorization: KEY }, { 'x-forwarded-for': '127.0.0.1' }, { 'x-write-key': KEY }, { authorization: `Bearer ${KEY.slice(0, 5)}` }]) {
      await send(live, '/content/home-page', { method: 'PUT', host: HOST, headers, body: '{"title":"T"}' });
      await send(live, '/content/home-page', { method: 'PUT', host: `localhost:${live.port}`, headers, body: '{"title":"T"}' });
    }
    // Odd methods on pages, state and everything else.
    for (const method of ['POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS', 'TRACE', 'CONNECT', 'PROPFIND', 'COPY', 'MOVE']) {
      for (const path of ['/pages/home-page', '/state/stylesheet', '/state/page%3Ahome-page%3Aen', '/', '/stylesheet.css', '/content/home-page/x', '/mcp/extra', '/pages/../definition']) {
        await send(live, path, { method, host: HOST, body: '{"title":"T"}' }).catch(() => undefined);
      }
    }
    for (const path of ['/pages/%2e%2e%2fdefinition%2finregister.json', '/pages/..%2f..%2fetc%2fpasswd', '/state/..%2f..', '/pages/home-page?lang=../../x', '/pages/home-page?brand=../../x']) {
      await send(live, path, { host: HOST }).catch(() => undefined);
    }
    // The web socket: unknown types, writes dressed as subscriptions, wrong shapes.
    const socket = new WebSocket(`ws://127.0.0.1:${live.port}/live`, { headers: { Host: HOST, Origin: 'https://some-other-site.example' } });
    await new Promise<void>((resolve, reject) => { socket.once('open', () => resolve()); socket.once('error', reject); });
    for (const message of [
      { v: 1, type: 'register', change: GOOD },
      { v: 1, type: 'edit', ...GOOD },
      { v: 1, type: 'setContent', page: 'home-page', content: { title: 'T' } },
      { v: 1, type: 'put', path: '/content/home-page', body: {} },
      { v: 1, type: 'subscribe', keys: ['../../etc/passwd', 'page:../x:en', 'content:home-page'] },
      { v: 1, type: 'unsubscribe', keys: 'stylesheet' },
      { v: 1, type: 'subscribe', keys: { length: 3 } },
      { v: 1, type: '__proto__', keys: ['x'] },
      { v: 1, type: 'constructor' },
      [],
      'text',
    ]) socket.send(JSON.stringify(message));
    await Bun.sleep(600);
    socket.close();
    expect(snapshot(root)).toEqual(files);
    expect(snapshot(join(root, '..'))).toEqual(everything);
    expect(registry.version).toBe(1);
    // And the live server still works.
    expect((await send(live, '/pages/home-page', { host: HOST })).body).not.toContain('"T"');
  });

  test('handed-in content is kept only by someone with the key', async () => {
    await send(live, '/content/home-page', { method: 'PUT', host: HOST, body: JSON.stringify({ title: 'Stranger Title', intro: 'x' }) });
    expect((await send(live, '/pages/home-page', { host: HOST })).body).not.toContain('Stranger Title');
  });
});

describe('a web socket message that is the JSON text null', () => {
  // live.ts line 347 reads `message.keys` from whatever JSON.parse gave, and `null` has no keys. The handler throws, and the
  // error is uncaught: any visitor to a hosted service can raise it. It runs in a process of its own so the test run is not hurt.
  test('does not raise an uncaught error in the service', async () => {
    const name = `test-hosted-null-${crypto.randomUUID().slice(0, 8)}`;
    made.push(join(ROOT, 'generated', name));
    const child = Bun.spawn([process.execPath, join(import.meta.dir, 'null-child.ts'), name], { stdout: 'pipe', stderr: 'pipe' });
    const [out, err] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text()]);
    await child.exited;
    expect(out).toContain('STILL ALIVE 200');
    expect(err).not.toContain('TypeError');
  });
});
