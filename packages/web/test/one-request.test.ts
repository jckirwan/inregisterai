/**
 * One question has at most one request on its way, and a primed answer is an answer (record 0148).
 * Each way a second request could start is held here.
 */
import { afterEach, describe, expect, spyOn, test } from 'bun:test';
import type { Action, Api, Call, StateSlice } from '@inregister/definition';
import { changedKey, entryHash } from '@inregister/definition/plan';
import { createCache, FOLLOW_SHARE, LIVE_LINGER, stableText } from '../src/contract/cache.ts';
import { followData } from '../src/contract/follow-data.ts';
import type { FollowedItem } from '../src/contract/follow-data.ts';
import { createContractLayer } from '../src/contract/layer.ts';
import type { ContractLayer, ContractLayerOptions } from '../src/contract/layer.ts';
import type { LiveSink } from '../src/contract/live.ts';

const list = { type: 'object', properties: { items: { type: 'array' } }, required: ['items'] };
const CALLS = {
  'books.list': { purpose: 'x', backend: { method: 'GET', path: '/books' }, returns: list, fresh: 60 },
  'films.list': { purpose: 'x', backend: { method: 'GET', path: '/films' }, returns: list, fresh: 60 },
  'team.list': { purpose: 'x', backend: { method: 'GET', path: '/team' }, returns: list, changes: { by: ['teamId'] } },
  'books.add': { purpose: 'x', backend: { method: 'POST', path: '/books' }, returns: { type: 'object' } },
} as unknown as Record<string, Call>;

const wait = (ms = 0): Promise<void> => new Promise(done => setTimeout(done, ms));

/** A backend that takes a moment, counts each question, and says when two requests for one question are out at once. */
function backend() {
  const asked: string[] = [];
  const out = new Map<string, number>();
  const together: string[] = [];
  return {
    asked,
    together,
    times: (question: string): number => asked.filter(one => one === question).length,
    async call(name: string, input?: unknown): Promise<unknown> {
      const question = `${name} ${stableText(input ?? {})}`;
      asked.push(question);
      const now = (out.get(question) ?? 0) + 1;
      out.set(question, now);
      if (now > 1) together.push(question);
      await wait(5);
      out.set(question, now - 1);
      return { items: [] };
    },
  };
}

const layerOf = (client: unknown, more: Partial<ContractLayerOptions> = {}): ContractLayer => createContractLayer({ client: client as never, state: {}, actions: {}, calls: CALLS, keepAs: 'one-request', ...more });
/** Shows data as a page does, `ir-page` and the React adapter alike. */
const show = (layer: ContractLayer, items: Readonly<Record<string, FollowedItem>>) => {
  const followed = followData(layer, { page: 'shelf', items, changed: () => undefined });
  followed.set(layer.state.get());
  const stop = layer.state.subscribe(next => followed.set(next));
  return { followed, stop: () => (stop(), followed.stop()) };
};

describe('one question, one request on its way', () => {
  test('everyone who asks meanwhile joins it: two pages, a read, a refetch', async () => {
    const api = backend();
    const layer = layerOf(api);
    show(layer, { books: { call: 'books.list' } });
    show(layer, { shelf: { call: 'books.list' } });
    layer.query('books.list').refetch();
    await layer.load({ name: 'other', data: { books: { call: 'books.list' } } } as never);
    expect(api.asked).toEqual(['books.list {}']);
    layer.close();
  });

  test('an effect a framework runs twice asks once', async () => {
    const api = backend();
    const layer = layerOf(api);
    show(layer, { books: { call: 'books.list' } }).stop();
    show(layer, { books: { call: 'books.list' } });
    await wait(20);
    expect(api.asked).toHaveLength(1);
    layer.close();
  });

  test('no input, an empty one and one whose fields are not set are the same question', async () => {
    const api = backend();
    const cache = createCache({ calls: () => CALLS, client: api });
    await Promise.all([cache.read('books.list'), cache.read('books.list', {}), cache.read('books.list', { search: undefined })]);
    expect(api.asked).toHaveLength(1);
    // Nothing chosen, said as null, is sent, so it is another question. So is an empty text.
    await Promise.all([cache.read('books.list', { search: null }), cache.read('books.list', { search: '' })]);
    expect(api.asked).toHaveLength(3);
    cache.close();
  });
});

