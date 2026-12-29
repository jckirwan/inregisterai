/**
 * Pages drawn for a site whose server is not JavaScript (0085). The service is given a visitor's data, so most of this file is
 * what someone could try, and that each is refused. Every name, key and value here is made up.
 */
import { afterAll, beforeAll, describe, expect, spyOn, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, request as httpRequest } from 'node:http';
import { connect, createServer as createTcpServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { networkInterfaces, tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocketServer } from 'ws';
import type { WebSocket } from 'ws';
import { DrawTooLarge, PageDrawer } from '../src/drawer.ts';
import { piecesOf } from '@inregister/definition';
import { HOSTED_LIMITS, runDraw, startDrawService } from '../src/draw-service.ts';
import type { DrawService, DrawServiceOptions } from '../src/draw-service.ts';
import { DRAW_USAGE } from '../src/usage.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const KEY = 'k'.repeat(40);
const SECRET = 'visitor-secret-zq91';
const folder = mkdtempSync(join(tmpdir(), 'inregister-draw-'));
const bundle = JSON.parse(readFileSync(join(ROOT, 'generated', 'web', 'definition.json'), 'utf8')) as Record<string, unknown> & { entries: Record<string, unknown> };
/** A page that shows what it is handed, as a signed-in page does. */
const account = {
  name: 'account-page',
  level: 'page',
  kind: 'composition',
  route: '/account',
  purpose: 'Test page.',
  data: { me: { call: 'account.me' } },
  content: { key: 'account', handedIn: true, shape: { type: 'object', properties: { note: { type: 'string' } }, required: ['note'] } },
  composition: [
    { use: 'heading', props: { rank: 1 }, text: { text: { $bind: 'data.me.name' } } },
    { use: 'stack', slots: { items: [{ use: 'text', text: { text: { $bind: 'content.note' } } }] } },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, [account.name]: account } };

const open: DrawService[] = [];
const start = async (extra: Partial<DrawServiceOptions> = {}): Promise<DrawService> => {
  const service = await startDrawService({ definition, key: KEY, drawerFile: join(ROOT, 'packages', 'service', 'src', 'draw-worker.ts'), drawerArgs: [join(ROOT, 'generated', 'web', 'registered.ts')], ...extra });
  open.push(service);
  return service;
};
/** A drawing process that does as `body` says with each page, for what a real page rarely does. */
const stand = (name: string, body: string): Partial<DrawServiceOptions> => {
  const file = join(folder, `${name}.ts`);
  writeFileSync(file, `import { serveDrawing } from ${JSON.stringify(join(ROOT, 'packages', 'service', 'src', 'draw-loop.ts'))};\nserveDrawing(options => { ${body} });\n`);
  return { drawerFile: file, drawerArgs: [] };
};

const logs: string[] = [];
let service: DrawService;
beforeAll(async () => {
  // Room for a busy machine. The tests of the time limit start a service of their own.
  service = await start({ log: line => logs.push(line), limits: { wait: 30_000 } });
});
afterAll(async () => {
  await Promise.all(open.map(one => one.close()));
  rmSync(folder, { recursive: true, force: true });
});

const ask = (body: unknown, headers: Record<string, string> = {}, at: DrawService = service): Promise<Response> =>
  fetch(`${at.url}/draw`, { method: 'POST', headers: { authorization: `Bearer ${KEY}`, 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
/** A request with exactly these headers, `Host` included. */
const raw = (headers: Record<string, string>, method = 'POST', path = '/draw'): Promise<{ status: number; headers: Record<string, unknown> }> =>
  new Promise((resolve, reject) => {
    const sent = httpRequest({ host: '127.0.0.1', port: service.port, method, path, headers }, response => {
      response.resume();
      resolve({ status: response.statusCode ?? 0, headers: response.headers });
    });
    sent.on('error', reject);
    sent.end(method === 'POST' ? '{"page":"account-page"}' : undefined);
  });

describe('the drawing service', () => {
  test("answers renderPageToHtml's own HTML, and the runtime takes it over with no element added, and none taken out but the server's own stylesheet", async () => {
    const asked: { options: Record<string, unknown>; html: string }[] = [];
    for (const options of [
      { page: 'landing-page' },
      { page: 'pricing-page', language: 'fr' },
      { page: 'atoms-page' },
      { page: 'account-page', language: 'es', region: 'NZ', data: { me: { name: `Ada "><script>alert(1)</script> ${SECRET}` } }, content: { note: 'Line one & "two" \u2028 été 日本' } },
    ]) {
      const response = await ask(options);
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
      asked.push({ options, html: await response.text() });
    }
    const file = join(folder, 'asked.json');
    writeFileSync(file, JSON.stringify({ definition, asked }));
    const run = Bun.spawnSync(['bun', join(import.meta.dir, 'draw-direct.ts'), file], { stdout: 'pipe', stderr: 'pipe' });
    const seen = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) ?? '[]') as { direct: string; elements: number; kept: boolean; changed: number; scripts: number }[];
    expect(seen.length).toBe(asked.length);
    for (const [index, one] of seen.entries()) {
      expect(asked[index]?.html === one.direct).toBe(true);
      expect(one.elements).toBeGreaterThan(0);
      expect({ kept: one.kept, changed: one.changed }).toEqual({ kept: true, changed: 0 });
    }
    const mine = asked[3]?.html ?? '';
    expect(mine).toContain(SECRET);
    // Text a visitor typed stays text: it closes no attribute and makes no element.
    expect(mine).not.toContain('"><script>');
    expect(seen.map(one => one.scripts)).toEqual(seen.map(() => 0));
  }, 60_000);

  test('a page holds nothing of the one drawn before it, and a group named __proto__ reaches no other page', async () => {
    const plain = { page: 'account-page', data: { me: { name: 'Bo' } }, content: { note: 'Mine' } };
    const before = await (await ask(plain)).text();
    await ask(`{"page":"account-page","data":{"me":{"name":"${SECRET}","__proto__":{"name":"${SECRET}"}},"__proto__":{"me":{"name":"${SECRET}"}}},"content":{"note":"${SECRET}","__proto__":{"note":"${SECRET}"}}}`);
    expect(await (await ask(plain)).text()).toBe(before);
    expect(await (await ask({ page: 'account-page' })).text()).not.toContain(SECRET);
  });

  test('nothing it answers may be kept, whether it draws or refuses', async () => {
    for (const response of [await ask({ page: 'account-page' }), await ask({ page: 'nope' }), await ask('{'), await ask({ page: 'account-page' }, { authorization: 'Bearer no' })]) {
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(response.headers.get('x-content-type-options')).toBe('nosniff');
      expect(response.headers.get('etag')).toBeNull();
    }
  });
});

describe('one composition, for a page that is the site\'s own (0149)', () => {
  const plan = { id: 'solo', name: `Solo "><script>alert(1)</script> ${SECRET}`, features: ['One'] };
  const good = { block: 'plan-card', id: 'post-7-1', language: 'en', props: { plan }, text: { chooseLabel: 'Choose' } };

  test("answers renderBlockToHtml's own HTML, with values as text, and logs the composition's name alone", async () => {
    const response = await ask(good);
    expect([response.status, response.headers.get('content-type'), response.headers.get('cache-control')]).toEqual([200, 'text/html; charset=utf-8', 'no-store']);
    const html = await response.text();
    const file = join(folder, 'block.json');
    writeFileSync(file, JSON.stringify({ definition, asked: [{ options: good, html }] }));
    const run = Bun.spawnSync(['bun', join(import.meta.dir, 'draw-direct.ts'), file], { stdout: 'pipe', stderr: 'pipe' });
    const [seen] = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) ?? '[]') as { direct: string; elements: number; kept: boolean; changed: number; scripts: number }[];
    expect(html === seen?.direct).toBe(true);
    expect(seen).toMatchObject({ kept: true, changed: 0, scripts: 0 });
    expect(html).toContain('data-ir-block="post-7-1"');
    await until(logs, 'draw: plan-card 200');
    expect(logs.join('\n')).not.toContain(SECRET);
    expect(logs.join('\n')).not.toContain('post-7-1');
  }, 60_000);

  test('what is not on the card, not a composition, or a page\'s own is refused, and nothing sent is said back', async () => {
    const said: string[] = [];
    for (const [status, body] of [
      [404, { ...good, block: 'account-page' }],
      [404, { ...good, block: 'heading' }],
      [404, { ...good, block: 'constructor' }],
      [404, { ...good, block: SECRET }],
      [400, { ...good, block: 1 }],
      [400, { ...good, id: undefined }],
      [400, { ...good, id: `"${SECRET}` }],
      [400, { ...good, id: 'a_b' }],
      [400, { ...good, language: SECRET }],
      // A page's own fields, which could hold a visitor's data, are not a block's.
      [400, { ...good, page: 'account-page' }],
      [400, { ...good, data: { me: SECRET } }],
      [400, { ...good, state: { [SECRET]: 1 } }],
      [400, { ...good, content: SECRET }],
      [400, { ...good, address: `?q=${SECRET}` }],
      [400, { ...good, definition: {} }],
      [400, { ...good, at: 'b' }],
      [400, { ...good, props: { plan, [SECRET]: 1 } }],
      [400, { ...good, props: { plan: { $bind: SECRET } } }],
      [400, { ...good, text: { chooseLabel: { $word: SECRET } } }],
      [400, { ...good, slots: { items: [{ html: SECRET }] } }],
      [400, { page: 'account-page', id: 'a' }],
      [400, { page: 'account-page', props: {} }],
    ] as const) {
      const response = await ask(body);
      expect([body, response.status]).toEqual([body, status]);
      said.push(await response.text());
    }
    expect(said.join('\n')).not.toContain(SECRET);
    expect((await (await ask({ ...good, props: {} })).json()) as unknown).toEqual({ error: 'The block does not fit its card: props.plan is missing.' });
  });

  test('a site whose pages are its own has none in its definition: a new one is taken when a composition draws from it, and not when none does', async () => {
    const noPages = Object.fromEntries(Object.entries(definition.entries).filter(([, card]) => (card as { level: string }).level !== 'page'));
    const one = await registry();
    const lines: string[] = [];
    const followed = await start({ definition: { ...definition, entries: noPages }, follow: one.url, log: line => lines.push(line) });
    const labelled = (words: unknown): string => JSON.stringify({ ...definition, entries: { ...noPages, 'plan-card': { ...(noPages['plan-card'] as object), composition: [{ use: 'heading', props: { rank: 2 }, text: { text: words } }] } } });
    one.say(labelled('From the registry'));
    await until(lines, 'following the registry, definition 1');
    expect(await (await ask(good, {}, followed)).text()).toContain('From the registry');
    one.say(JSON.stringify({ ...definition, entries: Object.fromEntries(Object.entries(noPages).filter(([, card]) => (card as { level: string }).level === 'atom')) }));
    await until(lines, 'definition 2 cannot be drawn');
    expect(await (await ask(good, {}, followed)).text()).toContain('From the registry');
    one.stop();
  }, 60_000);
});

