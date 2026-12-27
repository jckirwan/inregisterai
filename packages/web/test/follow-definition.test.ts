import { afterEach, describe, expect, spyOn, test } from 'bun:test';
import { piecesOf } from '../../definition/src/index.ts';
import type { WebDefinition } from '../src/definition.ts';
import { followDefinition } from '../src/follow-definition.ts';
import type { FollowDefinitionOptions, LiveApp } from '../src/follow-definition.ts';
import { followRegistry } from '../src/follow.ts';
import { keptKey } from '../src/last-good.ts';
import { standInRegistry } from './stand-in-registry.ts';
import type { StandIn } from './stand-in-registry.ts';

type Fields = Record<string, unknown>;

/** A small web definition: an atom, some blocks, a page, words and a contract. */
function web(options: { words?: Fields; blocks?: Fields; contract?: Fields; font?: string } = {}): Fields {
  return {
    manifest: { name: 'shop', languages: ['en'] },
    entries: {
      button: { name: 'button', level: 'atom' },
      ...(options.blocks ?? { hero: { name: 'hero', level: 'block', purpose: 'one' } }),
      home: { name: 'home', level: 'page' },
    },
    words: { en: options.words ?? { hello: 'Hello' } },
    content: {},
    contract: options.contract ?? { calls: {}, actions: {}, state: {} },
    plan: { owners: {}, names: {}, always: [], pages: {} },
    helpers: {},
    fonts: { base: options.font ?? '', preload: {} },
  };
}

/** The same definition as a site imports it: with the hashes `generate` writes. */
const built = (definition: Fields = web()): WebDefinition =>
  ({ note: 'generated', ...definition, index: { pieces: Object.fromEntries(Object.entries(piecesOf(definition)).map(([name, piece]) => [name, piece.hash])) } }) as unknown as WebDefinition;

const blocks = (count: number, purpose: string): Fields => Object.fromEntries(Array.from({ length: count }, (_, at) => [`block-${at}`, { name: `block-${at}`, level: 'block', purpose }]));

const stops: (() => void)[] = [];
const registries: StandIn[] = [];
afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  for (const registry of registries.splice(0)) registry.stop();
});

async function until(check: () => boolean, what: string, ms = 5_000): Promise<void> {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
    await Bun.sleep(5);
  }
}
/** Long enough for a message on this machine to have arrived, for showing that nothing came. */
const settle = (): Promise<unknown> => Bun.sleep(100);

function standIn(definition: Fields, options?: { salt?: string; index?: boolean }): StandIn {
  const registry = standInRegistry();
  registries.push(registry);
  registry.serve(definition, options);
  return registry;
}

function keeperOf(start: Record<string, string> = {}): { values: Record<string, string>; getItem: (key: string) => string | null; setItem: (key: string, value: string) => void } {
  const values = { ...start };
  return { values, getItem: key => values[key] ?? null, setItem: (key, value) => void (values[key] = value) };
}

/** Follows a registry as a site built from `from` would, and keeps what it is told. */
function follow(registry: StandIn, from: WebDefinition = built(), more: Partial<FollowDefinitionOptions> = {}) {
  const drawn: WebDefinition[] = [];
  const apps: LiveApp[] = [];
  const order: string[] = [];
  const other: string[] = [];
  const keeper = keeperOf();
  const following = followDefinition(registry.url, {
    built: from,
    onDefinition: definition => {
      drawn.push(definition);
      order.push('definition');
    },
    onApp: app => {
      apps.push(app);
      order.push('app');
    },
    onState: state => other.push(state.key),
    keeper,
    drawable: () => undefined,
    ...more,
  });
  stops.push(following);
  return { drawn, apps, order, other, keeper, following };
}

const words = (definition: WebDefinition | undefined): unknown => (definition?.words as Record<string, Fields> | undefined)?.['en']?.['hello'];
const pieceAsks = (registry: StandIn): string[] => registry.asked.filter(key => key.startsWith('def:'));