describe('a primed answer is an answer', () => {
  test('a page drawn over primed calls asks nothing, and each call is asked once when marked old', async () => {
    const api = backend();
    const layer = layerOf(api);
    // Primed with no input, and shown by a card that writes an empty one.
    expect(layer.prime('books.list', undefined, { items: [] })).toBe(true);
    expect(layer.prime('films.list', undefined, { items: [] })).toBe(true);
    const { followed } = show(layer, { books: { call: 'books.list', input: {} }, films: { call: 'films.list' } });
    expect(followed.status).toEqual({ books: 'ready', films: 'ready' });
    await wait(20);
    expect(api.asked).toEqual([]);
    layer.invalidate(['books.list', 'films.list']);
    await wait(20);
    expect(api.asked).toEqual(['books.list {}', 'films.list {}']);
    layer.close();
  });

  test('marked old before the page is drawn, it is asked once, by the drawing', async () => {
    const api = backend();
    const layer = layerOf(api);
    layer.prime('books.list', undefined, { items: [] });
    layer.invalidate(['books.list']);
    show(layer, { books: { call: 'books.list' } });
    await wait(20);
    expect(api.asked).toHaveLength(1);
    layer.close();
  });
});

describe('marked old while a request is on its way', () => {
  test('one more follows it, however often it is said, and never beside it', async () => {
    const api = backend();
    const layer = layerOf(api);
    show(layer, { books: { call: 'books.list' } });
    for (let turn = 0; turn < 3; turn += 1) layer.invalidate(['books.list']);
    await wait(30);
    expect(api.asked).toHaveLength(2);
    expect(api.together).toEqual([]);
    layer.close();
  });

  const state = { shelf: { purpose: 'x', shape: { type: 'object', properties: { search: { type: 'string' } } }, initial: { search: '' }, keep: 'page' } } as unknown as Record<string, StateSlice>;
  const books: Readonly<Record<string, FollowedItem>> = { books: { call: 'books.list', input: { search: { $bind: 'state.shelf.search' } } } };
  const found = 'books.list {"search":"sea"}';

  for (const call of [undefined, 'books.add'])
    test(`an action that ${call === undefined ? 'changes' : 'makes a call and changes'} the question and marks the call old asks the new question once`, async () => {
      const api = backend();
      const actions = { 'shelf.find': { purpose: 'x', ...(call === undefined ? {} : { call }), sets: { 'shelf.search': { $bind: 'args.search' } }, invalidates: ['books.list'] } } as unknown as Record<string, Action>;
      const layer = layerOf(api, { state, actions });
      show(layer, books);
      await wait(20);
      await layer.run({ action: 'shelf.find', args: { search: 'sea' } });
      await wait(30);
      expect(api.times(found)).toBe(1);
      layer.close();
    });

  test('an action it runs that only changes state does not ask again for the same change', async () => {
    const api = backend();
    const actions = {
      'shelf.add': { purpose: 'x', call: 'books.add', invalidates: ['books.list'], runs: [{ action: 'shelf.clear' }] },
      'shelf.clear': { purpose: 'x', sets: { 'shelf.search': '' }, invalidates: ['books.list'] },
    } as unknown as Record<string, Action>;
    const layer = layerOf(api, { state, actions });
    show(layer, books);
    await wait(20);
    await layer.run({ action: 'shelf.add', args: {} });
    await wait(30);
    expect(api.times('books.list {"search":""}')).toBe(2);
    layer.close();
  });

  test('a request from before the action is not taken for its answer', async () => {
    const api = backend();
    const actions = { 'shelf.add': { purpose: 'x', invalidates: ['books.list'] } } as unknown as Record<string, Action>;
    const layer = layerOf(api, { state, actions });
    show(layer, books);
    await layer.run({ action: 'shelf.add', args: {} });
    await wait(30);
    expect(api.asked).toHaveLength(2);
    expect(api.together).toEqual([]);
    layer.close();
  });
});