/** A registry's /live, which says whatever it is told to, and keeps what it was sent. */
const registry = async (): Promise<{ url: string; heard: string[]; say: (value: string) => void; stop: () => void }> => {
  const heard: string[] = [];
  let version = 0;
  let value: string | undefined;
  const sockets = new Set<WebSocket>();
  const server = createServer();
  const live = new WebSocketServer({ server, path: '/live' });
  const send = (socket: WebSocket): void => void (value !== undefined && socket.send(JSON.stringify({ v: 1, type: 'state', key: 'definition', version, value })));
  live.on('connection', (socket, request) => {
    sockets.add(socket);
    heard.push(JSON.stringify(request.headers));
    socket.on('message', message => {
      heard.push(String(message));
      send(socket);
    });
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    heard,
    say: next => {
      value = next;
      version += 1;
      for (const socket of sockets) send(socket);
    },
    stop: () => {
      server.close();
      for (const socket of sockets) socket.terminate();
      live.close();
    },
  };
};
const until = async (lines: string[], text: string): Promise<void> => {
  for (let tries = 0; tries < 200 && !lines.some(line => line.includes(text)); tries += 1) await Bun.sleep(25);
  expect(lines.join('\n')).toContain(text);
};

describe('following the one service (0004)', () => {
  const retitled = (words: string): string => JSON.stringify({ ...definition, entries: { ...definition.entries, [account.name]: { ...account, composition: [{ use: 'heading', props: { rank: 2 }, text: { text: words } }] } } });

  test('an accepted change is in the next page, with no restart; a bad definition and a lost registry leave the last good one; no visitor data is sent to it', async () => {
    const one = await registry();
    const lines: string[] = [];
    const followed = await start({ follow: one.url, log: line => lines.push(line) });
    const draw = async (): Promise<string> => (await ask({ page: 'account-page', data: { me: { name: SECRET } }, content: { note: SECRET } }, {}, followed)).text();
    // Before the registry says anything, a page is drawn from what the site was built with (0006).
    expect(await draw()).toContain(SECRET);
    one.say(retitled('First change'));
    await until(lines, 'definition 1');
    expect(await draw()).toContain('First change');
    one.say(retitled('Second change'));
    await until(lines, 'definition 2');
    expect(await draw()).toContain('Second change');
    one.say(JSON.stringify({ ...definition, entries: { broken: { name: 'broken', level: 'page', composition: [{ use: 'gone' }] } } }));
    await until(lines, 'definition 3 cannot be drawn');
    one.say('{');
    await until(lines, 'definition 4 cannot be drawn');
    expect(await draw()).toContain('Second change');
    // Each of these is JSON with every part there. One ends a walk, the rest fail in the drawing.
    const deep = `${'{"use":"stack","otherwise":['.repeat(20_000)}${']}'.repeat(20_000)}`;
    const whole = JSON.stringify(definition);
    const wrong = [
      whole.replace('"entries":{', `"entries":{"deep":{"name":"deep","level":"page","composition":[${deep}]},`),
      JSON.stringify({ ...definition, manifest: {} }),
      JSON.stringify({ ...definition, contract: {} }),
      JSON.stringify({ ...definition, entries: { ...definition.entries, none: null } }),
    ];
    for (const [index, value] of wrong.entries()) {
      one.say(value);
      await until(lines, `definition ${5 + index} cannot be drawn`);
      expect(await draw()).toContain('Second change');
    }
    one.stop();
    await until(lines, 'is not answering');
    expect(await draw()).toContain('Second change');
    expect(one.heard.filter(text => text.includes('subscribe'))).toEqual([JSON.stringify({ v: 1, type: 'subscribe', keys: ['definition'] })]);
    for (const secret of [SECRET, KEY]) expect([...one.heard, ...lines].join('\n')).not.toContain(secret);
  }, 30_000);
});

describe('a definition that only drawing shows to be wrong', () => {
  test('is tried in a process of its own first, with nothing of a visitor, so the last good one stays; what it says makes one log line', async () => {
    const one = await registry();
    const lines: string[] = [];
    const said = join(folder, 'tried.txt');
    const followed = await start({ ...stand('tried', `if (options.definition.wrong) { require('node:fs').appendFileSync(${JSON.stringify(said)}, JSON.stringify({ ...options, definition: 0 })); throw new Error('wrong'); } return 'drawn ' + (options.definition.mark ?? 'first');`), follow: one.url, log: line => lines.push(line) });
    const draw = async (): Promise<string> => (await ask({ page: 'account-page', data: { me: { name: SECRET } } }, {}, followed)).text();
    expect(await draw()).toBe('drawn first');
    one.say(JSON.stringify({ ...definition, wrong: true }));
    await until(lines, 'definition 1 cannot be drawn');
    expect(await draw()).toBe('drawn first');
    expect(readFileSync(said, 'utf8')).toBe('{"page":"account-page","definition":0}');
    one.say(JSON.stringify({ ...definition, mark: 'second' }));
    await until(lines, 'following the registry, definition 2');
    expect(await draw()).toBe('drawn second');
    one.say(JSON.stringify({ ...definition, entries: { ...definition.entries, 'x\ndraw: forged\u001b[2K': null } }));
    await until(lines, 'definition 3 cannot be drawn');
    one.stop();
    // eslint-disable-next-line no-control-regex
    expect(lines.filter(line => /[\u0000-\u001f]/.test(line))).toEqual([]);
  }, 30_000);
});

describe('a trial that ends by chance', () => {
  test('is made once more, and a definition is remembered only once it was judged, so the same one sent again is taken', async () => {
    const one = await registry();
    const lines: string[] = [];
    const [died, tried, ready] = ['died.txt', 'judged.txt', 'ready.txt'].map(name => JSON.stringify(join(folder, name)));
    const body = `const fs = require('node:fs'); const { mark } = options.definition;
      if (mark === 'once' && !fs.existsSync(${died})) { fs.writeFileSync(${died}, ''); process.exit(1); }
      if (mark === 'later' && !fs.existsSync(${ready})) process.exit(1);
      if (mark === 'wrong') { fs.appendFileSync(${tried}, 'x'); throw new Error('wrong'); }
      return 'drawn ' + (mark ?? 'first');`;
    const followed = await start({ ...stand('chance', body), follow: one.url, log: line => lines.push(line) });
    const draw = async (): Promise<string> => (await ask({ page: 'account-page' }, {}, followed)).text();
    const marked = (mark: string): string => JSON.stringify({ ...definition, mark });
    expect(await draw()).toBe('drawn first');
    one.say(marked('once'));
    await until(lines, 'following the registry, definition 1');
    expect(await draw()).toBe('drawn once');
    // It dies both times, so it was never judged. The good one stays, and the same definition sent again is tried again.
    one.say(marked('later'));
    await until(lines, 'definition 2 could not be tried');
    expect(await draw()).toBe('drawn once');
    writeFileSync(join(folder, 'ready.txt'), '');
    one.say(marked('later'));
    await until(lines, 'following the registry, definition 3');
    expect(await draw()).toBe('drawn later');
    // One that was judged is not judged twice, nor is one already taken.
    one.say(marked('wrong'));
    await until(lines, 'definition 4 cannot be drawn');
    one.say(marked('wrong'));
    await Bun.sleep(400);
    expect(readFileSync(join(folder, 'judged.txt'), 'utf8')).toBe('x');
    one.stop();
  }, 30_000);
});

describe('what someone could try', () => {
  test('to send data that nests without end: it is refused, and no page after it is ended by what it left behind', async () => {
    const deep = `${'['.repeat(20_000)}${']'.repeat(20_000)}`;
    const one = await start({ ...stand('after', "const end = Date.now() + (options.content === 'slow' ? 700 : 0); while (Date.now() < end) {} return 'drawn';"), limits: { wait: 1000 } });
    expect((await ask({ page: 'account-page' }, {}, one)).status).toBe(200);
    expect((await ask(`{"page":"account-page","data":{"me":${deep}}}`, {}, one)).status).toBe(400);
    await Bun.sleep(600);
    expect((await ask({ page: 'account-page', content: 'slow' }, {}, one)).status).toBe(200);
  }, 20_000);

  test('the drawer every service uses leaves nothing behind when a page cannot be sent', async () => {
    const given = stand('unsent', "return 'drawn';");
    const drawer = new PageDrawer(given.drawerFile ?? '', [], { timeout: 300 });
    // Under Node, data that nests too deep makes the sending throw. This throws under Bun too.
    const unsendable = Object.defineProperty({}, 'data', { enumerable: true, get: () => { throw new RangeError('too deep'); } });
    try {
      expect(await drawer.draw({})).toBe('drawn');
      const child = drawer.pid;
      await expect(drawer.draw({ data: unsendable })).rejects.toThrow();
      await Bun.sleep(500);
      expect([await drawer.draw({}), drawer.pid]).toEqual(['drawn', child]);
    } finally {
      drawer.close();
    }
  }, 20_000);

  test('to end the service in the middle of a page: its drawing process sees it and stops', async () => {
    const pidFile = join(folder, 'pid.txt');
    const given = stand('orphan', `require('node:fs').writeFileSync(${JSON.stringify(pidFile)}, String(process.pid)); for (;;) {}`);
    const file = join(folder, 'service.ts');
    writeFileSync(file, `import { PageDrawer } from ${JSON.stringify(join(ROOT, 'packages', 'service', 'src', 'drawer.ts'))};\nawait new PageDrawer(${JSON.stringify(given.drawerFile)}, [], { timeout: 60_000 }).draw({});\n`);
    const parent = Bun.spawn(['bun', file], { stdout: 'ignore', stderr: 'ignore' });
    for (let tries = 0; tries < 200 && !existsSync(pidFile); tries += 1) await Bun.sleep(25);
    const pid = Number(readFileSync(pidFile, 'utf8'));
    const lives = (): boolean => {
      try {
        return process.kill(pid, 0);
      } catch {
        return false;
      }
    };
    expect(lives()).toBe(true);
    // Long enough for its watch to have started before the service goes.
    await Bun.sleep(300);
    parent.kill('SIGKILL');
    await parent.exited;
    for (let tries = 0; tries < 60 && lives(); tries += 1) await Bun.sleep(50);
    const still = lives();
    if (still) process.kill(pid, 'SIGKILL');
    expect(still).toBe(false);
  }, 20_000);

  test('to reach it from another machine: it listens on the loopback address only', async () => {
    const others = Object.values(networkInterfaces()).flat().filter(one => one !== undefined && one.family === 'IPv4' && !one.internal).map(one => one?.address ?? '');
    for (const host of others) {
      const reached = await new Promise<boolean>(resolve => {
        const socket = connect({ host, port: service.port, timeout: 1000 }, () => resolve(true));
        socket.on('error', () => resolve(false));
        socket.on('timeout', () => resolve(false));
        socket.on('close', () => resolve(false));
      });
      expect(reached).toBe(false);
    }
    expect(service.url).toStartWith('http://127.0.0.1:');
  });

  test('to start it with no key or a short one, or with something that is not a definition', async () => {
    await expect(start({ key: '' })).rejects.toThrow('at least 32 characters');
    await expect(start({ key: 'short' })).rejects.toThrow('at least 32 characters');
    await expect(start({ definition: {} })).rejects.toThrow('cannot be drawn: the definition has no "manifest"');
    for (const follow of ['http://registry.example', 'ftp://127.0.0.1', 'registry.example', 'http://localhost.evil.example']) await expect(start({ follow })).rejects.toThrow('https://');
    // A site fixed at build time follows no registry, so the page it is drawn from must be the one the browser has (0089).
    await expect(start({ definition: { ...definition, fixed: true }, follow: 'https://registry.example' })).rejects.toThrow('"fixedAtBuild"');
    expect((await ask({ page: 'account-page' }, {}, await start({ definition: { ...definition, fixed: true } }))).status).toBe(200);
    await expect(runDraw(['definition.json', '--port', '0'], { drawerFile: '' })).rejects.toThrow('INREGISTER_DRAW_KEY');
    await expect(runDraw(['definition.json', '--port', '0', '--host', '0.0.0.0'], { drawerFile: '' })).rejects.toThrow('Use:');
  });

  test('to ask with no key, a wrong one, or one in another place', async () => {
    const host = `127.0.0.1:${service.port}`;
    for (const authorization of [undefined, 'Bearer ', `Bearer ${KEY}x`, `Bearer ${KEY.slice(1)}`, `Basic ${KEY}`, KEY]) expect((await raw({ host, 'content-type': 'application/json', ...(authorization === undefined ? {} : { authorization }) })).status).toBe(401);
    expect((await raw({ host, 'content-type': 'application/json' }, 'POST', `/draw?key=${KEY}`)).status).toBe(401);
    // Without the key every address gives the same answer.
    expect((await raw({ host }, 'GET', '/anything')).status).toBe(401);
  });

  test("to ask from a page in the owner's browser, or through a name that points at this machine", async () => {
    const good = { authorization: `Bearer ${KEY}`, 'content-type': 'application/json' };
    const host = `127.0.0.1:${service.port}`;
    for (const extra of [{ origin: 'https://evil.example' }, { origin: 'null' }, { origin: `http://${host}` }, { 'sec-fetch-site': 'cross-site' }, { 'sec-fetch-site': 'none' }]) {
      const answer = await raw({ host, ...good, ...extra });
      expect(answer.status).toBe(403);
      expect(Object.keys(answer.headers).filter(name => name.startsWith('access-control'))).toEqual([]);
    }
    expect((await raw({ host, origin: 'https://evil.example', 'access-control-request-method': 'POST' }, 'OPTIONS')).status).toBe(403);
    for (const other of ['evil.example', `evil.example:${service.port}`, '127.0.0.1.evil.example', '']) expect((await raw({ ...good, host: other })).status).toBe(403);
    expect((await ask({ page: 'account-page' }, { 'content-type': 'text/plain' })).status).toBe(415);
  });

  test('to hand it a definition of their own, a page that is not there, or a value of the wrong kind', async () => {
    const said: string[] = [];
    for (const [status, body] of [
      [400, { page: 'account-page', definition: { entries: {} } }],
      [400, { page: 'account-page', [SECRET]: 1 }],
      [400, '{"page":"account-page","__proto__":{"definition":{}}}'],
      [404, { page: SECRET }],
      [404, { page: 'heading' }],
      [404, { page: 'constructor' }],
      [404, {}],
      [400, { page: ['account-page'] }],
      [400, { page: 'account-page', language: SECRET }],
      [400, { page: 'account-page', language: '__proto__' }],
      [400, { page: 'account-page', data: [SECRET] }],
      [400, { page: 'account-page', partStylesheets: [1] }],
      [400, [SECRET]],
      [400, `{"${SECRET}`],
    ] as const) {
      const response = await ask(body);
      expect([body, response.status]).toEqual([body, status]);
      said.push(await response.text());
    }
    expect(said.join('\n')).not.toContain(SECRET);
  });

  test('to send a body that is too large, or that never ends', async () => {
    const small = await start({ ...stand('small', "return 'x';"), limits: { body: 2000, bodyWait: 200 } });
    expect((await ask({ page: 'account-page', content: 'x'.repeat(3000) }, {}, small)).status).toBe(413);
    const slow = await new Promise<string>((resolve, reject) => {
      const socket = connect({ host: '127.0.0.1', port: small.port }, () => socket.write(`POST /draw HTTP/1.1\r\nHost: 127.0.0.1\r\nAuthorization: Bearer ${KEY}\r\nContent-Type: application/json\r\nContent-Length: 500\r\n\r\n{"page":`));
      socket.once('data', data => {
        resolve(String(data).split('\r\n')[0] ?? '');
        socket.destroy();
      });
      socket.on('error', reject);
    });
    expect(slow).toStartWith('HTTP/1.1 408');
    expect((await ask({ page: 'account-page' }, {}, small)).status).toBe(200);
  });

  test('to have a page drawn that never ends: it is stopped, and the pages behind it are still drawn', async () => {
    const stuck = await start({ ...stand('stuck', "if (options.content === 'loop') for (;;) {} return 'drawn';"), limits: { wait: 500 } });
    const [loop, behind] = await Promise.all([ask({ page: 'account-page', content: 'loop' }, {}, stuck), Bun.sleep(100).then(() => ask({ page: 'account-page' }, {}, stuck))]);
    expect([loop.status, behind.status, await behind.text()]).toEqual([504, 200, 'drawn']);
  }, 20_000);

  test('to end the drawing process, or to have it make too much', async () => {
    const weak = await start({ ...stand('weak', "if (options.content === 'die') process.exit(3); return options.content === 'big' ? 'x'.repeat(5000) : 'drawn';"), limits: { html: 1000 } });
    expect((await ask({ page: 'account-page', content: 'die' }, {}, weak)).status).toBe(500);
    expect((await ask({ page: 'account-page', content: 'big' }, {}, weak)).status).toBe(500);
    expect(await (await ask({ page: 'account-page' }, {}, weak)).text()).toBe('drawn');
  }, 20_000);

  test('to have it make too much: the drawing process measures the HTML itself and never sends it, so the service holds none of it', async () => {
    const sent = join(folder, 'sent.txt');
    const large = stand('large', `if (!globalThis.told) { globalThis.told = true; const send = process.send.bind(process); process.send = reply => (require('node:fs').appendFileSync(${JSON.stringify(sent)}, JSON.stringify(reply).length + ' '), send(reply)); } return '\u00e9'.repeat(options.count);`);
    const drawer = new PageDrawer(large.drawerFile as string, [], { most: 1000 });
    try {
      // It counts bytes, not letters.
      expect((await drawer.draw({ count: 500 })).length).toBe(500);
      await expect(drawer.draw({ count: 501 })).rejects.toBeInstanceOf(DrawTooLarge);
      await expect(drawer.draw({ count: 5_000_000 })).rejects.toBeInstanceOf(DrawTooLarge);
      expect((await drawer.draw({ count: 1 })).length).toBe(1);
      expect(Math.max(...readFileSync(sent, 'utf8').trim().split(' ').map(Number))).toBeLessThan(1000);
    } finally {
      drawer.close();
    }
  }, 20_000);

  test('to have it write out a page far past the limit: it stops before the HTML is made', async () => {
    const run = Bun.spawnSync(['bun', join(import.meta.dir, 'draw-most.ts')], { stdout: 'pipe', stderr: 'pipe' });
    expect(JSON.parse(run.stdout.toString().trim().split('\n').at(-1) ?? '{}')).toEqual({ whole: true, same: true, written: 2, refused: true });
  }, 60_000);

  test('to pile pages up: past its limit it says so at once, and it draws again after', async () => {
    const busy = await start({ ...stand('busy', "const end = Date.now() + 100; while (Date.now() < end) {} return 'drawn';"), limits: { waiting: 2 } });
    const statuses = (await Promise.all(Array.from({ length: 8 }, () => ask({ page: 'account-page' }, {}, busy)))).map(response => response.status);
    expect(statuses.filter(status => status === 200).length).toBe(3);
    expect(statuses.filter(status => status === 503).length).toBe(5);
    expect((await ask({ page: 'account-page' }, {}, busy)).status).toBe(200);
  }, 20_000);

  test('to read a visitor\'s data from a log: a drawing that prints and fails says neither what it printed nor why', async () => {
    const lines: string[] = [];
    const printed: string[] = [];
    const heard = spyOn(process.stderr, 'write').mockImplementation(chunk => (printed.push(String(chunk)), true));
    try {
      const loud = await start({ ...stand('loud', "console.error('printed', options.content); console.log(options.content); throw new Error('failed on ' + options.content);"), log: line => lines.push(line) });
      const response = await ask({ page: 'account-page', content: SECRET }, {}, loud);
      expect(response.status).toBe(500);
      expect(await response.text()).not.toContain(SECRET);
      // The real drawer says on its console when content does not fit its page. That is dropped too.
      expect((await ask({ page: 'account-page', content: { note: [SECRET] }, address: `?q=${SECRET}` })).status).toBe(200);
      await Bun.sleep(100);
    } finally {
      heard.mockRestore();
    }
    const all = [...lines, ...logs, ...printed].join('\n');
    expect(all).not.toContain(SECRET);
    expect(all).not.toContain(KEY);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^draw: account-page 500 \d+ms$/);
  }, 20_000);
});

