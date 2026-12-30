import { afterAll, describe, expect, setDefaultTimeout, spyOn, test } from 'bun:test';
import { cpSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { changedKey, entryHash } from '@inregister/definition';
import { tagOf, versionTag } from '@inregister/definition/plan';
import { SOURCE_LIVE } from '../src/cli.ts';
import type { Live } from '../src/live.ts';
import { Registry } from '../src/registry.ts';
import { startLiveFor } from '../src/serve.ts';

setDefaultTimeout(60_000);

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const made: string[] = [];
const lives: Live[] = [];
const BACKEND = 'backend-key-for-tests';
const WRITE = 'write-key-for-tests';

/** A copy of the sample inside the repository, with the code paths of its cards rewritten to still reach the product. */
function copySample(): string {
  mkdirSync(join(ROOT, 'generated'), { recursive: true });
  const tmp = join(ROOT, 'generated', `test-changed-${crypto.randomUUID().slice(0, 8)}`);
  made.push(tmp);
  cpSync(join(ROOT, 'definition'), join(tmp, 'definition'), { recursive: true });
  cpSync(join(ROOT, 'registered'), join(tmp, 'registered'), { recursive: true });
  cpSync(join(ROOT, 'recipes'), join(tmp, 'recipes'), { recursive: true });
  for (const [folder, from, to] of [
    [join(tmp, 'definition', 'atoms'), '"../../packages/', '"../../../../packages/'],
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

/** The sample's `team.list`, made to take a team and to say its entries are picked out by it. The sample itself has no call that takes fields and can be told it changed. */
function withTeamFields(root: string): void {
  const file = join(root, 'contract', 'calls.json');
  const calls = JSON.parse(readFileSync(file, 'utf8')) as Record<string, Record<string, unknown>>;
  calls['team.list'] = { ...calls['team.list'], takes: { teamId: 'string' }, changes: { by: ['teamId'], version: 'version' } };
  writeFileSync(file, `${JSON.stringify(calls, null, 2)}\n`);
}

async function start(backendKey: string | undefined, withFields = false, maxSignalCounts?: number, log?: (line: string) => void): Promise<Live> {
  const root = copySample();
  if (withFields) withTeamFields(root);
  const registry = new Registry(root);
  const live = await startLiveFor(registry, SOURCE_LIVE, { public: { hosts: ['demo.example'], writeKey: WRITE, ...(backendKey === undefined ? {} : { backendKey }) }, ...(maxSignalCounts === undefined ? {} : { maxSignalCounts }), ...(log === undefined ? {} : { log }) });
  lives.push(live);
  return live;
}

afterAll(async () => {
  for (const live of lives) await live.close();
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function post(live: Live, body: unknown, headers: Record<string, string> = {}, method = 'POST'): Promise<{ status: number; body: string; headers: Record<string, string | string[] | undefined> }> {
  return new Promise((resolve, reject) => {
    const text = typeof body === 'string' ? body : JSON.stringify(body);
    const req = request({ host: '127.0.0.1', port: live.port, path: '/changed', method, headers: { host: 'demo.example', 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(text)), ...headers } }, response => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8'), headers: response.headers }));
    });
    req.on('error', reject);
    req.end(text);
  });
}

const bearer = (key: string): Record<string, string> => ({ authorization: `Bearer ${key}` });
const ONE = { changes: [{ call: 'plans.list', version: 1 }] };

describe('POST /changed: who may send it', () => {
  test('with no backend key set the route is 404', async () => {
    const live = await start(undefined);
    expect((await post(live, ONE, bearer(BACKEND))).status).toBe(404);
  });

  test('no key is 401, and the write key is 401 too', async () => {
    const live = await start(BACKEND);
    expect((await post(live, ONE)).status).toBe(401);
    expect((await post(live, ONE, bearer(WRITE))).status).toBe(401);
    expect((await post(live, ONE, bearer('nope'))).status).toBe(401);
  });

  test('a request that carries an Origin is 403, even with the right key', async () => {
    const live = await start(BACKEND);
    expect((await post(live, ONE, { ...bearer(BACKEND), origin: 'https://evil.example' })).status).toBe(403);
  });

  test('the backend key changes nothing else: the door refuses it for a change to the definition', async () => {
    const live = await start(BACKEND);
    const reply = await new Promise<number>((resolve, reject) => {
      const text = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
      const req = request({ host: '127.0.0.1', port: live.port, path: '/mcp', method: 'POST', headers: { host: 'demo.example', 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...bearer(BACKEND) } }, response => {
        response.resume();
        resolve(response.statusCode ?? 0);
      });
      req.on('error', reject);
      req.end(text);
    });
    expect(reply).toBe(401);
  });

  test('only POST is answered', async () => {
    const live = await start(BACKEND);
    expect((await post(live, ONE, bearer(BACKEND), 'GET')).status).toBe(405);
  });
});

describe('POST /changed: what the message says', () => {
  test('a message that does not fit is 400 with what is wrong', async () => {
    const live = await start(BACKEND);
    const headers = bearer(BACKEND);
    expect((await post(live, 'not json', headers)).status).toBe(400);
    expect((await post(live, {}, headers)).status).toBe(400);
    expect((await post(live, { changes: [] }, headers)).status).toBe(400);
    const unknown = await post(live, { changes: [{ call: 'team.invite', version: 1 }] }, headers);
    expect(unknown.status).toBe(400);
    expect(unknown.body).toContain('changes');
    const field = await post(live, { changes: [{ call: 'plans.list', where: { teamId: 'x' }, version: 1 }] }, headers);
    expect(field.status).toBe(400);
    expect(field.body).toContain('teamId');
    expect((await post(live, { changes: Array.from({ length: 51 }, () => ({ call: 'plans.list', version: 1 })) }, headers)).status).toBe(400);
  });

  test('a message over 8 KB is 413', async () => {
    const live = await start(BACKEND);
    expect((await post(live, { changes: [{ call: 'plans.list', where: { pad: 'x'.repeat(9000) }, version: 1 }] }, bearer(BACKEND))).status).toBe(413);
  });

  test('more than 120 messages a minute is 429 with Retry-After', async () => {
    const live = await start(BACKEND);
    let last = 0;
    let retry: unknown;
    for (let turn = 0; turn < 125; turn += 1) {
      const reply = await post(live, ONE, bearer(BACKEND));
      last = reply.status;
      retry = reply.headers['retry-after'];
      if (last === 429) break;
    }
    expect(last).toBe(429);
    expect(retry).toBeDefined();
  });
});

describe('what a signal does on /live', () => {
  test('a subscriber to the call key hears one change, with a count and never the data', async () => {
    const live = await start(BACKEND);
    const socket = new WebSocket(`ws://127.0.0.1:${live.port}/live`, { headers: { host: 'demo.example' } });
    const seen: { key?: string; value?: string; version?: number; type?: string }[] = [];
    socket.on('message', data => seen.push(JSON.parse(data.toString()) as (typeof seen)[number]));
    await new Promise<void>(resolve => socket.once('open', () => resolve()));
    const key = changedKey('plans.list');
    socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: [key, changedKey('plans.list', 'any')] }));
    const until = async (check: () => boolean): Promise<void> => {
      const end = Date.now() + 10_000;
      while (!check()) {
        if (Date.now() > end) throw new Error('timed out');
        await Bun.sleep(10);
      }
    };
    await until(() => seen.some(message => message.key === key));
    expect(seen.find(message => message.key === key)?.value).toBe('0');
    // Two signals close together are joined into one send.
    expect((await post(live, ONE, bearer(BACKEND))).status).toBe(202);
    expect((await post(live, ONE, bearer(BACKEND))).status).toBe(202);
    await until(() => seen.filter(message => message.key === key).length >= 2);
    await Bun.sleep(400);
    const states = seen.filter(message => message.key === key);
    expect(states.length).toBe(2);
    const salt = (JSON.parse((await live.state('plan'))?.value ?? '{}') as { salt?: string }).salt;
    expect(states[1]?.value).toBe(`2:${await versionTag(key, 1, salt)}`);
    expect(JSON.stringify(seen)).not.toContain('Starter');
    // The call's `any` key heard it too.
    expect(seen.some(message => message.key === changedKey('plans.list', 'any') && message.value !== '0')).toBe(true);
    socket.close();
  });

  test('a key for a call that does not declare changes, or with a bad hash, is not a state', async () => {
    const live = await start(BACKEND);
    const socket = new WebSocket(`ws://127.0.0.1:${live.port}/live`, { headers: { host: 'demo.example' } });
    const seen: { type?: string; key?: string }[] = [];
    socket.on('message', data => seen.push(JSON.parse(data.toString()) as (typeof seen)[number]));
    await new Promise<void>(resolve => socket.once('open', () => resolve()));
    socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: ['changed:team.invite', 'changed:plans.list:nothex'] }));
    const end = Date.now() + 10_000;
    while (seen.filter(message => message.type === 'error').length < 2 && Date.now() < end) await Bun.sleep(10);
    expect(seen.filter(message => message.type === 'error').length).toBe(2);
    socket.close();
  });
});