describe('one change the backend signals', () => {
  /** A site showing more entries of a call than it follows one by one, and the registry's keys for one change. */
  async function crowded(shown = FOLLOW_SHARE + 2) {
    const api = backend();
    const followed = new Map<string, Set<() => void>>();
    const follow = (key: string, onSignal: () => void) => {
      const heard = followed.get(key) ?? new Set();
      followed.set(key, heard.add(onSignal));
      return () => void heard.delete(onSignal);
    };
    const cache = createCache({ calls: () => CALLS, client: api, follow });
    const stops = Array.from({ length: shown }, (_, index) => cache.query('team.list', { teamId: `t-${index}` }).subscribe(() => undefined));
    await wait(30);
    api.asked.length = 0;
    const send = async (...keys: string[]): Promise<void> => {
      for (const key of keys) for (const listener of [...(followed.get(key) ?? [])]) listener();
      await wait(30);
    };
    return { api, cache, stops, send, hash: (index: number) => entryHash('team.list', ['teamId'], { teamId: `t-${index}` }) };
  }

  test('of one entry, on its own key and the key for any, asks that entry once and leaves the others with a key alone', async () => {
    const { api, cache, send, hash } = await crowded();
    await send(changedKey('team.list', await hash(0)), changedKey('team.list', 'any'));
    expect(api.times('team.list {"teamId":"t-0"}')).toBe(1);
    // Those past the share cannot tell whose it was, so each is asked, once.
    expect(api.asked).toHaveLength(3);
    cache.close();
  });

  test('of the whole call, on both its keys, asks every entry once', async () => {
    const { api, cache, send } = await crowded();
    await send(changedKey('team.list'), changedKey('team.list', 'any'));
    expect(api.asked).toHaveLength(FOLLOW_SHARE + 2);
    expect(new Set(api.asked).size).toBe(FOLLOW_SHARE + 2);
    cache.close();
  });
});

describe('an action marks a call old, and the backend signals', () => {
  const actions = { 'team.add': { purpose: 'x', call: 'books.add', invalidates: ['team.list'] } } as unknown as Record<string, Action>;

  /** A page showing one team, a backend whose answer says how many changes it has had, and the way to signal. */
  async function showing() {
    let changes = 0;
    let out = 0;
    let together = 0;
    const answers: number[] = [];
    const heard = new Set<() => void>();
    const layer = layerOf(
      {
        call: async (name: string) => {
          if (name === 'books.add') return { done: (changes += 1) };
          together = Math.max(together, (out += 1));
          const seen = changes;
          await wait(5);
          out -= 1;
          answers.push(seen);
          return { items: [seen] };
        },
      },
      { actions, follow: (_key, onSignal) => (heard.add(onSignal), () => void heard.delete(onSignal)) },
    );
    const { followed } = show(layer, { team: { call: 'team.list', input: { teamId: 't-1' } } });
    await wait(20);
    // The call's own key, one signal, as the registry sends it.
    const signal = (): void => [...heard][0]?.();
    return { layer, followed, answers, signal, together: () => together, elsewhere: () => void (changes += 1) };
  }

  test('of a later change: it is asked again, and the newer answer is what is shown', async () => {
    const { layer, followed, answers, signal, together, elsewhere } = await showing();
    await layer.run({ action: 'team.add', args: {} });
    await wait(20);
    expect(followed.data).toEqual({ team: { items: [1] } });
    elsewhere();
    signal();
    await wait(20);
    expect(answers).toEqual([0, 1, 2]);
    expect(followed.data).toEqual({ team: { items: [2] } });
    expect(together()).toBe(1);
    layer.close();
  });

  test('of a later change while the action\'s own answer is on its way: one more follows it, never beside it', async () => {
    const { layer, followed, answers, signal, together, elsewhere } = await showing();
    await layer.run({ action: 'team.add', args: {} });
    elsewhere();
    signal();
    await wait(30);
    expect(answers).toEqual([0, 1, 2]);
    expect(followed.data).toEqual({ team: { items: [2] } });
    expect(together()).toBe(1);
    layer.close();
  });
});