describe('what the drawing process is given of the environment', () => {
  test('is a short list, so no key or address the service holds is there, whatever it is called', async () => {
    const file = join(folder, 'env.ts');
    writeFileSync(file, `import { serveDrawing } from ${JSON.stringify(join(ROOT, 'packages', 'service', 'src', 'draw-loop.ts'))};\nserveDrawing(() => JSON.stringify(process.env));\n`);
    const held = { DATABASE_URL: 'postgres://made-up', GITHUB_CLIENT_SECRET: 'made-up', INREGISTER_DRAW_KEY: 'made-up', HARMLESS_LOOKING: 'made-up', NODE_OPTIONS: '--no-warnings', TZ: 'Pacific/Auckland' };
    const before = Object.keys(held).map(name => [name, process.env[name]] as const);
    Object.assign(process.env, held);
    try {
      const drawer = new PageDrawer(file);
      const env = JSON.parse(await drawer.draw({}).finally(() => drawer.close())) as Record<string, string>;
      expect(Object.values(env).join('\n')).not.toContain('made-up');
      expect(env['NODE_OPTIONS']).toBeUndefined();
      // A date is still written in the zone the service was given.
      expect([env['TZ'], env['PATH']]).toEqual(['Pacific/Auckland', process.env['PATH'] as string]);
    } finally {
      for (const [name, value] of before) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    }
  });
});

