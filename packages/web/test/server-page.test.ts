/**
 * `page.js` in docs/server-rendering.md, run as it is written, against a stand-in registry: what a page a server drew
 * does to take it over and follow.
 */
import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { piecesOf } from '../../definition/src/index.ts';
import { createContractLayer } from '../src/contract/layer.ts';
import type { ContractLayer } from '../src/contract/layer.ts';
import { followDefinition } from '../src/follow-definition.ts';
import type { FollowDefinitionOptions } from '../src/follow-definition.ts';
import { standInRegistry } from './stand-in-registry.ts';
import type { StandIn } from './stand-in-registry.ts';

type Fields = Record<string, unknown>;

const doc = readFileSync(join(import.meta.dir, '..', '..', '..', 'docs', 'server-rendering.md'), 'utf8');
const code = /```js\n\/\/ page\.js\n([^]*?)```/.exec(doc)?.[1] ?? '';

const web = (hello: string): Fields => ({
  manifest: { name: 'shop', languages: ['en'] },
  entries: { 'account-page': { name: 'account-page', level: 'page' } },
  words: { en: { hello } },
  content: {},
  contract: { calls: {}, actions: {}, state: {} },
  plan: { owners: {}, names: {}, always: [], pages: {} },
  helpers: {},
  fonts: { base: '', preload: {} },
});
const built = (): Fields => ({ ...web('Hello'), index: { pieces: Object.fromEntries(Object.entries(piecesOf(web('Hello'))).map(([name, piece]) => [name, piece.hash])) } });

const stops: (() => void)[] = [];
const registries: StandIn[] = [];
let errors: ReturnType<typeof spyOn<Console, 'error'>>;
beforeEach(() => {
  errors = spyOn(console, 'error');
});
afterEach(() => {
  expect(errors.mock.calls).toEqual([]);
  errors.mockRestore();
  for (const stop of stops.splice(0)) stop();
  for (const registry of registries.splice(0)) registry.stop();
});

/** Runs the guide's code with the runtime's real layer and follower, and a page that records what was drawn. */
async function run(registry: StandIn | undefined) {
  const drawn: unknown[] = [];
  const entered: string[] = [];
  const timers: (() => void)[] = [];
  const elements: Record<string, { textContent: string; firstElementChild: object }> = {
    options: { textContent: JSON.stringify({ page: 'account-page', language: 'en' }), firstElementChild: {} },
    page: { textContent: '', firstElementChild: {} },
    brands: { textContent: '', firstElementChild: {} },
  };
  const ir = {
    useDefinition: () => undefined,
    createContractLayer: (options: Parameters<typeof createContractLayer>[0]): ContractLayer => {
      const layer = createContractLayer({ ...options, keepAs: 'server-page' });
      stops.push(() => layer.close());
      return { ...layer, enter: page => (entered.push(page), layer.enter(page)) };
    },
    drawPage: (_target: object, options: { definition: { words: { en: { hello: string } } } }) => {
      drawn.push(options.definition.words.en.hello);
      return { update: () => undefined };
    },
    followDefinition: (_url: string, options: FollowDefinitionOptions) => {
      const following = followDefinition(registry?.url ?? 'http://localhost:9', { ...options, keeper: { getItem: () => null, setItem: () => undefined }, drawable: () => undefined });
      stops.push(following);
      return following;
    },
  };
  const AsyncFunction = (async () => undefined).constructor as new (...names: string[]) => (...given: unknown[]) => Promise<void>;
  const body = code.replace(/^import .*$/m, '');
  await new AsyncFunction('ir', 'document', 'fetch', 'setTimeout', body)(
    ir,
    // The guide asks by element name and id, such as `script[id="options"]`.
    { querySelector: (selector: string) => elements[/\[id="([^"]+)"\]/.exec(selector)?.[1] ?? ''] },
    async () => ({ json: async () => built() }),
    (then: () => void) => void timers.push(then),
  );
  return { drawn, entered, wait: () => timers.forEach(timer => timer()) };
}

async function until(check: () => boolean): Promise<void> {
  const end = Date.now() + 3_000;
  while (!check()) {
    if (Date.now() > end) throw new Error('Timed out');
    await Bun.sleep(5);
  }
}

function registryWith(hello: string): StandIn {
  const registry = standInRegistry();
  registries.push(registry);
  registry.serve(web(hello));
  return registry;
}

describe('page.js in docs/server-rendering.md', () => {
  test('a registry that holds what was built: the page is taken over without waiting, once', async () => {
    const page = await run(registryWith('Hello'));
    await until(() => page.drawn.length === 1);
    page.wait();
    expect(page.drawn).toEqual(['Hello']);
    expect(page.entered).toEqual(['account-page']);
  });

  test('a newer registry: the newer definition is what is drawn, never the built one first', async () => {
    const page = await run(registryWith('Kia ora'));
    await until(() => page.drawn.length === 1);
    page.wait();
    expect(page.drawn).toEqual(['Kia ora']);
  });

  test('no registry: the built definition is drawn after the wait', async () => {
    const page = await run(undefined);
    expect(page.drawn).toEqual([]);
    page.wait();
    expect(page.drawn).toEqual(['Hello']);
  });
});