describe('two contract layers on one page', () => {
  const held = globalThis as { document?: unknown };
  const stack = { subscribe: () => () => undefined } as never;
  const LAYERS = Symbol.for('inregister.contract-layers');
  const made: ContractLayer[] = [];
  const said = (warn: { mock: { calls: unknown[][] } }): string[] => warn.mock.calls.map(([line]) => String(line)).filter(line => line.includes('two contract layers'));
  const onPage = (more: Partial<ContractLayerOptions> = {}): ContractLayer => {
    const layer = layerOf(backend(), { overlays: stack, calls: structuredClone(CALLS), ...more });
    made.push(layer);
    return layer;
  };
  const asks = (layer: ContractLayer) => layer.load({ name: 'shelf', data: { books: { call: 'books.list' } } } as never);
  /** Runs with a page there or not, and gives what was said about two layers. */
  async function hear(page: boolean, work: () => Promise<void>): Promise<string[]> {
    delete (globalThis as Record<symbol, unknown>)[LAYERS];
    if (page) held.document = {};
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      await work();
      return said(warn);
    } finally {
      warn.mockRestore();
    }
  }
  afterEach(() => {
    for (const layer of made.splice(0)) layer.close();
    delete held.document;
    delete (globalThis as Record<symbol, unknown>)[LAYERS];
  });

  test('that both ask are said once, in plain words', async () => {
    const lines = await hear(true, async () => {
      for (const layer of [onPage(), onPage(), onPage()]) await asks(layer);
    });
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('Make one and share it');
  });

  test('are not said when one never asks, was closed, holds another contract or is kept under another name', async () => {
    const lines = await hear(true, async () => {
      // As a framework that runs a setup twice while developing does: one of the two is never used.
      onPage();
      const first = onPage();
      await asks(first);
      first.close();
      await asks(onPage());
      await asks(onPage({ calls: { 'books.list': CALLS['books.list'] as Call } }));
      await asks(onPage({ keepAs: 'another-site' }));
    });
    expect(lines).toEqual([]);
  });

  test('are not said on a server, which makes one for each request', async () => {
    const lines = await hear(false, async () => {
      for (const layer of [onPage(), onPage()]) await asks(layer);
    });
    expect(lines).toEqual([]);
  });
});

describe('a visitor who arrives', () => {
  test('is asked for once, also by one who listens as the status changes', async () => {
    const api = backend();
    const apis = { shop: { purpose: 'x', session: { source: 'visitor-session' } } } as unknown as Record<string, Api>;
    const calls = { 'orders.list': { purpose: 'x', visitor: true, backend: { method: 'GET', path: '/orders', api: 'shop' }, returns: list } } as unknown as Record<string, Call>;
    const layer = layerOf({ call: api.call, session: async () => ({ signedIn: true, subject: 'v-1' }) }, { apis, calls });
    expect(layer.visitor.used).toBe(true);
    let listening = false;
    layer.state.subscribe(() => {
      if (listening || layer.visitor.status() !== 'signed-in') return;
      listening = true;
      layer.query('orders.list').subscribe(() => undefined);
    });
    await wait(40);
    expect(listening).toBe(true);
    expect(api.asked).toHaveLength(1);
    layer.close();
  });
});