describe('many blocks in one ask (0149)', () => {
  const card = (id: string, name = 'Solo'): Record<string, unknown> => ({ block: 'plan-card', id, props: { plan: { id: 'a', name, features: [] } }, text: { chooseLabel: 'Choose' } });
  const many = (body: unknown, at: DrawService = service): Promise<Response> =>
    fetch(`${at.url}/draw-blocks`, { method: 'POST', headers: { authorization: `Bearer ${KEY}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  type Answers = { release?: string; blocks: { id: string; html?: string; pieces?: Record<string, string>; status?: number; error?: string }[] };

  test('each is answered in its own place, the same as when it is asked for alone, and one that cannot be drawn takes no other with it', async () => {
    const response = await many({ language: 'fr', blocks: [card('post-1-1'), { ...card('post-1-2'), props: { plan: SECRET } }, { ...card('post-1-3'), block: 'account-page' }, card('post-2-1', 'Duo')] });
    expect([response.status, response.headers.get('content-type'), response.headers.get('cache-control')]).toEqual([200, 'application/json; charset=utf-8', 'no-store']);
    const { blocks } = (await response.json()) as Answers;
    const index = piecesOf(definition);
    const from = Object.fromEntries(['assets', 'atoms', 'block:plan-card', 'library', 'words:en', 'words:fr'].map(name => [name, index[name]?.hash]));
    const alone = async (one: object): Promise<string> => (await ask({ ...one, language: 'fr' })).text();
    expect(blocks as unknown[]).toEqual([
      { id: 'post-1-1', html: await alone(card('post-1-1')), pieces: from },
      { id: 'post-1-2', status: 400, error: 'The block does not fit its card: props.plan does not fit the shape on its card.' },
      { id: 'post-1-3', status: 404, error: 'The definition has no such composition.' },
      { id: 'post-2-1', html: await alone(card('post-2-1', 'Duo')), pieces: from },
    ]);
    await until(logs, 'draw: 4 blocks 200');
  });

  test("says the pieces by the hashes of the registry's index, and they change with what a block is drawn from and with nothing else", async () => {
    const one = await registry();
    const lines: string[] = [];
    const followed = await start({ follow: one.url, release: '9.9.9', log: line => lines.push(line) });
    const pieces = async (): Promise<Record<string, string>> => {
      const said = (await (await many({ blocks: [card('a')] }, followed)).json()) as Answers;
      expect(said.release).toBe('9.9.9');
      return said.blocks[0]?.pieces ?? {};
    };
    const first = await pieces();
    /** Every hash as it is now, which a site asks for on a schedule. */
    const all = async (): Promise<{ release: string; pieces: Record<string, string> }> => (await fetch(`${followed.url}/pieces`, { headers: { authorization: `Bearer ${KEY}` } })).json() as never;
    // Only what a block can be drawn from. The names of the site's pages and of its content are no business of a site that draws blocks.
    const every = Object.entries(piecesOf(definition)).map(([name, { hash }]) => [name, hash] as const);
    expect(every.some(([name]) => name.startsWith('page:')) && every.some(([name]) => name.startsWith('content:'))).toBe(true);
    expect(await all()).toEqual({ release: '9.9.9', pieces: Object.fromEntries(every.filter(([name]) => /^(?:atoms|library|assets|words:.+|block:.+)$/.test(name))) });
    expect((await fetch(`${followed.url}/pieces`)).status).toBe(401);
    expect((await fetch(`${followed.url}/pieces`, { method: 'POST', headers: { authorization: `Bearer ${KEY}` } })).status).toBe(405);
    let version = 0;
    /** Has the registry say a definition with one part changed, and gives the pieces whose hash is then another. */
    const after = async (change: object): Promise<string[]> => {
      one.say(JSON.stringify({ ...definition, ...change }));
      await until(lines, `following the registry, definition ${(version += 1)}`);
      const now = await pieces();
      expect((await all()).pieces).toMatchObject(now);
      return Object.keys(now).filter(name => now[name] !== first[name]);
    };
    const { entries, words } = definition as unknown as { entries: Record<string, object>; words: Record<string, object> };
    const card2 = (name: string): object => ({ entries: { ...entries, [name]: { ...entries[name], changed: true } } });
    expect(await after(card2('plan-card'))).toEqual(['block:plan-card']);
    expect(await after(card2('button'))).toEqual(['atoms']);
    expect(await after({ words: { ...words, en: { ...words['en'], changed: 'x' } } })).toEqual(['words:en']);
    expect(await after({ icons: { ...(definition as { icons?: object }).icons, changed: {} } })).toEqual(['assets']);
    expect(await after({ formatters: { changed: {} } })).toEqual(['library']);
    // Another composition, a page, another language and the contract are no part of it.
    expect(await after(card2('signup-form'))).toEqual([]);
    expect(await after(card2('account-page'))).toEqual([]);
    expect(await after({ words: { ...words, fr: { ...words['fr'], changed: 'x' } } })).toEqual([]);
    one.stop();
  }, 60_000);

  test('a list that is empty, too long or not a list, an id given twice, and a field a block does not take are refused, with nothing said back', async () => {
    const said: string[] = [];
    for (const body of [
      {},
      { blocks: [] },
      { blocks: {} },
      { blocks: [SECRET] },
      { blocks: Array.from({ length: 51 }, (_, index) => card(`a-${index}`)) },
      { blocks: [card('a'), card('a')] },
      { blocks: [{ ...card('a'), id: undefined }] },
      { blocks: [card(`"${SECRET}`)] },
      { blocks: [{ ...card('a'), data: { me: SECRET } }] },
      { blocks: [{ ...card('a'), language: 'fr' }] },
      { blocks: [card('a')], page: 'account-page' },
      { blocks: [card('a')], data: { me: SECRET } },
      { blocks: [card('a')], language: SECRET },
    ]) {
      const response = await many(body);
      expect([body, response.status]).toEqual([body, 400]);
      said.push(await response.text());
    }
    expect(said.join('\n')).not.toContain(SECRET);
  });

  test('one that never ends or ends the process, and an ask that runs out of time, leave the rest said and the service up', async () => {
    const body = "const name = options.props.plan.name; if (name === 'loop') for (;;) {} if (name === 'die') process.exit(3); const end = Date.now() + (name === 'slow' ? 150 : 0); while (Date.now() < end) {} return name;";
    const weak = await start({ ...stand('many', body), limits: { wait: 500 } });
    const { blocks } = (await (await many({ blocks: [card('a'), card('b', 'loop'), card('c', 'die'), card('d')] }, weak)).json()) as Answers;
    expect(blocks.map(({ id, html, status }) => [id, html ?? status])).toEqual([['a', 'Solo'], ['b', 504], ['c', 500], ['d', 'Solo']]);
    const short = await start({ ...stand('short', body), limits: { blocksWait: 200 } });
    const late = ((await (await many({ blocks: ['a', 'b', 'c', 'd', 'e'].map(id => card(id, 'slow')) }, short)).json()) as Answers).blocks;
    expect(late[0]?.html).toBe('slow');
    expect(late.at(-1)).toEqual({ id: 'e', status: 504, error: 'The ask ran out of time before this block. Ask for it again.' });
  }, 30_000);
});