describe('a signal with `where`', () => {
  test('only the entry it names hears it, over /live, and the fields never leave the registry', async () => {
    const live = await start(BACKEND, true);
    const socket = new WebSocket(`ws://127.0.0.1:${live.port}/live`, { headers: { host: 'demo.example' } });
    const seen: { key?: string; value?: string }[] = [];
    socket.on('message', data => seen.push(JSON.parse(data.toString()) as (typeof seen)[number]));
    await new Promise<void>(resolve => socket.once('open', () => resolve()));
    // The registry salts its hashes, and gives the salt to sites with the plan.
    const salt = (JSON.parse((await live.state('plan'))?.value ?? '{}') as { salt?: string }).salt;
    expect(salt).toMatch(/^[0-9a-f]{32}$/);
    const hashes = { a: await entryHash('team.list', ['teamId'], { teamId: 'team-a' }, salt), b: await entryHash('team.list', ['teamId'], { teamId: 'team-b' }, salt) };
    const keys = { a: changedKey('team.list', hashes.a), b: changedKey('team.list', hashes.b), any: changedKey('team.list', 'any') };
    socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: [keys.a, keys.b, keys.any] }));
    const until = async (check: () => boolean): Promise<void> => {
      const end = Date.now() + 10_000;
      while (!check()) {
        if (Date.now() > end) throw new Error('timed out');
        await Bun.sleep(10);
      }
    };
    const valueOf = (key: string): string | undefined => seen.filter(message => message.key === key).at(-1)?.value;
    await until(() => [keys.a, keys.b, keys.any].every(key => valueOf(key) === '0'));
    expect((await post(live, { changes: [{ call: 'team.list', where: { teamId: 'team-a' }, version: 1 }] }, bearer(BACKEND))).status).toBe(202);
    const heardA = `1:${await versionTag(keys.a, 1, salt)}`;
    await until(() => valueOf(keys.a) === heardA);
    // Give a wrong signal time to arrive, then see that it did not.
    await Bun.sleep(400);
    expect(valueOf(keys.a)).toBe(heardA);
    expect(valueOf(keys.b)).toBe('0');
    // The call's `any` key is for sites that follow the whole call, so it hears every entry's signal.
    expect(valueOf(keys.any)).toMatch(/^1\b/);
    expect(JSON.stringify(seen)).not.toContain('team-a');
    // A signal for the other team reaches the other entry, and the first one stays where it was.
    expect((await post(live, { changes: [{ call: 'team.list', where: { teamId: 'team-b' }, version: 1 }] }, bearer(BACKEND))).status).toBe(202);
    await until(() => valueOf(keys.b) !== '0');
    await Bun.sleep(400);
    expect(valueOf(keys.a)).toBe(heardA);
    socket.close();
  });
});

