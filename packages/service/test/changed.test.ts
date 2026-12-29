import { afterAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { changedKey, entryHash } from '@inregister/definition';
import { MAX_VERSION, tagOf, versionTag } from '@inregister/definition/plan';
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
  calls['team.list'] = { ...calls['team.list'], takes: { teamId: 'string' }, changes: { by: ['teamId'] } };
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
const ONE = { changes: [{ call: 'plans.list' }] };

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
    const unknown = await post(live, { changes: [{ call: 'team.invite' }] }, headers);
    expect(unknown.status).toBe(400);
    expect(unknown.body).toContain('changes');
    const field = await post(live, { changes: [{ call: 'plans.list', where: { teamId: 'x' } }] }, headers);
    expect(field.status).toBe(400);
    expect(field.body).toContain('teamId');
    expect((await post(live, { changes: Array.from({ length: 51 }, () => ({ call: 'plans.list' })) }, headers)).status).toBe(400);
  });

  test('a message over 8 KB is 413', async () => {
    const live = await start(BACKEND);
    expect((await post(live, { changes: [{ call: 'plans.list', where: { pad: 'x'.repeat(9000) } }] }, bearer(BACKEND))).status).toBe(413);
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
    expect(states[1]?.value).toBe('2');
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
    expect((await post(live, { changes: [{ call: 'team.list', where: { teamId: 'team-a' } }] }, bearer(BACKEND))).status).toBe(202);
    await until(() => valueOf(keys.a) === '1');
    // Give a wrong signal time to arrive, then see that it did not.
    await Bun.sleep(400);
    expect(valueOf(keys.a)).toBe('1');
    expect(valueOf(keys.b)).toBe('0');
    // The call's `any` key is for sites that follow the whole call, so it hears every entry's signal.
    expect(valueOf(keys.any)).toBe('1');
    expect(JSON.stringify(seen)).not.toContain('team-a');
    // A signal for the other team reaches the other entry, and the first one stays where it was.
    expect((await post(live, { changes: [{ call: 'team.list', where: { teamId: 'team-b' } }] }, bearer(BACKEND))).status).toBe(202);
    await until(() => valueOf(keys.b) === '1');
    await Bun.sleep(400);
    expect(valueOf(keys.a)).toBe('1');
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
      expect((await post(live, { changes: [{ call: 'team.list', where: { teamId: `team-${turn}` } }] }, bearer(BACKEND))).status).toBe(202);
    }
    const keyOf = async (team: string): Promise<string> => changedKey('team.list', await entryHash('team.list', ['teamId'], { teamId: team }, salt));
    expect((await live.state(await keyOf('team-0')))?.value).toBe('0');
    expect((await live.state(await keyOf('team-7')))?.value).toBe('1');
    expect((await live.state(changedKey('team.list', 'any')))?.value).toBe('8');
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

describe('a signal that gives the version of the data (#459)', () => {
  const where = { teamId: 'team-a' };

  test('the entry key carries the count and the tag, and without a version the bare count', async () => {
    const page = await following('team-a');
    expect(page.heard(page.key)[0]?.value).toBe('0');
    expect((await page.signal({ where, version: 'v-1' })).status).toBe(202);
    await page.times(page.key, 2);
    const tag = await versionTag(page.key, 'v-1', page.salt);
    expect(page.heard(page.key)[1]).toMatchObject({ value: `1:${tag}`, version: 2 });
    // Anyone who reads the key without following it gets the same value and the same version.
    expect(await page.live.state(page.key)).toMatchObject({ value: `1:${tag}`, version: 2 });
    // The next signal gives none, so the tag is gone: it would speak of older data.
    expect((await page.signal({ where })).status).toBe(202);
    await page.times(page.key, 3);
    expect(page.heard(page.key)[2]).toMatchObject({ value: '2', version: 3 });
    page.socket.close();
  });

  test('a key nobody follows gives the tag and a whole version number too', async () => {
    const live = await start(BACKEND, true);
    const salt = (JSON.parse((await live.state('plan'))?.value ?? '{}') as { salt?: string }).salt;
    const key = changedKey('team.list', await entryHash('team.list', ['teamId'], where, salt));
    expect((await post(live, { changes: [{ call: 'team.list', where, version: 7 }] }, bearer(BACKEND))).status).toBe(202);
    expect(await live.state(key)).toEqual({ key, value: `1:${await versionTag(key, 7, salt)}`, version: 2 });
  });

  test("the call's own key and its `any` key never carry a tag", async () => {
    const page = await following('team-a');
    await page.signal({ where, version: 'v-1' }, {});
    await page.times(page.key, 2);
    await page.times(page.any, 2);
    await page.times(page.whole, 2);
    expect(tagOf(page.heard(page.key)[1]?.value)).toBeDefined();
    expect(page.heard(page.any)[1]?.value).toBe('1');
    expect(page.heard(page.whole)[1]?.value).toBe('1');
    page.socket.close();
  });

  test('signals joined into one send carry a tag only when every one gave the same version', async () => {
    const page = await following('team-a');
    let count = 0;
    let sends = 1;
    const tagged = async (version: string): Promise<string> => `${count}:${await versionTag(page.key, version, page.salt)}`;
    const next = async (): Promise<string | undefined> => {
      sends += 1;
      await page.times(page.key, sends);
      return page.heard(page.key)[sends - 1]?.value;
    };
    const joined = async (...versions: (string | undefined)[]): Promise<string | undefined> => {
      for (const version of versions) await page.signal({ where, ...(version === undefined ? {} : { version }) });
      count += versions.length;
      return next();
    };
    expect(await joined('v-1', 'v-1')).toBe(await tagged('v-1'));
    // Two versions: which one is newer cannot be told, whichever came last, and a third signal does not settle it.
    expect(await joined('v-2', 'v-1')).toBe(String(count));
    expect(await joined('v-1', 'v-2', 'v-2')).toBe(String(count));
    // One without a version, first or last.
    expect(await joined('v-3', undefined)).toBe(String(count));
    expect(await joined(undefined, 'v-3')).toBe(String(count));
    // What was sent before does not count: the next send speaks for its own signals.
    expect(await joined('v-4')).toBe(await tagged('v-4'));
    expect(await joined('v-5')).toBe(await tagged('v-5'));
    // The same inside one message, which counts once for the entry.
    const message = async (...versions: (string | undefined)[]): Promise<string | undefined> => {
      await page.signal(...versions.map(version => ({ where, ...(version === undefined ? {} : { version }) })));
      count += 1;
      return next();
    };
    expect(await message('v-6', 'v-6')).toBe(await tagged('v-6'));
    expect(await message('v-6', 'v-7')).toBe(String(count));
    expect(await message('v-6', 'v-7', 'v-7')).toBe(String(count));
    expect(await message('v-7', undefined)).toBe(String(count));
    page.socket.close();
  });

  test('signals nobody was sent count as one span, which ends when a page follows the key', async () => {
    const live = await start(BACKEND, true);
    const salt = (JSON.parse((await live.state('plan'))?.value ?? '{}') as { salt?: string }).salt;
    const key = changedKey('team.list', await entryHash('team.list', ['teamId'], where, salt));
    const signal = (version: string) => post(live, { changes: [{ call: 'team.list', where, version }] }, bearer(BACKEND));
    await signal('v-2');
    // Longer than signals are joined for.
    await Bun.sleep(400);
    await signal('v-1');
    await Bun.sleep(400);
    const socket = new WebSocket(`ws://127.0.0.1:${live.port}/live`, { headers: { host: 'demo.example' } });
    const values: string[] = [];
    socket.on('message', data => {
      const message = JSON.parse(data.toString()) as { key?: string; value?: string };
      if (message.key === key && message.value !== undefined) values.push(message.value);
    });
    await new Promise<void>(resolve => socket.once('open', () => resolve()));
    socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: [key] }));
    const until = async (count: number): Promise<void> => {
      const end = Date.now() + 10_000;
      while (values.length < count) {
        if (Date.now() > end) throw new Error('timed out');
        await Bun.sleep(10);
      }
    };
    await until(1);
    expect(values[0]).toBe('2');
    await signal('v-3');
    await until(2);
    expect(values[1]).toBe(`3:${await versionTag(key, 'v-3', salt)}`);
    socket.close();
  });

  test('a long message and a short one after it are counted in the order they came', async () => {
    // Room for 5 counts, the oldest let go first. Counted in order, the short one's entry is among the newest.
    const live = await start(BACKEND, true, 5);
    const salt = (JSON.parse((await live.state('plan'))?.value ?? '{}') as { salt?: string }).salt;
    const long = Array.from({ length: 50 }, (_, index) => ({ call: 'team.list', where: { teamId: `other-${index}` }, version: index }));
    for (let round = 1; round <= 10; round += 1) {
      const short = { teamId: `team-${round}` };
      await Promise.all([post(live, { changes: long }, bearer(BACKEND)), post(live, { changes: [{ call: 'team.list', where: short }] }, bearer(BACKEND))]);
      expect((await live.state(changedKey('team.list', await entryHash('team.list', ['teamId'], short, salt))))?.value).toBe('1');
    }
  });

  test('a site on an older release, which only looks for another value, hears every signal, the same version or not', async () => {
    const page = await following('team-a');
    for (const [index, version] of ['v-1', 'v-1', undefined, 'v-1'].entries()) {
      await page.signal({ where, ...(version === undefined ? {} : { version }) });
      await page.times(page.key, index + 2);
    }
    const values = page.heard(page.key).map(message => message.value);
    expect(new Set(values).size).toBe(5);
    expect(page.heard(page.key).map(message => message.version)).toEqual([1, 2, 3, 4, 5]);
    page.socket.close();
  });

  test('a version that does not fit is 400 with what is wrong, and nothing is counted', async () => {
    const page = await following('team-a');
    for (const version of ['x'.repeat(MAX_VERSION + 1), '', null, true, {}, ['v-1']]) {
      const reply = await page.signal({ where }, { where, version });
      expect(reply.status).toBe(400);
      expect(reply.body).toContain('changes[1].version');
      expect(reply.body).toContain(String(MAX_VERSION));
    }
    // As text, since 1e400 is a number only in JSON. A number past the safe ones has lost digits, so two versions could look the same.
    for (const version of ['1.5', '9007199254740992', '-9007199254740992', '1e400', '-1e400']) {
      const reply = await post(page.live, `{ "changes": [ { "call": "team.list", "where": { "teamId": "team-a" }, "version": ${version} } ] }`, bearer(BACKEND));
      expect(reply.status).toBe(400);
      expect(reply.body).toContain('changes[0].version');
      expect(reply.body).toContain('whole number');
      expect(reply.body).not.toContain(version);
    }
    const alone = await page.signal({ version: 'v-1' });
    expect(alone.status).toBe(400);
    expect(alone.body).toContain('where');
    expect((await page.live.state(page.key))?.value).toBe('0');
    expect((await page.live.state(page.any))?.value).toBe('0');
    expect((await page.signal({ where, version: 'x'.repeat(MAX_VERSION) })).status).toBe(202);
    for (const version of [0, 42, Number.MAX_SAFE_INTEGER, '1.5', '9007199254740993', 'v']) expect((await page.signal({ where, version })).status).toBe(202);
    page.socket.close();
  });

  test('the version itself is in no log line, no message of `/live` and no answer', async () => {
    const lines: string[] = [];
    const page = await following('team-a', line => lines.push(line));
    const marked = 'marked-version-6f1d';
    const replies = [
      await page.signal({ where, version: marked }),
      // Refused ones too: too long, and with no `where`.
      await page.signal({ where, version: marked.repeat(20) }),
      await page.signal({ version: marked }),
      await post(page.live, `{ "changes": [ { "version": "${marked}" `, bearer(BACKEND)),
    ];
    expect(replies.map(reply => reply.status)).toEqual([202, 400, 400, 400]);
    await page.times(page.key, 2);
    expect(lines.some(line => line.includes('change signal'))).toBe(true);
    for (const text of [...lines, ...page.raw, ...replies.map(reply => reply.body)]) expect(text).not.toContain(marked);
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