/**
 * The service on another machine than the site (0149, proposed). It is given public content only, and anyone on the internet may
 * knock. Each test is something they could try.
 */
describe('hosted, for public blocks', () => {
  const HOST = 'draw.site.example';
  const lines: string[] = [];
  let hosted: DrawService;
  beforeAll(async () => {
    hosted = await start({ hosted: { host: HOST }, log: line => lines.push(line), limits: { wait: 30_000 } });
  });
  const good = { public: true, block: 'plan-card', id: 'post-7-1', props: { plan: { id: 'a', name: 'Solo', features: [] } }, text: { chooseLabel: 'Choose' } };
  const { public: _public, ...one } = good;
  const headers = { host: HOST, 'x-forwarded-proto': 'https', authorization: `Bearer ${KEY}`, 'content-type': 'application/json' };
  /** As the host's proxy sends it on, with any header left out by giving it as undefined. */
  const send = (body: unknown, extra: Record<string, string | undefined> = {}, { at = hosted, path = '/draw', method = 'POST' }: { at?: DrawService; path?: string; method?: string } = {}): Promise<{ status: number; headers: Record<string, unknown>; text: string }> =>
    new Promise((resolve, reject) => {
      const all = Object.fromEntries(Object.entries({ ...headers, ...extra }).filter(([, value]) => value !== undefined)) as Record<string, string>;
      const sent = httpRequest({ host: '127.0.0.1', port: at.port, method, path, headers: all }, response => {
        let text = '';
        response.setEncoding('utf8').on('data', chunk => (text += chunk));
        response.on('end', () => resolve({ status: response.statusCode ?? 0, headers: response.headers, text }));
      });
      sent.on('error', reject);
      sent.end(method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined);
    });

  test('draws one public block and many, the same HTML as beside the site, and keeps none of it', async () => {
    const drawn = await send(good);
    expect([drawn.status, drawn.headers['cache-control']]).toEqual([200, 'no-store']);
    expect(drawn.text).toBe(await (await ask(one)).text());
    const many = await send({ public: true, blocks: [one, { ...one, id: 'post-7-2' }] }, {}, { path: '/draw-blocks' });
    expect((JSON.parse(many.text) as { blocks: { id: string; html: string }[] }).blocks.map(({ id, html }) => [id, html.includes(`data-ir-block="${id}"`)])).toEqual([['post-7-1', true], ['post-7-2', true]]);
    // Its name may have the port in it, and any case.
    expect((await send(good, { host: `${HOST.toUpperCase()}:443` })).status).toBe(200);
  });

  test('to ask with no key, a wrong one, or by a way that shows a visitor or a browser: refused, and the key is asked for before anything else is told', async () => {
    for (const [status, extra] of [
      [401, { authorization: undefined }],
      [401, { authorization: `Bearer ${KEY}x` }],
      [401, { authorization: undefined, cookie: 'session=1' }],
      [403, { host: 'evil.example' }],
      [403, { host: '127.0.0.1' }],
      [403, { host: `${HOST}.evil.example` }],
      [403, { host: `${HOST}:8080` }],
      [403, { 'x-forwarded-proto': undefined }],
      [403, { 'x-forwarded-proto': 'http' }],
      // The caller wrote the first, the proxy the last.
      [403, { 'x-forwarded-proto': 'https, http' }],
      [403, { origin: 'https://site.example' }],
      [403, { 'sec-fetch-site': 'same-origin' }],
      [400, { cookie: 'session=1' }],
      [415, { 'content-type': 'text/plain' }],
    ] as const) {
      const said = await send(good, extra);
      expect([extra, said.status]).toEqual([extra, status]);
      expect(Object.keys(said.headers).filter(name => name.startsWith('access-control'))).toEqual([]);
    }
    for (const path of ['/', '/draw', '/draw-blocks', '/anything', '/health?a', `/draw?key=${KEY}`]) expect((await send(undefined, { authorization: undefined }, { path, method: 'GET' })).status).toBe(401);
    expect((await send(good, { origin: 'https://evil.example' }, { method: 'OPTIONS' })).status).toBe(403);
  });

  test('to send what is not public: it takes no page, no data, no stylesheet, and nothing that does not say it is public', async () => {
    for (const [status, body] of [
      [400, one],
      [400, { ...good, public: false }],
      [400, { ...good, public: 'true' }],
      [400, { public: true, page: 'account-page' }],
      [400, { page: 'account-page', data: { me: { name: SECRET } } }],
      [400, { ...good, data: { me: SECRET } }],
      [400, { ...good, state: {} }],
      [400, { ...good, content: SECRET }],
      [400, { ...good, address: '?a' }],
      [400, { ...good, definition: {} }],
      [400, { ...good, partStylesheets: ['https://evil.example/a.css'] }],
      [404, { ...good, block: 'account-page' }],
      [404, { ...good, block: 'heading' }],
      [404, { ...good, block: 'no-such-block' }],
    ] as const) {
      const said = await send(body);
      expect([body, said.status]).toEqual([body, status]);
      expect(said.text).not.toContain(SECRET);
    }
    const [atom, page, none] = await Promise.all(['heading', 'account-page', SECRET].map(block => send({ ...good, block })));
    expect([atom?.text, page?.text]).toEqual([none?.text, none?.text]);
    for (const body of [{ blocks: [one] }, { public: true, blocks: [good] }, { public: true, blocks: [one], partStylesheets: ['/a.css'] }]) expect([body, (await send(body, {}, { path: '/draw-blocks' })).status]).toEqual([body, 400]);
  });

  test('to have an address drawn that runs something, or a script kept', async () => {
    const said = await send({ ...good, props: { plan: { id: 'a', name: '<script>alert(1)</script>', features: ['" onclick="alert(1)', 'javascript:alert(1)'] } } });
    expect(said.status).toBe(200);
    // Read as a browser reads it: what was sent is in the text and in quoted attributes, and made no element or attribute of its own.
    const found: string[] = [];
    await new HTMLRewriter()
      .on('*', {
        element: element => {
          if (element.tagName === 'script') found.push('script');
          for (const [name, value] of element.attributes) if (name.startsWith('on') || (['href', 'src'].includes(name) && /^\s*javascript:/i.test(value))) found.push(name);
        },
      })
      .transform(new Response(said.text))
      .text();
    expect(found).toEqual([]);
  });

  test('to wear it out: the blocks of a minute have a limit, all of an ask counts, and an ask that does not fit takes nothing', async () => {
    const small = await start({ ...stand('minute', "return 'x';"), hosted: { host: HOST }, limits: { perMinute: 3 } });
    const two = { public: true, blocks: [one, { ...one, id: 'b' }] };
    expect((await send(two, {}, { at: small, path: '/draw-blocks' })).status).toBe(200);
    const over = await send(two, {}, { at: small, path: '/draw-blocks' });
    expect([over.status, over.headers['retry-after']]).toEqual([429, '60']);
    expect((await send(good, {}, { at: small })).status).toBe(200);
    expect((await send(good, {}, { at: small })).status).toBe(429);
    // Someone with no key uses up nothing and learns nothing of it.
    expect((await send(good, { authorization: undefined }, { at: small })).status).toBe(401);
    // Beside the site there is no such limit.
    const local = await start({ ...stand('minute', "return 'x';"), limits: { perMinute: 1 } });
    for (let index = 0; index < 3; index += 1) expect((await ask(one, {}, local)).status).toBe(200);
  }, 20_000);

  test('to wear it out with a few slow blocks: the time spent drawing in a minute has a limit too', async () => {
    const slow = await start({ ...stand('slow', "const end = Date.now() + 120; while (Date.now() < end) {} return 'x';"), hosted: { host: HOST }, limits: { drawing: 200 } });
    const many = await send({ public: true, blocks: ['a', 'b', 'c', 'd', 'e'].map(id => ({ ...one, id })) }, {}, { at: slow, path: '/draw-blocks' });
    const statuses = (JSON.parse(many.text) as { blocks: { status?: number }[] }).blocks.map(({ status }) => status ?? 200);
    expect([statuses[0], statuses.at(-1)]).toEqual([200, 429]);
    const over = await send(good, {}, { at: slow });
    expect([over.status, over.headers['retry-after']]).toEqual([429, '60']);
    expect([HOSTED_LIMITS.drawing, HOSTED_LIMITS.wait]).toEqual([20_000, 2_000]);
    // Beside the site there is no such limit.
    const local = await start({ ...stand('slow', "const end = Date.now() + 120; while (Date.now() < end) {} return 'x';"), limits: { drawing: 1 } });
    for (let index = 0; index < 2; index += 1) expect((await ask(one, {}, local)).status).toBe(200);
  }, 20_000);

  test('to wear it out with one large block: a long text, a long list, many short lists and a large body are refused, and nothing is drawn', async () => {
    const drawn = join(folder, 'large-drawn.txt');
    const at = await start({ ...stand('count', `require('node:fs').appendFileSync(${JSON.stringify(drawn)}, 'x'); return 'x';`), hosted: { host: HOST } });
    const plan = (features: unknown[], name = 'Solo'): object => ({ ...good, props: { plan: { id: 'a', name, features } } });
    const plans = (count: number, features: number): object => ({ public: true, id: 'a', block: 'pricing-table', props: { plans: Array.from({ length: count }, (_, index) => ({ id: `p${index}`, name: 'Solo', features: Array.from({ length: features }, () => 'One') })) }, text: { title: 'Plans', intro: 'Pick one', chooseLabel: 'Choose' } });
    for (const [body, why] of [
      [plan([], 'x'.repeat(10_001)), 'A text may be at most 10000 characters.'],
      [{ ...good, text: { chooseLabel: 'x'.repeat(10_001) } }, 'A text may be at most 10000 characters.'],
      [plan(Array.from({ length: 201 }, () => 'One')), 'A list may be at most 200 long.'],
      [plans(200, 40), 'A block may hold at most 5000 values.'],
    ] as const) {
      const said = await send(body, {}, { at });
      expect([said.status, said.text]).toEqual([400, JSON.stringify({ error: why })]);
    }
    const { public: _said, ...big } = plan([], 'x'.repeat(10_001)) as { public: boolean };
    const many = await send({ public: true, blocks: [big, { ...one, id: 'b' }] }, {}, { at, path: '/draw-blocks' });
    expect((JSON.parse(many.text) as { blocks: { status?: number }[] }).blocks.map(({ status }) => status ?? 200)).toEqual([400, 200]);
    expect((await send('x'.repeat(256 * 1024 + 1), {}, { at })).status).toBe(413);
    expect(readFileSync(drawn, 'utf8')).toBe('x');
    // At the limit it is drawn.
    expect((await send(plan(Array.from({ length: 200 }, () => 'One'), 'x'.repeat(10_000)), {}, { at })).status).toBe(200);
  }, 20_000);

  test('to have a broken design take the place of a good one: each composition drawn lately must draw from the new one', async () => {
    const registryOf = await registry();
    const said: string[] = [];
    // One that never draws with no values says nothing of a new definition.
    const body = "const { broken } = options.definition; if (options.block === broken) throw new Error('broken'); if (options.block === 'signup-form' && options.id === 'trial') throw new Error('no values'); return 'drawn ' + (options.definition.mark ?? 'first');";
    const at = await start({ ...stand('broken', body), hosted: { host: HOST }, follow: registryOf.url, log: line => said.push(line) });
    const { props: _props, text: _text, ...bare } = one;
    expect((await send(good, {}, { at })).text).toBe('drawn first');
    expect((await send({ public: true, blocks: [{ ...bare, block: 'signup-form', id: 'b', text: Object.fromEntries(Object.keys((definition.entries['signup-form'] as { text?: object }).text ?? {}).map(name => [name, 'x'])) }] }, {}, { at, path: '/draw-blocks' })).text).toContain('drawn first');
    registryOf.say(JSON.stringify({ ...definition, broken: 'plan-card', mark: 'second' }));
    await until(said, 'definition 1 cannot be drawn');
    expect((await send(good, {}, { at })).text).toBe('drawn first');
    registryOf.say(JSON.stringify({ ...definition, broken: 'pricing-table', mark: 'third' }));
    await until(said, 'following the registry, definition 2');
    expect((await send(good, {}, { at })).text).toBe('drawn third');
    registryOf.stop();
  }, 30_000);

  test('to hold it with many connections: past its limit a new one is let go, and one that ends makes room', async () => {
    // Run by Node, as the service is. Bun's own server does not know this limit.
    const built = await Bun.build({ entrypoints: [join(import.meta.dir, '..', 'src', 'draw-service.ts')], outdir: join(folder, 'node'), naming: 'service.mjs', target: 'node' });
    expect(built.success).toBe(true);
    const file = join(folder, 'node', 'knock.mjs');
    writeFileSync(
      file,
      `import { connect } from 'node:net';
import { readFileSync } from 'node:fs';
import { startDrawService } from './service.mjs';
const wait = time => new Promise(done => setTimeout(done, time));
const service = await startDrawService({ definition: JSON.parse(readFileSync(${JSON.stringify(join(ROOT, 'generated', 'web', 'definition.json'))}, 'utf8')), key: ${JSON.stringify(KEY)}, drawerFile: '', hosted: { host: ${JSON.stringify(HOST)} }, limits: { connections: 2 } });
const closed = [];
const knock = name => new Promise(done => { const socket = connect(service.port, '127.0.0.1', () => done(socket)); socket.on('error', () => {}); socket.on('close', () => closed.push(name)); });
const [first] = [await knock('first'), await knock('second'), await knock('third')];
await wait(300);
const before = [...closed];
first.destroy();
await wait(100);
await knock('fourth');
await wait(300);
console.log(JSON.stringify([before, closed]));
process.exit(0);
`,
    );
    const run = Bun.spawnSync(['node', file], { stdout: 'pipe', stderr: 'pipe' });
    expect(JSON.parse(run.stdout.toString() || '[]')).toEqual([['third'], ['third', 'first']]);
    expect(HOSTED_LIMITS.connections).toBe(100);
  }, 20_000);

  test('to read from its log or its health what was sent', async () => {
    const before = lines.length;
    await send({ ...good, id: 'post-99', props: { plan: { id: SECRET, name: SECRET, features: [] } } });
    await send({ ...good, props: { plan: SECRET } });
    await send({ public: true, blocks: [one] }, {}, { path: '/draw-blocks' });
    for (let tries = 0; tries < 100 && lines.length < before + 3; tries += 1) await Bun.sleep(25);
    expect(lines.slice(before).map(line => line.replace(/\d+ms$/, 'ms'))).toEqual(['draw: 1 block 200 ms', 'draw: 1 block 400 ms', 'draw: 1 block 200 ms']);
    for (const secret of [SECRET, KEY, 'plan-card', 'post-']) expect(lines.join('\n')).not.toContain(secret);
    const health = await send(undefined, { host: '10.0.0.7:4180', 'x-forwarded-proto': undefined, authorization: undefined }, { path: '/health', method: 'GET' });
    expect([health.status, health.text]).toEqual([200, '{"ok":true}']);
  });

  test('to start it open by mistake: a name or an address that is not one, or the project\'s key as its own, and it does not start', async () => {
    for (const host of ['', 'https://draw.site.example', 'draw.site.example/', '*', '-a', 'a b']) await expect(start({ hosted: { host } })).rejects.toThrow('needs the host name');
    for (const listen of ['', 'draw.site.example', '*']) await expect(start({ hosted: { host: HOST, listen } })).rejects.toThrow('must be an IP address');
    await expect(start({ hosted: { host: HOST }, follow: 'http://127.0.0.1:9', followKey: KEY })).rejects.toThrow("must not be the project's key");
    await expect(start({ hosted: { host: HOST }, key: 'short' })).rejects.toThrow('at least 32 characters');
    // Without --listen it is on this machine alone, for the proxy beside it. And --listen alone opens nothing.
    expect(hosted.url).toStartWith('http://127.0.0.1:');
    expect((await start({ hosted: { host: HOST, listen: '0.0.0.0' } })).url).toStartWith('http://0.0.0.0:');
    await expect(runDraw(['definition.json', '--port', '0', '--listen', '0.0.0.0'], { drawerFile: '' })).rejects.toThrow('Use:');
    expect(DRAW_USAGE).toContain('--hosted');
  });

  test("to start it with the project's key as its own when it follows no registry: the two are still held against each other", async () => {
    const names = ['INREGISTER_DRAW_KEY', 'INREGISTER_PROJECT_KEY'] as const;
    const before = names.map(name => [name, process.env[name]] as const);
    const file = join(ROOT, 'generated', 'web', 'definition.json');
    try {
      for (const more of [[], ['--follow', 'http://127.0.0.1:9']]) {
        for (const name of names) process.env[name] = KEY;
        // It runs until it is told to stop, so one that does start is told to.
        const running = runDraw([file, '--port', '0', '--hosted', HOST, ...more], { drawerFile: '' }).then(() => 'ended', (problem: Error) => problem.message);
        const said = await Promise.race([running, Bun.sleep(1_500).then(() => 'started')]);
        if (said === 'started') process.emit('SIGTERM');
        expect(said).toContain("must not be the project's key");
        // Neither is left for anything started later.
        expect(names.map(name => process.env[name])).toEqual([undefined, undefined]);
      }
    } finally {
      for (const [name, value] of before) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    }
  }, 5_000);

  test('to knock without end: an address is told only that it asks too often, and is not logged, and the key still gets in', async () => {
    const said: string[] = [];
    const busy = await start({ ...stand('knock', "return 'x';"), hosted: { host: HOST }, log: line => said.push(line), limits: { strangers: 3 } });
    const from = (address: string, extra: Record<string, string | undefined> = {}): ReturnType<typeof send> => send(good, { authorization: undefined, 'x-forwarded-for': address, ...extra }, { at: busy });
    const statuses: number[] = [];
    for (let index = 0; index < 5; index += 1) statuses.push((await from('203.0.113.7')).status);
    // The first entry is the caller's own. The proxy wrote the last.
    statuses.push((await from('198.51.100.1, 203.0.113.7', { host: 'evil.example' })).status);
    expect(statuses).toEqual([401, 401, 401, 429, 429, 429]);
    expect((await from('203.0.113.8')).status).toBe(401);
    expect((await from('203.0.113.7', { authorization: `Bearer ${KEY}` })).status).toBe(200);
    await until(said, '1 block 200');
    expect(said).toHaveLength(5);
  }, 20_000);

  test('beside the site nothing has changed: it has no health, and answers no other name', async () => {
    expect((await raw({ host: `127.0.0.1:${service.port}` }, 'GET', '/health')).status).toBe(401);
    expect((await send(good, {}, { at: service })).status).toBe(403);
  });
});