describe('a stream whose last listener leaves', () => {
  /** A site with a stream for its books, and what became of each one opened. */
  function streaming(more: Partial<ContractLayerOptions> = {}) {
    const api = backend();
    const log: string[] = [];
    const sinks: LiveSink[] = [];
    const live = { 'books.list': (_input: unknown, sink: LiveSink) => (log.push('open'), sinks.push(sink), () => void log.push('end')) };
    return { api, log, sinks, layer: layerOf(api, { live, ...more }) };
  }
  const books = { books: { call: 'books.list' } };

  for (const [when, pause] of [
    ['the same turn', () => undefined],
    ['the next microtask', () => Promise.resolve()],
    ['the next task', () => wait()],
  ] as const)
    for (const answered of [false, true])
      test(`and comes back in ${when}, ${answered ? 'with the answer there' : 'with the request on its way'}, keeps its stream and asks once`, async () => {
        const { api, log, layer } = streaming();
        const first = show(layer, books);
        if (answered) await wait(20);
        first.stop();
        await pause();
        show(layer, books);
        await wait(LIVE_LINGER + 50);
        expect(api.asked).toEqual(['books.list {}']);
        expect(log).toEqual(['open']);
        layer.close();
        expect(log).toEqual(['open', 'end']);
      });

  test('and does not come back is ended once, and the next one to show it opens another and asks', async () => {
    const { api, log, layer } = streaming();
    show(layer, books).stop();
    expect(log).toEqual(['open']);
    await wait(LIVE_LINGER + 50);
    expect(log).toEqual(['open', 'end']);
    show(layer, books);
    await wait(20);
    expect(log).toEqual(['open', 'end', 'open']);
    expect(api.asked).toHaveLength(2);
    expect(api.together).toEqual([]);
    layer.close();
  });

  test('is kept from the last leaving, not the first', async () => {
    const { log, layer } = streaming();
    show(layer, books).stop();
    await wait(LIVE_LINGER * 0.6);
    show(layer, books).stop();
    await wait(LIVE_LINGER * 0.6);
    expect(log).toEqual(['open']);
    await wait(LIVE_LINGER);
    expect(log).toEqual(['open', 'end']);
    layer.close();
  });

  test('misses nothing said while no one listens: an answer is shown, and a change is asked for once', async () => {
    const { api, sinks, layer } = streaming();
    const first = show(layer, books);
    await wait(20);
    first.stop();
    sinks[0]?.next({ items: ['new'] });
    const second = show(layer, books);
    expect(second.followed.data).toEqual({ books: { items: ['new'] } });
    expect(api.asked).toHaveLength(1);
    second.stop();
    sinks[0]?.changed();
    expect(api.asked).toHaveLength(1);
    show(layer, books);
    await wait(20);
    expect(api.asked).toHaveLength(2);
    layer.close();
  });

  test('is ended at once when the layer closes', () => {
    const { log, layer } = streaming();
    show(layer, books).stop();
    layer.close();
    expect(log).toEqual(['open', 'end']);
  });
});