describe('the entry hash', () => {
  test('is the same whatever order the fields come in, and leaves out fields not in `by`', async () => {
    const one = await entryHash('team.list', ['b', 'a'], { a: 1, b: 'x', c: 'ignored' });
    const two = await entryHash('team.list', ['a', 'b'], { b: 'x', a: 1 });
    expect(one).toBe(two);
    expect(one).toMatch(/^[0-9a-f]{64}$/);
    expect(await entryHash('team.list', ['a'], { a: 2 })).not.toBe(await entryHash('team.list', ['a'], { a: 1 }));
    expect(await entryHash('plans.list', [], undefined)).not.toBe(await entryHash('team.list', [], undefined));
  });

  test('is salted per registry (#92): the same entry hashes differently under another salt', async () => {
    const input = { teamId: 'team-a' };
    expect(await entryHash('team.list', ['teamId'], input, 'one')).not.toBe(await entryHash('team.list', ['teamId'], input, 'two'));
    expect(await entryHash('team.list', ['teamId'], input, 'one')).not.toBe(await entryHash('team.list', ['teamId'], input));
    const first = await start(BACKEND);
    const second = await start(BACKEND);
    const saltOf = async (live: Live): Promise<string | undefined> => (JSON.parse((await live.state('plan'))?.value ?? '{}') as { salt?: string }).salt;
    expect(await saltOf(first)).not.toBe(await saltOf(second));
  });
});