describe('followRegistry and a key that is not there', () => {
  test('its caller is told, and the key can be followed again', async () => {
    const registry = standIn(web());
    const gone: string[] = [];
    const states: string[] = [];
    const following = followRegistry(registry.url, { keys: ['nothing', 'plan'], onState: state => states.push(state.key), onMissing: key => gone.push(key) });
    stops.push(following);
    await until(() => gone.length === 1 && states.includes('plan'), 'the missing key');
    expect(gone).toEqual(['nothing']);
    registry.set('nothing', 'here now');
    following.unsubscribe(['nothing']);
    following.subscribe(['nothing']);
    await until(() => states.includes('nothing'), 'the key');
  });

  test('a changed: key is never called missing, since its errors are limits too', async () => {
    const registry = standIn(web());
    const gone: string[] = [];
    stops.push(followRegistry(registry.url, { keys: ['changed:x.list', 'nothing'], onState: () => undefined, onMissing: key => gone.push(key) }));
    await until(() => gone.length > 0, 'the missing key');
    await settle();
    expect(gone).toEqual(['nothing']);
  });

  test('reconnect opens a new connection in place of the old one', async () => {
    const registry = standIn(web());
    const connection: boolean[] = [];
    const following = followRegistry(registry.url, { keys: ['plan'], onState: () => undefined, onConnection: connected => connection.push(connected) });
    stops.push(following);
    await until(() => connection.length === 1, 'the first connection');
    following.reconnect();
    await until(() => connection.length === 3, 'the second connection');
    expect(connection).toEqual([true, false, true]);
    await settle();
    expect(registry.opened()).toBe(2);
  });
});