describe('an action whose call only reads', () => {
  const actions = {
    'books.look': { purpose: 'x', call: 'books.list' },
    'books.refresh': { purpose: 'x', call: 'books.list', invalidates: ['books.list'] },
    'books.add': { purpose: 'x', call: 'books.add' },
    'books.search': { purpose: 'x', call: 'books.find' },
  } as unknown as Record<string, Action>;
  const calls = { ...CALLS, 'books.find': { purpose: 'x', backend: { api: 'graph', reads: true }, returns: list }, 'books.drop': { purpose: 'x', backend: { api: 'graph', reads: false }, returns: { type: 'object' } } } as unknown as Record<string, Call>;
  const run = (layer: ContractLayer, action: string, args = {}, signal?: AbortSignal) => layer.run({ action, args, ...(signal === undefined ? {} : { signal }) });

  test('joins a request a page has on its way, and is given its answer', async () => {
    const api = backend();
    const layer = layerOf(api, { actions });
    show(layer, { books: { call: 'books.list' } });
    expect(await run(layer, 'books.look')).toEqual({ action: 'books.look', status: 'done', result: { items: [] } });
    expect(api.asked).toHaveLength(1);
    layer.close();
  });

  test('is joined by a page, and by another run of it', async () => {
    const api = backend();
    const layer = layerOf(api, { actions });
    const runs = [run(layer, 'books.look'), run(layer, 'books.look')];
    const { followed } = show(layer, { books: { call: 'books.list' } });
    expect((await Promise.all(runs)).map(one => one.status)).toEqual(['done', 'done']);
    expect(followed.status).toEqual({ books: 'ready' });
    expect(api.asked).toHaveLength(1);
    layer.close();
  });

  test('is known by "reads" for a call with no method', async () => {
    const api = backend();
    const layer = layerOf(api, { actions, calls });
    await Promise.all([run(layer, 'books.search', { search: 'sea' }), run(layer, 'books.search', { search: 'sea' }), run(layer, 'books.search', { search: 'sky' })]);
    expect(api.asked).toEqual(['books.find {"search":"sea"}', 'books.find {"search":"sky"}']);
    layer.close();
  });

  test('asks again when its answer is there already: a press is a new question', async () => {
    const api = backend();
    const layer = layerOf(api, { actions });
    show(layer, { books: { call: 'books.list' } });
    await wait(20);
    await run(layer, 'books.look');
    expect(api.asked).toHaveLength(2);
    layer.close();
  });

  for (const shown of [false, true])
    test(`and marks that call old does not ask for the answer it was just given, ${shown ? 'joined to a page' : 'asked by itself'}`, async () => {
      const api = backend();
      const layer = layerOf(api, { actions });
      if (shown) show(layer, { books: { call: 'books.list' } });
      await run(layer, 'books.refresh');
      if (!shown) show(layer, { books: { call: 'books.list' } });
      await wait(30);
      expect(api.asked).toHaveLength(1);
      layer.close();
    });

  for (const shown of [false, true])
    test(`is given the answer after a change, when the call was marked old on its way ${shown ? 'to a page' : 'to no one'}`, async () => {
      let turn = 0;
      const asked: number[] = [];
      const layer = layerOf({ call: async () => { const mine = (turn += 1); asked.push(mine); await wait(5); return { items: [mine] }; } }, { actions });
      const query = layer.query('books.list');
      if (shown) query.subscribe(() => undefined);
      else query.refetch();
      layer.invalidate(['books.list']);
      const runs = await Promise.all([run(layer, 'books.look'), run(layer, 'books.look')]);
      for (const one of runs) expect(one).toEqual({ action: 'books.look', status: 'done', result: { items: [2] } });
      expect(asked).toEqual([1, 2]);
      layer.close();
    });

  test('one that is withdrawn leaves the request to those who share it, and stops one that is its alone', async () => {
    const signals: AbortSignal[] = [];
    const layer = layerOf({ call: async (_name: string, _input: unknown, init: { signal: AbortSignal }) => { signals.push(init.signal); await wait(10); return { items: [] }; } }, { actions });
    const { followed } = show(layer, { books: { call: 'books.list' } });
    const shared = new AbortController();
    const joined = run(layer, 'books.look', {}, shared.signal);
    shared.abort();
    expect((await joined).status).toBe('withdrawn');
    await wait(20);
    expect([signals[0]?.aborted, followed.status]).toEqual([false, { books: 'ready' }]);
    const alone = new AbortController();
    const own = run(layer, 'books.look', { of: 'one' }, alone.signal);
    alone.abort();
    expect((await own).status).toBe('withdrawn');
    expect(signals[1]?.aborted).toBe(true);
    // And the question can be asked again.
    expect((await run(layer, 'books.look', { of: 'one' })).status).toBe('done');
    expect(signals).toHaveLength(3);
    layer.close();
  });

  test('one that fails gives the error the client gave, and the next press asks at once', async () => {
    const refusal = Object.assign(new Error('refused'), { status: 422 });
    let asked = 0;
    const layer = layerOf({ call: async () => { asked += 1; throw refusal; } }, { actions });
    for (const turn of [1, 2]) {
      const outcome = await run(layer, 'books.look');
      expect(outcome.status === 'failed' && outcome.error).toBe(refusal);
      expect(asked).toBe(turn);
    }
    layer.close();
  });

  test('one whose answer is too slow fails, tells the backend to stop, and the next press asks at once', async () => {
    let asked = 0;
    const stopped: boolean[] = [];
    const slow = { 'books.list': { ...CALLS['books.list'], wait: 0.03 } } as unknown as Record<string, Call>;
    const client = {
      call: (_name: string, _input: unknown, options?: { signal?: AbortSignal }) => {
        asked += 1;
        return new Promise((_done, fail) => options?.signal?.addEventListener('abort', () => (stopped.push(true), fail(new Error('stopped')))));
      },
    };
    const layer = layerOf(client, { actions, calls: slow });
    for (const turn of [1, 2]) {
      const outcome = await run(layer, 'books.look');
      expect(outcome.status).toBe('failed');
      expect(asked).toBe(turn);
      expect(stopped).toHaveLength(turn);
    }
    layer.close();
  });

  test('one whose answer does not fit what the call returns fails, the answer is not kept or shown, and the next press asks at once', async () => {
    let asked = 0;
    const secret = 'not for the page';
    const layer = layerOf({ call: async () => ((asked += 1), { wrong: secret }) }, { actions });
    const shown = show(layer, { books: { call: 'books.list' } });
    await wait(10);
    const before = asked;
    const outcome = await run(layer, 'books.look');
    expect(outcome.status).toBe('failed');
    expect(outcome.status === 'failed' && outcome.error.message).not.toContain(secret);
    expect(asked).toBe(before + 1);
    expect(JSON.stringify(layer.query('books.list').get())).not.toContain(secret);
    await run(layer, 'books.look');
    expect(asked).toBe(before + 2);
    shown.stop();
    layer.close();
  });

  test('one that writes joins nothing and is not joined: two writes are two writes', async () => {
    const api = backend();
    const layer = layerOf(api, { actions: { ...actions, 'books.drop': { purpose: 'x', call: 'books.drop' } }, calls });
    await Promise.all([run(layer, 'books.add', { title: 'sea' }), run(layer, 'books.add', { title: 'sea' }), run(layer, 'books.drop'), run(layer, 'books.drop')]);
    expect(api.asked).toEqual(['books.add {"title":"sea"}', 'books.add {"title":"sea"}', 'books.drop {}', 'books.drop {}']);
    layer.close();
  });
});