describe('is it safe to go live: inregister draw --hosted --check', () => {
  const STRONG = '0123456789abcdef'.repeat(4);
  const file = join(ROOT, 'generated', 'web', 'definition.json');
  /** Runs the command with these keys in the environment. Gives how it ended and what it printed. */
  const check = async (args: string[], keys: { INREGISTER_DRAW_KEY?: string; INREGISTER_PROJECT_KEY?: string } = { INREGISTER_DRAW_KEY: STRONG }): Promise<{ code: number; said: string }> => {
    const names = ['INREGISTER_DRAW_KEY', 'INREGISTER_PROJECT_KEY'] as const;
    const before = names.map(name => [name, process.env[name]] as const);
    const printed: string[] = [];
    const heard = spyOn(console, 'log').mockImplementation((...words: unknown[]) => void printed.push(words.join(' ')));
    try {
      for (const name of names) {
        if (keys[name] === undefined) delete process.env[name];
        else process.env[name] = keys[name];
      }
      const code = await runDraw([...args, '--check'], { drawerFile: '' });
      return { code, said: printed.join('\n') };
    } finally {
      heard.mockRestore();
      for (const [name, value] of before) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    }
  };
  /** A registry's answer for the definition, for whoever shows this key. */
  const answering = async (key?: string, value: unknown = JSON.stringify(definition)): Promise<{ url: string; close: () => void }> => {
    const server = createServer((request, response) => {
      if (request.url === '/moved/state/definition') return void response.writeHead(302, { location: '/state/definition' }).end();
      const may = key === undefined || request.headers.authorization === `Bearer ${key}`;
      response.writeHead(may ? 200 : 401, { 'content-type': 'application/json' }).end(may ? JSON.stringify({ key: 'definition', version: 1, value }) : '{}');
    });
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close: () => void server.close() };
  };

  test('yes, with a name, a key made at random and a definition, from a file or from the registry alone', async () => {
    const fromFile = await check([file, '--hosted', 'draw.example.com']);
    expect([fromFile.code, fromFile.said.split('\n').at(-1)]).toEqual([0, 'Safe to go live.']);
    expect(fromFile.said).not.toContain('wrong');
    const one = await answering('p'.repeat(40));
    const project = { INREGISTER_DRAW_KEY: STRONG, INREGISTER_PROJECT_KEY: 'p'.repeat(40) };
    const followed = await check(['--follow', one.url, '--hosted', 'draw.example.com', '--listen', '0.0.0.0'], project);
    expect(followed.code).toBe(0);
    // It can be read, and what to know is said: the key that can change the design, and the open port.
    expect(followed.said).toMatch(/note {3}INREGISTER_PROJECT_KEY is on this machine, and it can change the design/);
    expect(followed.said).toMatch(/note {3}It listens on 0\.0\.0\.0/);
    for (const key of Object.values(project)) expect(followed.said).not.toContain(key);
    one.close();
  });

  test('no, and it says which, for each thing that is not', async () => {
    const one = await answering('p'.repeat(40));
    const none = await answering(undefined, JSON.stringify({ ...definition, entries: Object.fromEntries(Object.entries(definition.entries).filter(([, card]) => (card as { level: string }).level === 'atom')) }));
    const host = ['--hosted', 'draw.example.com'];
    for (const [args, keys, says] of [
      [[file, '--hosted', ''], undefined, 'needs the host name'],
      [[file, '--hosted', 'https://draw.example.com'], undefined, 'needs the host name'],
      [[file, ...host, '--listen', 'here'], undefined, 'must be an IP address'],
      [[file, ...host], {}, 'INREGISTER_DRAW_KEY is not set'],
      [[file, ...host], { INREGISTER_DRAW_KEY: 'Short-1' }, 'at least 32 characters'],
      [[file, ...host], { INREGISTER_DRAW_KEY: KEY }, 'can be guessed'],
      [[file, ...host], { INREGISTER_DRAW_KEY: STRONG, INREGISTER_PROJECT_KEY: STRONG }, "is the project's key"],
      [[file, ...host, '--follow', 'http://registry.example.com'], undefined, 'needs an https:// address'],
      [['no-such-file.json', ...host], undefined, 'There is no file'],
      [['--follow', one.url, ...host], undefined, 'answered 401'],
      [['--follow', `${one.url}/moved`, ...host], { INREGISTER_DRAW_KEY: STRONG, INREGISTER_PROJECT_KEY: 'p'.repeat(40) }, 'answered 302'],
      [['--follow', none.url, ...host], undefined, 'no composition'],
      [['--follow', 'http://127.0.0.1:9', ...host], undefined, 'could not be asked'],
    ] as const) {
      const { code, said } = await check([...args], keys);
      const wrong = said.split('\n').filter(line => line.startsWith('wrong'));
      expect([args, code, wrong.length, wrong[0]?.includes(says)]).toEqual([args, 1, 1, true]);
      expect(said.split('\n').at(-1)).toBe('Not safe to go live: 1 to put right.');
      for (const key of Object.values(keys ?? {})) expect(said).not.toContain(key);
    }
    one.close();
    none.close();
    // It is only for a hosted service, and it is never a way to start one with no definition.
    await expect(check([file])).rejects.toThrow('Use:');
    await expect(check(host)).rejects.toThrow('Use:');
  });

  test('the service starts from the registry alone, with no file', async () => {
    const one = await answering();
    process.env['INREGISTER_DRAW_KEY'] = STRONG;
    const lines: string[] = [];
    const heard = spyOn(console, 'error').mockImplementation((...words: unknown[]) => void lines.push(words.join(' ')));
    try {
      const running = runDraw(['--follow', one.url, '--port', '0', '--hosted', 'draw.example.com'], { drawerFile: join(ROOT, 'packages', 'service', 'src', 'draw-worker.ts'), drawerArgs: [join(ROOT, 'generated', 'web', 'registered.ts')] });
      await until(lines, 'It listens at');
      const port = Number(/listens at http:\/\/127\.0\.0\.1:(\d+)/.exec(lines.join('\n'))?.[1]);
      const status = await new Promise(resolve => {
        const sent = httpRequest({ host: '127.0.0.1', port, method: 'GET', path: '/pieces', headers: { host: 'draw.example.com', 'x-forwarded-proto': 'https', authorization: `Bearer ${STRONG}` } }, response => (response.resume(), resolve(response.statusCode)));
        sent.end();
      });
      expect(status).toBe(200);
      process.emit('SIGTERM');
      expect(await running).toBe(0);
    } finally {
      heard.mockRestore();
      delete process.env['INREGISTER_DRAW_KEY'];
      one.close();
    }
  }, 20_000);
});