describe('followDefinition', () => {
  test('a load with nothing changed asks for the index and brands, and draws nothing again', async () => {
    const registry = standIn(web());
    registry.set('brands', ':root {}');
    const site = follow(registry);
    await until(() => site.apps.length === 1 && site.other.includes('brands'), 'the index and brands');
    await settle();
    // This registry has no index of the brands' parts (0135), so the whole sheet is followed, as before.
    expect(registry.asked).toEqual(['index', 'brands:index', 'brands']);
    expect(site.drawn).toEqual([]);
    // The salt is the registry's, so the plan is handed over with it.
    expect(site.apps[0]?.plan.salt).toBe('salt-1');
    expect(site.keeper.values).toEqual({});
  });

  test('one changed word fetches one piece, draws once and keeps the whole with its index', async () => {
    const registry = standIn(web());
    const site = follow(registry);
    await until(() => site.apps.length === 1, 'the index');
    registry.serve(web({ words: { hello: 'Kia ora' } }));
    await until(() => site.drawn.length === 1, 'the new word');
    await settle();
    expect(pieceAsks(registry)).toEqual(['def:words:en']);
    expect(words(site.drawn[0])).toBe('Kia ora');
    expect(site.apps.length).toBe(1);
    const kept = JSON.parse(site.keeper.values[keptKey(registry.url, 'shop')] ?? '{}') as WebDefinition;
    expect(words(kept)).toBe('Kia ora');
    expect(kept.index?.pieces['words:en']).toBe(piecesOf(web({ words: { hello: 'Kia ora' } }))['words:en']?.hash);
    // The piece's key is let go: a later change to it comes through the index.
    registry.serve(web({ words: { hello: 'Talofa' } }));
    await until(() => site.drawn.length === 2, 'the next word');
    expect(pieceAsks(registry)).toEqual(['def:words:en', 'def:words:en']);
  });

  test('a build and a registry of which one still sends what a card says for its readers get in step, either way (0143)', async () => {
    const light = web({ blocks: { hero: { name: 'hero', level: 'block' } } });
    for (const [from, to] of [[web(), light], [light, web()]] as const) {
      const registry = standIn(to);
      const site = follow(registry, built(from));
      await until(() => site.drawn.length === 1, 'the registry\'s form');
      expect(pieceAsks(registry)).toEqual(['def:block:hero']);
      // The next load starts from the copy it kept, so nothing is fetched or drawn again.
      const kept = JSON.parse(site.keeper.values[keptKey(registry.url, 'shop')] ?? '{}') as WebDefinition;
      expect(kept.index?.pieces).toEqual(built(to).index?.pieces as never);
      const again = follow(registry, built(from), { keeper: keeperOf(site.keeper.values) });
      await until(() => again.apps.length > 0, 'the index');
      await settle();
      expect(pieceAsks(registry)).toEqual(['def:block:hero']);
    }
  });

  test('app state is applied first, in the same turn as the definition', async () => {
    const registry = standIn(web());
    const site = follow(registry);
    await until(() => site.apps.length === 1, 'the index');
    site.order.length = 0;
    const contract = { calls: {}, actions: {}, state: { cart: { purpose: 'p', shape: { type: 'number' }, initial: 0 } } };
    registry.serve(web({ contract, words: { hello: 'Kia ora' } }));
    await until(() => site.drawn.length === 1, 'the change');
    expect(site.order).toEqual(['app', 'definition']);
    expect(site.apps.at(-1)?.contract.state).toEqual(contract.state as never);
  });

  test('a piece out of step with the index is held, never drawn, until the two agree', async () => {
    const registry = standIn(web());
    const site = follow(registry);
    await until(() => site.apps.length === 1, 'the index');
    registry.hold();
    registry.serve(web({ words: { hello: 'two' } }));
    // The index says `two`, and the piece already says `three`.
    registry.set('def:words:en', JSON.stringify(piecesOf(web({ words: { hello: 'three' } }))['words:en']));
    registry.release(['index', 'def:words:en']);
    await settle();
    expect(site.drawn).toEqual([]);
    registry.serve(web({ words: { hello: 'three' } }));
    registry.release();
    await until(() => site.drawn.length === 1, 'the settled set');
    expect(words(site.drawn[0])).toBe('three');
  });

  test('a newer index part way starts again and keeps the pieces that already match', async () => {
    const registry = standIn(web());
    registry.silent.add('def:words:en');
    const site = follow(registry);
    await until(() => site.apps.length === 1, 'the index');
    const hero = { hero: { name: 'hero', level: 'block', purpose: 'two' } };
    registry.serve(web({ blocks: hero, words: { hello: 'two' } }));
    await until(() => pieceAsks(registry).length === 2, 'both asks');
    await settle();
    expect(site.drawn).toEqual([]);
    registry.serve(web({ blocks: hero, words: { hello: 'three' } }));
    registry.silent.delete('def:words:en');
    registry.release(['def:words:en']);
    await until(() => site.drawn.length === 1, 'the newer set');
    expect(words(site.drawn[0])).toBe('three');
    expect(pieceAsks(registry).filter(key => key === 'def:block:hero')).toHaveLength(1);
  });

  test('a set not complete in time says one line, keeps what is drawn and connects again', async () => {
    const warned = spyOn(console, 'warn').mockImplementation(() => undefined);
    const registry = standIn(web());
    registry.silent.add('def:words:en');
    const site = follow(registry, built(), { wait: 150 });
    await until(() => site.apps.length === 1, 'the index');
    registry.serve(web({ words: { hello: 'late' } }));
    await until(() => registry.opened() === 3, 'two more connections', 8_000);
    expect(site.drawn).toEqual([]);
    expect(warned.mock.calls.filter(call => String(call[0]).includes('not complete'))).toHaveLength(1);
    registry.silent.delete('def:words:en');
    await until(() => site.drawn.length === 1, 'the set after all', 8_000);
    expect(words(site.drawn[0])).toBe('late');
    warned.mockRestore();
  });

  test('at most 60 pieces are asked for at a time, within 64 keys a connection', async () => {
    const registry = standIn(web({ blocks: blocks(150, 'one') }));
    registry.serve(web({ blocks: blocks(150, 'two') }));
    const site = follow(registry, built(web({ blocks: blocks(150, 'one') })));
    await until(() => site.drawn.length === 1, 'every piece');
    expect(registry.most.pieces).toBe(60);
    expect(pieceAsks(registry)).toHaveLength(150);
    expect(site.drawn).toHaveLength(1);
  });

  test('the keys a site follows for itself leave room under 64', async () => {
    const registry = standIn(web({ blocks: blocks(150, 'one') }));
    registry.serve(web({ blocks: blocks(150, 'two') }));
    const mine = Array.from({ length: 20 }, (_, at) => `changed:x.list:${at}`);
    for (const key of mine) registry.set(key, '1');
    registry.set('brands', ':root {}');
    for (const name of pieceNames(web({ blocks: blocks(150, 'one') }))) registry.silent.add(name);
    const site = follow(registry, built(web({ blocks: blocks(150, 'one') })));
    await until(() => pieceAsks(registry).length === 60, 'a full batch');
    site.following.subscribe(mine);
    await until(() => registry.asked.includes('changed:x.list:19'), 'the site\'s own keys');
    await settle();
    expect(registry.most.keys).toBe(64);
  });

  test('a piece the index no longer lists is taken out', async () => {
    const two = { hero: { name: 'hero', level: 'block' }, footer: { name: 'footer', level: 'block' } };
    const registry = standIn(web({ blocks: two }));
    const site = follow(registry, built(web({ blocks: two })));
    await until(() => site.apps.length === 1, 'the index');
    registry.serve(web({ blocks: { hero: two.hero } }));
    await until(() => site.drawn.length === 1, 'the smaller set');
    expect(Object.keys(site.drawn[0]?.entries ?? {}).sort()).toEqual(['button', 'hero', 'home']);
    expect(pieceAsks(registry)).toEqual([]);
  });

  test('a set that cannot be drawn is dropped with one line, not kept, and the next index is tried', async () => {
    const errors = spyOn(console, 'error').mockImplementation(() => undefined);
    const registry = standIn(web());
    const site = follow(registry, built(), { drawable: value => (words(value as WebDefinition) === 'bad' ? 'it says bad' : undefined) });
    await until(() => site.apps.length === 1, 'the index');
    registry.serve(web({ words: { hello: 'bad' } }));
    await until(() => errors.mock.calls.length === 1, 'the line');
    expect(String(errors.mock.calls[0]?.[0])).toContain('it says bad');
    expect(site.drawn).toEqual([]);
    expect(site.keeper.values).toEqual({});
    registry.serve(web({ words: { hello: 'good' } }));
    await until(() => site.drawn.length === 1, 'the good set');
    expect(errors.mock.calls).toHaveLength(1);
    errors.mockRestore();
  });

  test('a set that throws while drawing gives way to the one before, and is not kept', async () => {
    const errors = spyOn(console, 'error').mockImplementation(() => undefined);
    const registry = standIn(web());
    const seen: unknown[] = [];
    const site = follow(registry, built(), {
      onDefinition: definition => {
        seen.push(words(definition));
        if (words(definition) === 'throws') throw new Error('boom');
      },
    });
    await until(() => site.apps.length === 1, 'the index');
    registry.serve(web({ words: { hello: 'throws' } }));
    await until(() => seen.length === 2, 'the one before');
    expect(seen).toEqual(['throws', 'Hello']);
    expect(site.keeper.values).toEqual({});
    errors.mockRestore();
  });

  test('it starts from the kept copy when that matches more pieces than the build', async () => {
    const later = web({ words: { hello: 'kept' }, blocks: { hero: { name: 'hero', level: 'block', purpose: 'kept' } } });
    const registry = standIn(later);
    const keeper = keeperOf({ [keptKey(registry.url, 'shop')]: JSON.stringify(built(later)) });
    const site = follow(registry, built(), { keeper });
    await until(() => site.drawn.length === 1, 'the kept copy');
    await settle();
    expect(words(site.drawn[0])).toBe('kept');
    expect(pieceAsks(registry)).toEqual([]);
  });

  test('with the registry down, it draws the kept copy', async () => {
    const registry = standInRegistry();
    registry.stop();
    const keeper = keeperOf({ [keptKey(registry.url, 'shop')]: JSON.stringify(built(web({ words: { hello: 'kept' } }))) });
    const site = follow(registry, built(), { keeper });
    await until(() => site.drawn.length === 1, 'the kept copy');
    expect(words(site.drawn[0])).toBe('kept');
  });

  test('a registry with no index is followed by its definition and plan', async () => {
    const registry = standIn(web(), { index: false });
    const site = follow(registry);
    await until(() => registry.asked.includes('definition') && site.apps.length > 0, 'the whole definition');
    await settle();
    expect(site.drawn).toEqual([]);
    registry.serve(web({ words: { hello: 'whole' } }), { index: false });
    await until(() => site.drawn.length === 1, 'the change');
    expect(words(site.drawn[0])).toBe('whole');
    expect(words(JSON.parse(site.keeper.values[keptKey(registry.url, 'shop')] ?? '{}') as WebDefinition)).toBe('whole');
    expect(site.apps.at(-1)?.plan.salt).toBe('salt-1');
    expect(pieceAsks(registry)).toEqual([]);
  });

  test('a registry that gains an index is followed by it', async () => {
    const registry = standIn(web(), { index: false });
    const site = follow(registry);
    await until(() => registry.asked.includes('definition'), 'the whole definition');
    registry.serve(web({ words: { hello: 'new' } }));
    registry.drop();
    await until(() => words(site.drawn.at(-1)) === 'new' && pieceAsks(registry).length > 0, 'the pieces', 8_000);
  });

  test('a build with no index follows the definition and never asks for an index', async () => {
    const registry = standIn(web({ words: { hello: 'live' } }));
    const site = follow(registry, { note: 'generated', ...web() } as unknown as WebDefinition);
    await until(() => site.drawn.length === 1, 'the definition');
    expect(words(site.drawn[0])).toBe('live');
    expect(registry.asked).not.toContain('index');
    expect(pieceAsks(registry)).toEqual([]);
  });

  test('a site that asks for app alone takes def:app and nothing else of the definition', async () => {
    const registry = standIn(web());
    const site = follow(registry, built(), { only: 'app' });
    await until(() => site.apps.length === 1, 'the index');
    const contract = { calls: {}, actions: {}, state: { cart: { purpose: 'p', shape: { type: 'number' }, initial: 0 } } };
    registry.serve(web({ contract, words: { hello: 'two' } }));
    await until(() => site.apps.length === 2, 'the slice');
    await settle();
    expect(site.apps[1]?.contract.state).toEqual(contract.state as never);
    expect(site.drawn).toEqual([]);
    expect(registry.asked).toEqual(['index', 'def:app']);
  });

  test('it follows a project with a one-time code, on one socket', async () => {
    const registry = standIn(web({ words: { hello: 'live' } }));
    const site = follow(registry, built(), { ticket: async () => 'code-1' });
    await until(() => site.drawn.length === 1, 'the change');
    await settle();
    expect(registry.opened()).toBe(1);
    expect(registry.addresses[0]).toContain('ticket=code-1');
  });
});

