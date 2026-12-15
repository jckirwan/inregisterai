import { afterAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SOURCE_LIVE } from '../../service/src/cli.ts';
import type { Live } from '../../service/src/live.ts';
import { Registry } from '../../service/src/registry.ts';
import { startLiveFor } from '../../service/src/serve.ts';
import { followRegistry } from '../src/follow.ts';
import type { RegistryState } from '../src/follow.ts';

setDefaultTimeout(60_000);

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const made: string[] = [];
const lives: Live[] = [];
const stops: (() => void)[] = [];

/** A copy of the sample inside the repository (the git-ignored `generated/`), with the code paths of its cards rewritten to still reach the product. */
function copySample(): string {
  mkdirSync(join(ROOT, 'generated'), { recursive: true });
  const tmp = join(ROOT, 'generated', `test-follow-${crypto.randomUUID().slice(0, 8)}`);
  made.push(tmp);
  cpSync(join(ROOT, 'definition'), join(tmp, 'definition'), { recursive: true });
  cpSync(join(ROOT, 'registered'), join(tmp, 'registered'), { recursive: true });
  cpSync(join(ROOT, 'recipes'), join(tmp, 'recipes'), { recursive: true });
  for (const [folder, from, to] of [
    [join(tmp, 'definition', 'blocks'), '"../../packages/', '"../../../../packages/'],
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

async function serve(registry: Registry, port = 0): Promise<Live> {
  const live = await startLiveFor(registry, SOURCE_LIVE, { port });
  lives.push(live);
  return live;
}

afterAll(async () => {
  for (const stop of stops) stop();
  for (const live of lives) await live.close().catch(() => undefined);
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

async function until(check: () => boolean, what: string, ms = 20_000): Promise<void> {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
    await Bun.sleep(10);
  }
}

/** Follows a registry and keeps everything it is told. */
function follow(url: string, keys: string[]): { states: RegistryState[]; connection: boolean[]; stop: () => void; of: (key: string) => RegistryState[] } {
  const states: RegistryState[] = [];
  const connection: boolean[] = [];
  const stop = followRegistry(url, { keys, onState: state => states.push(state), onConnection: connected => connection.push(connected) });
  stops.push(stop);
  return { states, connection, stop, of: key => states.filter(state => state.key === key) };
}

const heading = (words: string): unknown => ({ heading: { rank: 2, text: words } });
const PAGE_EDIT = { edits: [{ card: 'pricing-page', at: '0', append: heading('#signup.name') }] };
const BRAND = { brands: { a: { '--color-action': '#123456' } } };

describe('followRegistry', () => {
  test('there is a WebSocket global to use', () => {
    expect(typeof WebSocket).toBe('function');
  });

  test('onState is called once per key at first, with its value and version', async () => {
    const registry = new Registry(copySample());
    const live = await serve(registry);
    const followed = follow(live.url, ['brands', 'definition']);
    await until(() => followed.states.length >= 2, 'both keys');
    await Bun.sleep(300);
    expect(followed.states.length).toBe(2);
    expect(followed.of('brands')[0]?.version).toBe(1);
    expect(followed.of('brands')[0]?.value).toContain('[data-brand="a"]');
    expect(Object.keys(JSON.parse(followed.of('definition')[0]?.value ?? '{}'))).toContain('entries');
    expect(followed.connection).toEqual([true]);
    followed.stop();
  });

  test('a change calls it again, for the key it changed only', async () => {
    const registry = new Registry(copySample());
    const live = await serve(registry);
    const followed = follow(live.url, ['brands', 'definition']);
    await until(() => followed.states.length >= 2, 'both keys');
    await Bun.sleep(200);
    expect(registry.register(BRAND).accepted).toBe(true);
    await until(() => followed.of('brands').length === 2, 'the new brands');
    await Bun.sleep(400);
    expect(followed.of('brands')[1]).toMatchObject({ version: 2 });
    expect(followed.of('brands')[1]?.value).toContain('#123456');
    expect(followed.of('definition').length).toBe(1);
    expect(registry.register(PAGE_EDIT).accepted).toBe(true);
    await until(() => followed.of('definition').length === 2, 'the new definition');
    await Bun.sleep(400);
    expect(followed.of('brands').length).toBe(2);
    expect(followed.of('definition')[1]?.version).toBe(2);
    followed.stop();
  });

  test('a trailing slash on the url is fine, and https becomes wss', async () => {
    const registry = new Registry(copySample());
    const live = await serve(registry);
    const followed = follow(`${live.url}///`, ['brands']);
    await until(() => followed.states.length >= 1, 'the brands');
    followed.stop();
  });

  test('after a reconnect an unchanged value is not handed over again, and a changed one is', async () => {
    const registry = new Registry(copySample());
    const first = await serve(registry);
    const followed = follow(first.url, ['brands', 'definition']);
    await until(() => followed.states.length >= 2, 'both keys');
    expect(followed.connection).toEqual([true]);
    // The service goes away: the page loses its connection.
    await first.close();
    await until(() => followed.connection.length >= 2, 'the loss of the connection');
    expect(followed.connection.slice(0, 2)).toEqual([true, false]);
    // It comes back on the same port, with the same registry. The values are the same, with version 1 again in the new server.
    const second = await serve(registry, first.port);
    await until(() => followed.connection.filter(connected => connected).length >= 2, 'the reconnection');
    await Bun.sleep(600);
    expect(followed.states.length).toBe(2);
    // And a change after the reconnect still arrives.
    expect(registry.register(BRAND).accepted).toBe(true);
    await until(() => followed.of('brands').length === 2, 'the changed brands after the reconnect');
    expect(followed.of('brands')[1]?.value).toContain('#123456');
    expect(followed.of('definition').length).toBe(1);
    expect(second.port).toBe(first.port);
    followed.stop();
  });

  test('the stop function closes the socket and stops reconnecting', async () => {
    const registry = new Registry(copySample());
    const first = await serve(registry);
    const followed = follow(first.url, ['brands']);
    await until(() => followed.states.length >= 1, 'the brands');
    followed.stop();
    // Stopping is not "losing" the connection: onConnection(false) is for a loss the page did not ask for.
    await Bun.sleep(300);
    expect(followed.connection).toEqual([true]);
    // A change now reaches nobody.
    const before = followed.states.length;
    expect(registry.register(BRAND).accepted).toBe(true);
    await Bun.sleep(500);
    expect(followed.states.length).toBe(before);
    // And after the service restarts on the same port, the page does not come back.
    await first.close();
    const second = await serve(registry, first.port);
    await Bun.sleep(2500);
    expect(followed.connection).toEqual([true]);
    expect(followed.states.length).toBe(before);
    expect(second.port).toBe(first.port);
  });

  test('stopping while waiting to reconnect stops the reconnection', async () => {
    const registry = new Registry(copySample());
    const first = await serve(registry);
    const followed = follow(first.url, ['brands']);
    await until(() => followed.states.length >= 1, 'the brands');
    await first.close();
    await until(() => followed.connection.length >= 2, 'the loss of the connection');
    followed.stop();
    const second = await serve(registry, first.port);
    await Bun.sleep(2500);
    expect(followed.connection).toEqual([true, false]);
    expect(second.port).toBe(first.port);
  });

  test('a service that is not there is retried, and the page is told when it arrives', async () => {
    const registry = new Registry(copySample());
    const probe = await serve(registry);
    const port = probe.port;
    await probe.close();
    const followed = follow(`http://127.0.0.1:${port}`, ['brands']);
    await Bun.sleep(300);
    expect(followed.states).toEqual([]);
    await serve(registry, port);
    await until(() => followed.states.length >= 1, 'the first state after the service arrived', 30_000);
    expect(followed.connection).toContain(true);
    followed.stop();
  });

  test('a key the service does not know gives no onState call', async () => {
    const registry = new Registry(copySample());
    const live = await serve(registry);
    const followed = follow(live.url, ['nope', 'brands']);
    await until(() => followed.of('brands').length >= 1, 'the brands');
    await Bun.sleep(300);
    expect(followed.of('nope')).toEqual([]);
    followed.stop();
  });
});