describe('signal counts are bounded (#92)', () => {
  test('past the most, the oldest count of a key nobody follows is let go, and the newest are kept', async () => {
    // Room for 5 counts. Each signal also counts on the call's `any` key, so 8 teams make 9 keys.
    const live = await start(BACKEND, true, 5);
    const salt = (JSON.parse((await live.state('plan'))?.value ?? '{}') as { salt?: string }).salt;
    for (let turn = 0; turn < 8; turn += 1) {
      expect((await post(live, { changes: [{ call: 'team.list', where: { teamId: `team-${turn}` }, version: turn }] }, bearer(BACKEND))).status).toBe(202);
    }
    const keyOf = async (team: string): Promise<string> => changedKey('team.list', await entryHash('team.list', ['teamId'], { teamId: team }, salt));
    expect((await live.state(await keyOf('team-0')))?.value).toBe('0');
    expect((await live.state(await keyOf('team-7')))?.value).toMatch(/^1:/);
    expect((await live.state(changedKey('team.list', 'any')))?.value).toMatch(/^8\b/);
  });
});

/** A registry whose `team.list` takes a team, a page that follows one team's entry over `/live`, and what it has heard. */
async function following(team: string, log?: (line: string) => void) {
  const live = await start(BACKEND, true, undefined, log);
  const salt = (JSON.parse((await live.state('plan'))?.value ?? '{}') as { salt?: string }).salt;
  const key = changedKey('team.list', await entryHash('team.list', ['teamId'], { teamId: team }, salt));
  const any = changedKey('team.list', 'any');
  const whole = changedKey('team.list');
  const socket = new WebSocket(`ws://127.0.0.1:${live.port}/live`, { headers: { host: 'demo.example' } });
  const raw: string[] = [];
  socket.on('message', data => raw.push(data.toString()));
  await new Promise<void>(resolve => socket.once('open', () => resolve()));
  socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: [key, any, whole] }));
  const heard = (of: string): { key?: string; value?: string; version?: number }[] => raw.map(text => JSON.parse(text) as { key?: string; value?: string; version?: number }).filter(message => message.key === of);
  /** Waits until a key has been sent this many times, the first being its value when it was followed. */
  const times = async (of: string, count: number): Promise<void> => {
    const end = Date.now() + 10_000;
    while (heard(of).length < count) {
      if (Date.now() > end) throw new Error('timed out');
      await Bun.sleep(10);
    }
  };
  for (const one of [key, any, whole]) await times(one, 1);
  const signal = (...changes: Record<string, unknown>[]) => post(live, { changes: changes.map(change => ({ call: 'team.list', ...change })) }, bearer(BACKEND));
  return { live, salt, key, any, whole, socket, raw, heard, times, signal };
}