function pieceNames(definition: Fields): string[] {
  return Object.keys(piecesOf(definition)).map(name => `def:${name}`);
}

describe('onInStep: a site that waits to draw until it knows what the registry has', () => {
  const watch = (registry: StandIn, from?: WebDefinition) => {
    let inStep = 0;
    const site = follow(registry, from, { onInStep: () => (inStep += 1) });
    return { ...site, inStep: () => inStep };
  };

  test('is told once when the registry has what was built, and nothing is drawn again', async () => {
    const registry = standIn(web());
    const site = watch(registry);
    await until(() => site.inStep() === 1, 'the index to be compared');
    registry.drop();
    await until(() => registry.opened() === 2, 'the site to connect again');
    await settle();
    expect(site.inStep()).toBe(1);
    expect(site.drawn).toEqual([]);
  });

  test('is not told when the registry differs: onDefinition says it instead, then and later', async () => {
    const registry = standIn(web({ words: { hello: 'Kia ora' } }));
    const site = watch(registry);
    await until(() => site.drawn.length === 1, 'the newer definition');
    registry.serve(web({ words: { hello: 'Talofa' } }));
    await until(() => site.drawn.length === 2, 'the next one');
    expect(site.inStep()).toBe(0);
  });

  test('a registry with no index says the same of the whole definition', async () => {
    const same = built();
    const registry = standInRegistry();
    registries.push(registry);
    const { note: _note, index: _index, ...sent } = same as unknown as Fields;
    registry.serve(sent, { index: false });
    const site = watch(registry, same);
    await until(() => site.inStep() === 1, 'the whole definition to be compared');
    expect(site.drawn).toEqual([]);
  });
});