describe('an entry that was let go', () => {
  test('and is left twice does not take the one there now with it', async () => {
    const api = backend();
    const cache = createCache({ calls: () => CALLS, client: api, keepIdle: 5 });
    const stop = cache.query('books.list').subscribe(() => undefined);
    await wait(10);
    stop();
    await wait(20);
    cache.query('books.list').subscribe(() => undefined);
    stop();
    await wait(20);
    cache.query('books.list').subscribe(() => undefined);
    await wait(20);
    expect(api.asked).toHaveLength(2);
    cache.close();
  });
});

describe('who is signed in', () => {
  const apis = { shop: { purpose: 'x', session: { source: 'visitor-session' } } } as unknown as Record<string, Api>;
  function signing() {
    let asked = 0;
    const layer = layerOf({ call: backend().call, session: async () => { asked += 1; await wait(5); return { signedIn: true, subject: 'v-1' }; } }, { apis });
    return { layer, asked: () => asked };
  }

  test('is asked once as a page starts, also when the site asks as it makes the layer', async () => {
    const { layer, asked } = signing();
    expect(await layer.visitor.check()).toBe('signed-in');
    await wait(10);
    expect(asked()).toBe(1);
    layer.close();
  });

  test('is asked by the layer when the site does not', async () => {
    const { layer, asked } = signing();
    await wait(20);
    expect([asked(), layer.visitor.status()]).toEqual([1, 'signed-in']);
    layer.close();
  });
});
