import { afterAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { wordpressFiles } from '../../generate/src/wordpress.ts';
import { startLive } from '../src/live.ts';
import type { Live } from '../src/live.ts';
import { Registry } from '../src/registry.ts';
import { copySample } from './copy-sample.ts';

/** The `wordpress` target's files, as a registry serves them (record 0189). */
setDefaultTimeout(60_000);

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const made: string[] = [];
const lives: Live[] = [];
const sockets: WebSocket[] = [];
afterAll(async () => {
  for (const socket of sockets) socket.close();
  for (const live of lives) await live.close().catch(() => undefined);
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

async function start(targets?: string[]): Promise<{ registry: Registry; live: Live; root: string }> {
  const root = copySample(made);
  if (targets !== undefined) {
    const file = join(root, 'inregister.json');
    writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), targets }));
  }
  const registry = new Registry(root);
  const live = await startLive(registry, { draw: async () => '', blocksCss: () => '' });
  lives.push(live);
  return { registry, live, root };
}

/** A raw request, so a path is sent as written and never tidied. */
const raw = (live: Live, path: string): Promise<number> =>
  new Promise((done, fail) => {
    const sent = request({ host: '127.0.0.1', port: live.port, path }, answer => {
      answer.resume();
      done(answer.statusCode!);
    });
    sent.on('error', fail);
    sent.end();
  });

interface List { files: Record<string, string> }
const listOf = async (live: Live): Promise<List> => (await (await fetch(`${live.url}/wordpress/index.json`)).json()) as List;

describe('a registry whose definition names the wordpress target', () => {
  test('lists and serves every file generate writes, as generate writes it', async () => {
    const { live, root } = await start(['web', 'wordpress']);
    const written = wordpressFiles(loadDefinition(root));
    const list = await listOf(live);
    expect(Object.keys(list.files).sort()).toEqual(written.map(file => file.path.slice('wordpress/'.length)).sort());
    for (const file of written) {
      const got = await fetch(`${live.url}/${file.path}`);
      expect(got.status).toBe(200);
      expect(got.headers.get('content-type')).toContain('application/json');
      expect(got.headers.get('etag')).toBe(`"${list.files[file.path.slice('wordpress/'.length)]}"`);
      expect(await got.text()).toBe(String(file.content));
    }
  });

  test('answers 304 to the tag it gave, and a HEAD with no body', async () => {
    const { live } = await start(['wordpress']);
    const first = await fetch(`${live.url}/wordpress/blocks.json`);
    const tag = first.headers.get('etag')!;
    const again = await fetch(`${live.url}/wordpress/blocks.json`, { headers: { 'if-none-match': tag } });
    expect(again.status).toBe(304);
    expect(await again.text()).toBe('');
    const head = await fetch(`${live.url}/wordpress/blocks.json`, { method: 'HEAD' });
    expect([head.status, head.headers.get('etag'), await head.text()]).toEqual([200, tag, '']);
    expect((await fetch(`${live.url}/wordpress/blocks.json`, { method: 'DELETE' })).status).toBe(405);
  });

  test('gives nothing but its own files, however the address is written', async () => {
    const { live } = await start(['wordpress']);
    for (const path of ['/wordpress/../inregister.json', '/wordpress/%2e%2e/inregister.json', '/wordpress/%2e%2e%2finregister.json', '/wordpress/blocks/..%2F..%2Finregister.json', '/wordpress/%2Fetc%2Fpasswd', '/wordpress/__proto__', '/wordpress/constructor', '/wordpress/blocks', '/wordpress/nothing.json', '/wordpress']) {
      expect([path, await raw(live, path)]).toEqual([path, 404]);
    }
  });

  test('tells a follower of /live when a change alters a file, with the new hashes', async () => {
    const { registry, live } = await start(['wordpress']);
    const heard: { key: string; version: number; value: string }[] = [];
    const socket = new WebSocket(`${live.url.replace('http', 'ws')}/live`);
    sockets.push(socket);
    socket.addEventListener('message', event => heard.push(JSON.parse(String(event.data))));
    await new Promise(done => socket.addEventListener('open', done));
    socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: ['wordpress'] }));
    const until = async (count: number): Promise<void> => {
      for (let tries = 0; heard.length < count && tries < 1000; tries += 1) await Bun.sleep(5);
    };
    await until(1);
    const before = JSON.parse(heard[0]!.value) as List;
    const tag = (await fetch(`${live.url}/wordpress/themes/a.json`)).headers.get('etag');
    expect(registry.register({ brands: { a: { '--color-action': '#123456' } } }).accepted).toBe(true);
    await until(2);
    const after = JSON.parse(heard[1]!.value) as List;
    expect(heard[1]!.version).toBe(heard[0]!.version + 1);
    expect(after.files['themes/a.json']).not.toBe(before.files['themes/a.json']);
    expect(after.files['themes/b.json']).toBe(before.files['themes/b.json']!);
    const now = await fetch(`${live.url}/wordpress/themes/a.json`, { headers: { 'if-none-match': tag! } });
    expect(now.status).toBe(200);
    expect(await now.text()).toContain('#123456');
  });
});

describe('a registry whose definition does not name it', () => {
  test('serves none, and has no wordpress key', async () => {
    const { live } = await start(['web']);
    expect((await fetch(`${live.url}/wordpress/blocks.json`)).status).toBe(404);
    expect((await fetch(`${live.url}/state/wordpress`)).status).toBe(404);
  });
});