describe('a signal gives the version of the data (#459)', () => {
  const where = { teamId: 'team-a' };
  /** Longer than signals are joined for, so what should not be sent has had time to be. */
  const QUIET = 400;

  test('the entry key carries the count and the tag', async () => {
    const page = await following('team-a');
    expect(page.heard(page.key)[0]?.value).toBe('0');
    expect((await page.signal({ where, version: 1 })).status).toBe(202);
    await page.times(page.key, 2);
    const tag = await versionTag(page.key, 1, page.salt);
    expect(page.heard(page.key)[1]).toMatchObject({ value: `1:${tag}`, version: 2 });
    // Anyone who reads the key without following it gets the same value and the same version.
    expect(await page.live.state(page.key)).toMatchObject({ value: `1:${tag}`, version: 2 });
    page.socket.close();
  });

  test('a key nobody follows gives the tag and a whole version number too', async () => {
    const live = await start(BACKEND, true);
    const salt = (JSON.parse((await live.state('plan'))?.value ?? '{}') as { salt?: string }).salt;
    const key = changedKey('team.list', await entryHash('team.list', ['teamId'], where, salt));
    expect((await post(live, { changes: [{ call: 'team.list', where, version: 7 }] }, bearer(BACKEND))).status).toBe(202);
    expect(await live.state(key)).toEqual({ key, value: `1:${await versionTag(key, 7, salt)}`, version: 2 });
  });

  test("a signal about the whole call carries its tag on the call's own key and on its `any` key, and leaves entries alone", async () => {
    const page = await following('team-a');
    expect((await page.signal({ version: 5 })).status).toBe(202);
    await page.times(page.whole, 2);
    await page.times(page.any, 2);
    expect(page.heard(page.whole)[1]?.value).toBe(`1:${await versionTag(page.whole, 5, page.salt)}`);
    expect(page.heard(page.any)[1]?.value).toBe(`1:${await versionTag(page.any, 5, page.salt)}`);
    await Bun.sleep(QUIET);
    expect(page.heard(page.key)).toHaveLength(1);
    page.socket.close();
  });

  test('the `any` key says nothing of which entry changed, since anyone may follow it', async () => {
    const page = await following('team-a');
    await page.signal({ where, version: 3 });
    await page.times(page.any, 2);
    await page.signal({ where: { teamId: 'team-b' }, version: 1 }, { where, version: 4 });
    await page.times(page.any, 3);
    // The count alone: no hash, no part of one and no tag.
    expect(page.heard(page.any).map(message => message.value)).toEqual(['0', '1', '2']);
    page.socket.close();
  });

  test('on the `any` key, the tag of the whole call is not sent when an entry changed as well', async () => {
    const page = await following('team-a');
    // A page that goes by `any` would take the tag to mean its own entry had not changed. In both orders, and in one message.
    const sends = [
      async () => (await page.signal({ version: 5 }), await page.signal({ where, version: 1 })),
      async () => (await page.signal({ where, version: 2 }), await page.signal({ version: 6 })),
      async () => await page.signal({ version: 7 }, { where, version: 3 }),
      async () => await page.signal({ where, version: 4 }, { version: 8 }),
    ];
    for (const [index, send] of sends.entries()) {
      await send();
      await page.times(page.any, index + 2);
      await page.times(page.whole, index + 2);
      expect(page.heard(page.any)[index + 1]?.value).toMatch(/^[1-9]\d*$/);
      expect(tagOf(page.heard(page.whole)[index + 1]?.value)).toBe(await versionTag(page.whole, 5 + index, page.salt));
    }
    // The next signal for the whole call alone has its tag again.
    await page.signal({ version: 9 });
    await page.times(page.any, 6);
    expect(tagOf(page.heard(page.any)[5]?.value)).toBe(await versionTag(page.any, 9, page.salt));
    page.socket.close();
  });

  test('the tag on the `any` key is let go when nobody holds it, and its count stays', async () => {
    const live = await start(BACKEND, true);
    const any = changedKey('team.list', 'any');
    await post(live, { changes: [{ call: 'team.list', version: 1 }] }, bearer(BACKEND));
    await Bun.sleep(QUIET);
    expect((await live.state(any))?.value).toBe('1');
  });

  test('of signals joined into one send, the greatest version is sent, whatever order they came in', async () => {
    const page = await following('team-a');
    let sends = 1;
    const next = async (): Promise<string | undefined> => {
      sends += 1;
      await page.times(page.key, sends);
      return tagOf(page.heard(page.key)[sends - 1]?.value);
    };
    const joined = async (...versions: number[]): Promise<string | undefined> => {
      for (const version of versions) await page.signal({ where, version });
      return next();
    };
    const message = async (...versions: number[]): Promise<string | undefined> => {
      await page.signal(...versions.map(version => ({ where, version })));
      return next();
    };
    const tag = (version: number): Promise<string> => versionTag(page.key, version, page.salt);
    expect(await joined(1, 2)).toBe(await tag(2));
    expect(await joined(4, 3)).toBe(await tag(4));
    // By number, not as text: 10 is greater than 9.
    expect(await joined(9, 10)).toBe(await tag(10));
    expect(await message(11, 12)).toBe(await tag(12));
    expect(await message(14, 13)).toBe(await tag(14));
    await Bun.sleep(QUIET);
    expect(page.heard(page.key)).toHaveLength(sends);
    page.socket.close();
  });

  test('a late signal with a lower version is not sent, on any key, and an equal one is', async () => {
    const lines: string[] = [];
    const page = await following('team-a', line => lines.push(line));
    await page.signal({ where, version: 5 }, { version: 50 });
    for (const key of [page.key, page.any, page.whole]) await page.times(key, 2);
    // It is taken, since the backend did nothing wrong.
    expect((await page.signal({ where, version: 4 }, { version: 49 })).status).toBe(202);
    await Bun.sleep(QUIET);
    for (const key of [page.key, page.any, page.whole]) expect(page.heard(key)).toHaveLength(2);
    expect(lines.some(line => line.includes('2 change signal(s) not sent on'))).toBe(true);
    await page.signal({ where, version: 5 });
    await page.times(page.key, 3);
    expect(page.heard(page.key)[2]?.value).toBe(`2:${await versionTag(page.key, 5, page.salt)}`);
    page.socket.close();
  });

  test('each entry has versions of its own: a lower one for another entry is news', async () => {
    const page = await following('team-a');
    await page.signal({ where: { teamId: 'team-b' }, version: 100 });
    await page.times(page.any, 2);
    await page.signal({ where, version: 1 });
    await page.times(page.key, 2);
    await page.times(page.any, 3);
    page.socket.close();
  });

  test('a signal that came before a page followed the key counts, and a lower one after it does not', async () => {
    const live = await start(BACKEND, true);
    const salt = (JSON.parse((await live.state('plan'))?.value ?? '{}') as { salt?: string }).salt;
    const key = changedKey('team.list', await entryHash('team.list', ['teamId'], where, salt));
    const signal = (version: number) => post(live, { changes: [{ call: 'team.list', where, version }] }, bearer(BACKEND));
    await signal(2);
    await Bun.sleep(QUIET);
    await signal(1);
    expect((await live.state(key))?.value).toBe(`1:${await versionTag(key, 2, salt)}`);
  });

  test('once its count is let go, a key takes any version as new, so a page asks rather than misses a change', async () => {
    const live = await start(BACKEND, true, 5);
    const salt = (JSON.parse((await live.state('plan'))?.value ?? '{}') as { salt?: string }).salt;
    const key = changedKey('team.list', await entryHash('team.list', ['teamId'], where, salt));
    const signal = (teamId: string, version: number) => post(live, { changes: [{ call: 'team.list', where: { teamId }, version }] }, bearer(BACKEND));
    await signal('team-a', 9);
    for (let turn = 0; turn < 8; turn += 1) await signal(`other-${turn}`, turn);
    expect((await live.state(key))?.value).toBe('0');
    await signal('team-a', 3);
    expect((await live.state(key))?.value).toBe(`1:${await versionTag(key, 3, salt)}`);
  });

  test("a call whose `changes` is written anew starts its versions again, since the numbers may mean something else", async () => {
    const root = copySample();
    withTeamFields(root);
    const registry = new Registry(root);
    const live = await startLiveFor(registry, SOURCE_LIVE, { public: { hosts: ['demo.example'], writeKey: WRITE, backendKey: BACKEND } });
    lives.push(live);
    const key = changedKey('team.list');
    const signal = (version: number) => post(live, { changes: [{ call: 'team.list', version }] }, bearer(BACKEND));
    await signal(1_700_000_000_000);
    await signal(3);
    expect((await live.state(key))?.value).toMatch(/^1:/);
    // The contract now names another field for the version: a count, where it was a time.
    const card = registry.definition.contract.calls['team.list'] as unknown as { changes?: { by: string[]; version?: string } };
    card.changes = { by: ['teamId'], version: 'revision' };
    await signal(4);
    expect((await live.state(key))?.value).toMatch(/^2:/);
  });

  test('a long message and a short one after it are counted in the order they came', async () => {
    // Room for 5 counts, the oldest let go first. Counted in order, the short one's entry is among the newest.
    // Two posts at once may arrive in either order, so the short one is sent when the registry has taken the long one, and
    // the long one's first hash waits until the short one is taken too (#538).
    const { subtle } = globalThis.crypto;
    const digest = subtle.digest.bind(subtle);
    let hold: Promise<void> | undefined;
    let taken: ((items: string) => void) | undefined;
    const live = await start(BACKEND, true, 5, line => {
      const items = /change signal for .* (\d+) item/.exec(line)?.[1];
      if (items !== undefined) taken?.(items);
    });
    const salt = (JSON.parse((await live.state('plan'))?.value ?? '{}') as { salt?: string }).salt;
    const long = Array.from({ length: 50 }, (_, index) => ({ call: 'team.list', where: { teamId: `other-${index}` }, version: index }));
    const held = spyOn(subtle, 'digest').mockImplementation(async (...given: Parameters<typeof digest>) => {
      const wait = hold;
      hold = undefined;
      await wait;
      return digest(...given);
    });
    try {
      for (let round = 1; round <= 5; round += 1) {
        const short = { teamId: `team-${round}` };
        const key = changedKey('team.list', await entryHash('team.list', ['teamId'], short, salt));
        const longTaken = Promise.withResolvers<void>();
        const shortTaken = Promise.withResolvers<void>();
        taken = items => {
          if (items === '1') return shortTaken.resolve();
          hold = shortTaken.promise;
          longTaken.resolve();
        };
        const first = post(live, { changes: long }, bearer(BACKEND));
        await longTaken.promise;
        const second = post(live, { changes: [{ call: 'team.list', where: short, version: round }] }, bearer(BACKEND));
        // An answer means counted, so the key is read as soon as the short one has its own.
        expect((await second).status).toBe(202);
        expect((await live.state(key))?.value).toBe(`1:${await versionTag(key, round, salt)}`);
        expect((await first).status).toBe(202);
        expect((await live.state(key))?.value).toMatch(/^1:/);
      }
    } finally {
      held.mockRestore();
    }
  });

  test('a site on an older release, which only looks for another value, hears every signal, the same version or not', async () => {
    const page = await following('team-a');
    for (const [index, version] of [1, 1, 2, 2].entries()) {
      await page.signal({ where, version });
      await page.times(page.key, index + 2);
    }
    const values = page.heard(page.key).map(message => message.value);
    expect(new Set(values).size).toBe(5);
    expect(page.heard(page.key).map(message => message.version)).toEqual([1, 2, 3, 4, 5]);
    page.socket.close();
  });

  test('a signal with no version is 400, with or without `where`, says what to add, and nothing is counted', async () => {
    const page = await following('team-a');
    for (const item of [{}, { where }]) {
      const reply = await page.signal({ where, version: 1 }, item);
      expect(reply.status).toBe(400);
      expect(reply.body).toContain('changes[1] has no \\"version\\"');
      expect(reply.body).toContain('grows with every change');
      // The field of the answer that holds it, from the contract.
      expect(reply.body).toContain('gives in \\"version\\"');
    }
    for (const key of [page.key, page.any, page.whole]) expect((await page.live.state(key))?.value).toBe('0');
    page.socket.close();
  });

  test('a version that is not a whole number from 0 up is 400 with what is wrong, and nothing is counted', async () => {
    const page = await following('team-a');
    // As text, since 1e400 is a number only in JSON. A number past the safe ones has lost digits, so two versions could look the same.
    for (const version of ['"18"', '"v-1"', '""', 'null', 'true', '{}', '[18]', '-1', '1.5', '9007199254740992', '1e400', '-1e400']) {
      for (const named of ['', '"where": { "teamId": "team-a" }, ']) {
        const reply = await post(page.live, `{ "changes": [ { "call": "team.list", ${named}"version": ${version} } ] }`, bearer(BACKEND));
        expect(reply.status).toBe(400);
        expect(reply.body).toContain('changes[0].version must be a whole number from 0 to 9007199254740991');
        expect(reply.body).toContain('not as text');
      }
    }
    for (const key of [page.key, page.any, page.whole]) expect((await page.live.state(key))?.value).toBe('0');
    for (const version of [0, 42, Number.MAX_SAFE_INTEGER]) {
      expect((await page.signal({ where, version })).status).toBe(202);
      expect((await page.signal({ version })).status).toBe(202);
    }
    page.socket.close();
  });

  test('the version itself is in no log line, no message of `/live` and no answer', async () => {
    const lines: string[] = [];
    const page = await following('team-a', line => lines.push(line));
    const marked = 7_316_042_958_113;
    const replies = [
      await page.signal({ where, version: marked }),
      // Old news, which is logged as such.
      await page.signal({ where, version: marked - 1 }),
      // Refused ones too: not a whole number, text, and a message that is not JSON.
      await page.signal({ where, version: marked + 0.5 }),
      await page.signal({ version: String(marked) }),
      await post(page.live, `{ "changes": [ { "version": ${marked} `, bearer(BACKEND)),
    ];
    expect(replies.map(reply => reply.status)).toEqual([202, 202, 400, 400, 400]);
    await page.times(page.key, 2);
    expect(lines.some(line => line.includes('change signal'))).toBe(true);
    for (const text of [...lines, ...page.raw, ...replies.map(reply => reply.body)]) {
      expect(text).not.toContain(String(marked));
      expect(text).not.toContain(String(marked - 1));
    }
    page.socket.close();
  });

  test('a tag is let go with its count, past the most that are kept', async () => {
    const live = await start(BACKEND, true, 5);
    const salt = (JSON.parse((await live.state('plan'))?.value ?? '{}') as { salt?: string }).salt;
    for (let turn = 0; turn < 8; turn += 1) await post(live, { changes: [{ call: 'team.list', where: { teamId: `team-${turn}` }, version: turn }] }, bearer(BACKEND));
    const valueOf = async (team: string): Promise<string | undefined> => (await live.state(changedKey('team.list', await entryHash('team.list', ['teamId'], { teamId: team }, salt))))?.value;
    expect(await valueOf('team-0')).toBe('0');
    expect(tagOf(await valueOf('team-7'))).toBeDefined();
  });
});