describe('the client in docs/server-rendering.md', () => {
  const doc = readFileSync(join(ROOT, 'docs', 'server-rendering.md'), 'utf8');
  const site = join(folder, 'php-site');
  const php = Bun.which('php');

  test.skipIf(php === null)('in PHP: sends the drawn page with its data safe in the page, keeps it private, and still answers when the service is down', async () => {
    mkdirSync(site, { recursive: true });
    const blocks = [...doc.matchAll(/```php\n(<\?php \/\/ (\S+)\n[^]*?)```/g)];
    expect(blocks.map(block => block[2])).toEqual(['draw.php', 'account.php']);
    for (const [, code, name] of blocks) writeFileSync(join(site, name ?? ''), code ?? '');
    const name = '</script><script>alert("1")</script> été';
    // The name as an old database may hold it: its last byte is no letter in UTF-8, and is sent as the mark for one.
    writeFileSync(join(site, 'before.php'), `<?php function current_user() { return (object) ['name' => ${JSON.stringify(name)} . "\\xE9"]; }`);
    /** The page as PHP prints it. The proxy in the environment is a dead end, so a client that used one would get nothing. */
    const page = (url: string): Promise<string> =>
      new Response(
        Bun.spawn([php ?? 'php', '-d', `auto_prepend_file=${join(site, 'before.php')}`, join(site, 'account.php')], {
          env: { ...process.env, INREGISTER_DRAW_KEY: KEY, INREGISTER_DRAW_URL: url, http_proxy: 'http://127.0.0.1:9', all_proxy: 'http://127.0.0.1:9' },
          stdout: 'pipe',
          stderr: 'inherit',
        }).stdout,
      ).text();
    const drawn = await page(`${service.url}/draw`);
    const own = await (await ask({ page: 'account-page', language: 'en', data: { me: { name: `${name}\ufffd` } } })).text();
    expect(drawn).toContain(`<div id="page">${own}</div>`);
    const json = /<script type="application\/json" id="options">([^]*?)<\/script>/.exec(drawn)?.[1] ?? '';
    expect(JSON.parse(json)).toEqual({ page: 'account-page', language: 'en', data: { me: { name: `${name}\ufffd` } } });
    const down = await page('http://127.0.0.1:9/draw');
    expect(down).toContain('<div id="page"><div></div></div>');
    expect(down).toContain('id="options"');
    expect(doc).toContain("header('Cache-Control: private, no-store')");
  }, 30_000);

  const ruby = Bun.which('ruby');
  test.skipIf(ruby === null)('in Ruby: the same page, a name that is not UTF-8, and nothing when the service is down', async () => {
    const code = /```ruby\n(# draw\.rb\n[^]*?)```/.exec(doc)?.[1] ?? '';
    writeFileSync(join(folder, 'draw.rb'), code);
    writeFileSync(join(folder, 'try.rb'), `require_relative 'draw'\noptions = { page: 'account-page', language: 'en', data: { me: { name: "</script>&\\u00e9\\xE9", old: "Bob \\xE9".b, older: "\\xE9".dup.force_encoding('ISO-8859-1') } } }\nputs JSON.generate([draw_page(options), page_json(options)])\n`);
    const run = async (url: string): Promise<[string | null, string]> =>
      JSON.parse(await new Response(Bun.spawn([ruby ?? 'ruby', join(folder, 'try.rb')], { env: { ...process.env, INREGISTER_DRAW_KEY: KEY, INREGISTER_DRAW_URL: url, http_proxy: 'http://127.0.0.1:9' }, stdout: 'pipe', stderr: 'inherit' }).stdout).text()) as [string | null, string];
    const options = { page: 'account-page', language: 'en', data: { me: { name: '</script>&\u00e9\ufffd', old: 'Bob \ufffd', older: '\u00e9' } } };
    const [html, json] = await run(`${service.url}/draw`);
    expect(html).toBe(await (await ask(options)).text());
    expect(json).not.toMatch(/[<>&]/);
    expect(JSON.parse(json)).toEqual(options);
    expect((await run('http://127.0.0.1:9/draw'))[0]).toBeNull();
    const garbage = createTcpServer(socket => {
      socket.on('error', () => undefined);
      socket.once('data', () => socket.end('not an answer\r\n\r\n'));
    });
    await new Promise<void>(resolve => garbage.listen(0, '127.0.0.1', resolve));
    expect((await run(`http://127.0.0.1:${(garbage.address() as AddressInfo).port}/draw`))[0]).toBeNull();
    garbage.close();
  }, 30_000);
});
