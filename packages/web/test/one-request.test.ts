/**
 * One question has at most one request on its way, and a primed answer is an answer (record 0148).
 * Each way a second request could start is held here.
 */
import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import type { Action, Api, Call, StateSlice } from '@inregister/definition';
import { changedKey, entryHash, signalValue, versionTag } from '@inregister/definition/plan';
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

describe('a signal that says which version the data has', () => {
  const SALT = 'registry-salt';
  const versioned = { type: 'object', properties: { items: { type: 'array' }, version: {} }, required: ['items'] };
  const callWith = (changes: object): Record<string, Call> => ({ ...CALLS, 'team.list': { ...CALLS['team.list'], returns: versioned, changes } }) as unknown as Record<string, Call>;
  const NAMED = callWith({ by: ['teamId'], version: 'version' });
  const actions = { 'team.add': { purpose: 'x', call: 'books.add', invalidates: ['team.list'] }, 'team.look': { purpose: 'x', call: 'team.list' } } as unknown as Record<string, Action>;
  const unsalted = { owners: { team: { provides: ['team.add', 'team.look'], slices: [], hasCode: false, wait: 5000 } }, names: { 'team.add': 'team', 'team.look': 'team' }, always: ['team'], pages: {} };
  const plan = { ...unsalted, salt: SALT };
  let warn: ReturnType<typeof spyOn>;
  let error: ReturnType<typeof spyOn>;
  const open: ContractLayer[] = [];
  beforeEach(() => {
    warn = spyOn(console, 'warn').mockImplementation(() => undefined);
    error = spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    for (const layer of open.splice(0)) layer.close();
    warn.mockRestore();
    error.mockRestore();
  });

  /** A page showing one team, a backend that counts its changes, and the registry's signals for that team. */
  async function showing(more: { calls?: Record<string, Call>; version?: (changes: number) => unknown; layer?: Partial<ContractLayerOptions>; shown?: boolean; by?: readonly string[] } = {}) {
    let changes = 0;
    let count = 0;
    let failing = false;
    const answers: number[] = [];
    const heard = new Map<string, Set<(value?: string) => void>>();
    const version = more.version ?? ((seen: number) => seen);
    const layer = layerOf(
      {
        call: async (name: string) => {
          if (name === 'books.add') return { done: (changes += 1) };
          const seen = changes;
          answers.push(seen);
          await wait(5);
          if (failing) throw new Error('down');
          const given = version(seen);
          return { items: [seen], ...(given === undefined ? {} : { version: given }) };
        },
      },
      {
        actions,
        plan,
        calls: more.calls ?? NAMED,
        follow: (key, onSignal) => {
          const set = heard.get(key) ?? new Set();
          heard.set(key, set.add(onSignal));
          return () => void set.delete(onSignal);
        },
        ...more.layer,
      },
    );
    open.push(layer);
    const input = { teamId: 't-1' };
    const page = more.shown === false ? undefined : show(layer, { team: { call: 'team.list', input } });
    if (page === undefined) await layer.query('team.list', input).refetch();
    await wait(20);
    const key = changedKey('team.list', await entryHash('team.list', more.by ?? ['teamId'], input, SALT));
    const send = (to: string, value?: string): void => {
      for (const listener of [...(heard.get(to) ?? [])]) listener(value);
    };
    return {
      layer,
      input,
      key,
      answers,
      send,
      shown: () => layer.query('team.list', input).get(),
      elsewhere: () => void (changes += 1),
      fails: (is: boolean) => void (failing = is),
      add: () => layer.run({ action: 'team.add', args: {} }),
      /** One signal on the entry's own key, with the tag of a version, or none. */
      signal: async (of?: number, salt = SALT) => send(key, signalValue((count += 1), of === undefined ? undefined : await versionTag(key, of, salt))),
    };
  }

  test('the action asked for already asks nothing more, and says nothing', async () => {
    const page = await showing();
    await page.add();
    await wait(20);
    await page.signal(1);
    await wait(30);
    expect(page.answers).toEqual([0, 1]);
    expect(page.shown()).toMatchObject({ status: 'ready', value: { items: [1] }, stale: false, fetching: false });
    expect([warn.mock.calls, error.mock.calls]).toEqual([[], []]);
  });

  test('that is later is asked for, and the newer answer is shown', async () => {
    const page = await showing();
    await page.add();
    await wait(20);
    page.elsewhere();
    await page.signal(2);
    await wait(30);
    expect(page.answers).toEqual([0, 1, 2]);
    expect(page.shown()).toMatchObject({ value: { items: [2] }, stale: false });
  });

  test('while the answer is on its way waits for it, and asks no more when it has that version', async () => {
    const page = await showing();
    const tagged = signalValue(1, await versionTag(page.key, 1, SALT));
    await page.add();
    expect(page.shown().fetching).toBe(true);
    page.send(page.key, tagged);
    await wait(30);
    expect(page.answers).toEqual([0, 1]);
    expect(page.shown()).toMatchObject({ value: { items: [1] }, stale: false, fetching: false });
  });

  test('while an answer from before the change is on its way asks once more after it', async () => {
    const page = await showing();
    const tagged = signalValue(1, await versionTag(page.key, 1, SALT));
    page.layer.query('team.list', page.input).refetch();
    page.elsewhere();
    page.send(page.key, tagged);
    await wait(30);
    expect(page.answers).toEqual([0, 0, 1]);
    expect(page.shown()).toMatchObject({ value: { items: [1] }, stale: false });
  });

  for (const [what, changed, asks] of [
    ['which has the last', false, [0, 1]],
    ['which has only the first', true, [0, 1, 2]],
  ] as const)
    test(`twice, a later version each time, while the answer is on its way goes by the last: an answer ${what}`, async () => {
      const page = await showing();
      const [one, two] = [await versionTag(page.key, changed ? 1 : 0, SALT), await versionTag(page.key, changed ? 2 : 1, SALT)];
      await page.add();
      if (changed) page.elsewhere();
      page.send(page.key, signalValue(1, one));
      page.send(page.key, signalValue(2, two));
      await wait(40);
      expect(page.answers).toEqual([...asks]);
      expect(page.shown()).toMatchObject({ value: { items: [asks.at(-1)] }, stale: false });
    });

  for (const [what, more, tag] of [
    ['a call that names no version', { calls: callWith({ by: ['teamId'] }) }, 0],
    ['a signal with no tag', {}, undefined],
    ['an answer without the field', { version: () => undefined }, 0],
    ['an answer whose field is a text', { version: () => '0' }, 0],
    ['an answer whose field is a list', { version: () => [0] }, 0],
    ['an answer whose field is empty', { version: () => null }, 0],
    ['a number too large to be told from the next one', { version: () => 2 ** 53 }, 2 ** 53],
    ['a number that is not whole', { version: () => 1.5 }, 1.5],
    ['a number below 0', { version: () => -1 }, -1],
    ['a registry whose salt is not known', { layer: { plan: unsalted } }, 0],
  ] as const)
    test(`${what} is asked for as before`, async () => {
      const page = await showing(more as never);
      const own = what.startsWith('a registry') ? changedKey('team.list', await entryHash('team.list', ['teamId'], page.input)) : page.key;
      page.send(own, signalValue(1, tag === undefined ? undefined : await versionTag(own, tag, SALT)));
      await wait(30);
      expect(page.answers).toEqual([0, 0]);
    });

  test('from a site that does not hand the value on is asked for as before', async () => {
    const page = await showing();
    page.send(page.key);
    await wait(30);
    expect(page.answers).toEqual([0, 0]);
  });

  test('made with another salt is asked for, and so is one the salt changed under', async () => {
    const page = await showing();
    await page.signal(0, 'another');
    await wait(30);
    expect(page.answers).toEqual([0, 0]);
    // The registry starts again while the signal waits for the answer on its way.
    const tagged = signalValue(9, await versionTag(page.key, 0, SALT));
    page.layer.query('team.list', page.input).refetch();
    page.send(page.key, tagged);
    page.layer.setPlan({ ...plan, salt: 'second' });
    await wait(40);
    expect(page.answers).toEqual([0, 0, 0, 0]);
  });

  test('is known by the largest version there may be', async () => {
    const page = await showing({ version: () => Number.MAX_SAFE_INTEGER });
    await page.signal(Number.MAX_SAFE_INTEGER);
    await wait(30);
    expect(page.answers).toEqual([0]);
  });

  test('for the whole call asks nothing when the answer has that version, and once when it has another', async () => {
    const page = await showing();
    const key = changedKey('team.list');
    page.send(key, signalValue(1, await versionTag(key, 0, SALT)));
    await wait(30);
    expect(page.answers).toEqual([0]);
    // A tag made with the entry's own key says nothing on the call's.
    page.send(key, signalValue(2, await versionTag(page.key, 0, SALT)));
    await wait(30);
    expect(page.answers).toEqual([0, 0]);
    page.elsewhere();
    page.send(key, signalValue(3, await versionTag(key, 1, SALT)));
    await wait(30);
    expect(page.answers).toEqual([0, 0, 1]);
  });

  test('for the whole call with no tag is asked for, also while a signal of the entry\'s own is being compared', async () => {
    const page = await showing();
    const tagged = signalValue(2, await versionTag(page.key, 0, SALT));
    page.send(page.key, tagged);
    page.send(changedKey('team.list'), signalValue(2));
    await wait(30);
    expect(page.answers).toEqual([0, 0]);
  });

  test('for the whole call and for the entry at once must both fit the answer', async () => {
    for (const [own, all] of [[0, 1], [1, 0]] as const) {
      const page = await showing();
      const key = changedKey('team.list');
      const values = [signalValue(1, await versionTag(page.key, own, SALT)), signalValue(1, await versionTag(key, all, SALT))] as const;
      page.send(page.key, values[0]);
      page.send(key, values[1]);
      await wait(30);
      expect(page.answers).toEqual([0, 0]);
    }
  });

  test('works for a call whose "by" is empty, which has one entry for all', async () => {
    const page = await showing({ calls: callWith({ by: [], version: 'version' }), by: [] });
    await page.signal(0);
    await wait(30);
    expect(page.answers).toEqual([0]);
    page.elsewhere();
    await page.signal(1);
    await wait(30);
    expect(page.answers).toEqual([0, 1]);
  });

  describe('on the key for any, which the entries past the share follow,', () => {
    /** More entries than have a key of their own. All answers have version 0. The last two are past the share. */
    async function crowded() {
      const asked: string[] = [];
      const heard = new Map<string, (value?: string) => void>();
      const client = { call: async (_name: string, input?: unknown) => (asked.push((input as { teamId: string }).teamId), { items: [], version: 0 }) };
      const cache = createCache({ calls: () => NAMED, client, salt: () => SALT, follow: (key, onSignal) => (heard.set(key, onSignal), () => void heard.delete(key)) });
      const names = Array.from({ length: FOLLOW_SHARE + 2 }, (_, index) => `t-${index}`);
      for (const teamId of names) cache.query('team.list', { teamId }).subscribe(() => undefined);
      await wait(30);
      expect(asked).toEqual(names);
      asked.length = 0;
      const any = changedKey('team.list', 'any');
      const send = async (value: string): Promise<string[]> => {
        heard.get(any)?.(value);
        await wait(20);
        return asked.splice(0);
      };
      return { cache, any, send, past: names.slice(FOLLOW_SHARE) };
    }

    test('of the whole call asks each of them once, and none that has that version', async () => {
      const { cache, any, send, past } = await crowded();
      expect(await send(signalValue(1, await versionTag(any, 0, SALT)))).toEqual([]);
      expect(await send(signalValue(2, await versionTag(any, 1, SALT)))).toEqual(past);
      cache.close();
    });

    test('of some entry has no tag, since anyone may follow that key, and asks each of them', async () => {
      const { cache, send, past } = await crowded();
      expect(await send(signalValue(1))).toEqual(past);
      cache.close();
    });
  });

  describe('it holds, but marked old for another reason, is still asked for:', () => {
    test('an action marked it old while no one listened', async () => {
      const page = await showing({ shown: false });
      page.layer.invalidate(['team.list']);
      await page.signal(0);
      await wait(20);
      expect(page.shown().stale).toBe(true);
      show(page.layer, { team: { call: 'team.list', input: page.input } });
      await wait(20);
      expect(page.answers).toEqual([0, 0]);
    });

    test('an action marks it old as the versions are compared', async () => {
      const page = await showing();
      const tagged = signalValue(1, await versionTag(page.key, 0, SALT));
      page.send(page.key, tagged);
      page.layer.invalidate(['team.list']);
      await wait(30);
      expect(page.answers).toEqual([0, 0]);
      expect(page.shown().stale).toBe(false);
    });

    test('its fresh time has passed', async () => {
      const calls = structuredClone(NAMED) as Record<string, Call>;
      (calls['team.list'] as { fresh?: number }).fresh = 0;
      const page = await showing({ calls });
      await page.signal(0);
      await wait(30);
      expect(page.answers).toEqual([0, 0]);
    });

    test('its last request failed', async () => {
      const page = await showing();
      page.fails(true);
      page.layer.invalidate(['team.list']);
      await wait(20);
      expect(page.shown().status).toBe('failed');
      page.fails(false);
      await page.signal(0);
      await wait(20);
      expect(page.shown().stale).toBe(true);
      page.layer.invalidate(['team.list']);
      await wait(20);
      expect(page.answers).toEqual([0, 0, 0]);
      expect(page.shown()).toMatchObject({ status: 'ready', stale: false });
    });

    test('its last request failed and nothing else marked it old', async () => {
      const page = await showing();
      page.fails(true);
      page.layer.query('team.list', page.input).refetch();
      await wait(20);
      expect(page.shown()).toMatchObject({ status: 'failed', stale: false });
      await page.signal(0);
      await wait(20);
      expect(page.shown().stale).toBe(true);
    });

    test('another answer took its place as the versions were compared', async () => {
      const page = await showing();
      const tagged = signalValue(1, await versionTag(page.key, 0, SALT));
      page.send(page.key, tagged);
      page.layer.prime('team.list', page.input, { items: ['primed'], version: 9 });
      await wait(30);
      expect(page.answers).toEqual([0, 0]);
    });

    test('the request it waited for was withdrawn', async () => {
      const page = await showing({ shown: false });
      const tagged = signalValue(1, await versionTag(page.key, 1, SALT));
      const leaving = new AbortController();
      const looked = page.layer.run({ action: 'team.look', args: page.input, signal: leaving.signal });
      page.send(page.key, tagged);
      leaving.abort();
      expect((await looked).status).toBe('withdrawn');
      expect(page.shown()).toMatchObject({ status: 'ready', stale: true, fetching: false });
    });

    test('the connection was lost and came back', async () => {
      const page = await showing();
      page.layer.catchUp();
      await page.signal(0);
      await wait(30);
      expect(page.answers).toEqual([0, 0]);
    });
  });

  test('is not taken from one visitor to the next: an answer forgotten meanwhile is asked for by the next to show it', async () => {
    const asked: number[] = [];
    const heard = new Map<string, (value?: string) => void>();
    const client = { call: async () => (asked.push(1), await wait(5), { items: [], version: 0 }) };
    const cache = createCache({ calls: () => NAMED, client, salt: () => SALT, follow: (key, onSignal) => (heard.set(key, onSignal), () => void heard.delete(key)) });
    const query = cache.query('team.list', { teamId: 't-1' });
    query.subscribe(() => undefined);
    await wait(20);
    const key = changedKey('team.list', await entryHash('team.list', ['teamId'], { teamId: 't-1' }, SALT));
    const tagged = signalValue(1, await versionTag(key, 0, SALT));
    heard.get(key)?.(tagged);
    cache.forget(['team.list'], true);
    expect(query.get()).toEqual({ status: 'pending', stale: false, fetching: false });
    await wait(30);
    expect(asked).toHaveLength(2);
    expect(query.get().status).toBe('ready');
    cache.close();
  });

  test('is waited for by an action that reads and joined a request from before it', async () => {
    for (const [later, expected] of [[false, [0, 0]], [true, [0, 0, 1]]] as const) {
      const page = await showing();
      const tagged = signalValue(1, await versionTag(page.key, later ? 1 : 0, SALT));
      page.layer.query('team.list', page.input).refetch();
      if (later) page.elsewhere();
      page.send(page.key, tagged);
      const outcome = await page.layer.run({ action: 'team.look', args: page.input });
      expect(outcome).toMatchObject({ status: 'done', result: { items: [later ? 1 : 0] } });
      expect(page.answers).toEqual([...expected]);
    }
  });

  test('is waited for by a page that loads with a request from before it', async () => {
    const page = await showing({ calls: callWith({ by: ['teamId'], version: 'version' }) });
    const input = { teamId: 't-2' };
    const key = changedKey('team.list', await entryHash('team.list', ['teamId'], input, SALT));
    const tagged = signalValue(1, await versionTag(key, 1, SALT));
    page.layer.query('team.list', input).subscribe(() => undefined);
    const loaded = page.layer.load({ name: 'other', data: { team: { call: 'team.list', input } } } as never);
    // The entry's key is followed by now, and its first request is still on its way.
    await wait(1);
    page.elsewhere();
    page.send(key, tagged);
    expect(await loaded).toEqual({ team: { items: [1], version: 1 } });
    expect(page.answers).toEqual([0, 0, 1]);
  });

  test('does not make a stream\'s answer pass for the one the signal is about', async () => {
    const sinks: LiveSink[] = [];
    const page = await showing({ layer: { live: { 'team.list': (_input, sink) => (sinks.push(sink), () => undefined) } } });
    const tagged = signalValue(1, await versionTag(page.key, 1, SALT));
    page.layer.query('team.list', page.input).refetch();
    page.elsewhere();
    page.send(page.key, tagged);
    sinks[0]?.next({ items: ['streamed'], version: 0 });
    expect(page.shown()).toMatchObject({ value: { items: ['streamed'] }, stale: true });
    await wait(40);
    expect(page.shown()).toMatchObject({ value: { items: [1] }, stale: false });
  });
});

describe('an action that says which version its change made', () => {
  const SALT = 'registry-salt';
  const holds = { type: 'object', properties: { items: { type: 'array' }, version: {} }, required: ['items'] };
  const calls = {
    ...CALLS,
    'team.list': { ...CALLS['team.list'], returns: holds, changes: { by: ['teamId'], version: 'version' } },
    'plain.list': { ...CALLS['team.list'], returns: holds, changes: { by: ['teamId'] } },
  } as unknown as Record<string, Call>;
  const add = { purpose: 'x', call: 'books.add', invalidates: ['team.list'], version: 'rev' };
  const state = { team: { purpose: 'x', shape: { type: 'object', properties: { draft: { type: 'string' } } }, initial: { draft: 'sea' }, keep: 'page' } } as unknown as Record<string, StateSlice>;
  const names = ['team.add', 'team.clear', 'team'];
  const plan = { owners: { team: { provides: names, slices: ['team'], hasCode: false, wait: 5000 } }, names: Object.fromEntries(names.map(name => [name, 'team'])), always: ['team'], pages: {}, salt: SALT };
  const open: ContractLayer[] = [];
  let warn: ReturnType<typeof spyOn>;
  beforeEach(() => void (warn = spyOn(console, 'warn').mockImplementation(() => undefined)));
  afterEach(() => {
    for (const layer of open.splice(0)) layer.close();
    warn.mockRestore();
  });

  /**
   * A page showing teams, a backend whose teams each count their own changes, and a write to team t-1 that makes its change
   * at once and answers when it is let go. `asked` has the team of each request for data.
   */
  async function showing(more: { action?: object; shown?: readonly string[]; call?: string; versions?: Record<string, unknown>; answers?: (version: unknown) => unknown; holds?: (version: unknown) => unknown; layer?: Partial<ContractLayerOptions> } = {}) {
    const versions: Record<string, unknown> = { 't-1': 1, 't-2': 1, ...more.versions };
    const asked: string[] = [];
    const heard = new Map<string, Set<(value?: string) => void>>();
    const reads: { slow: number; fails: boolean } = { slow: 2, fails: false };
    const call = more.call ?? 'team.list';
    const writes: { resolve: (answer: unknown) => void; reject: (why: Error) => void }[] = [];
    const layer = layerOf(
      {
        call: async (name: string, input: { teamId: string }) => {
          if (name === 'books.add') {
            versions['t-1'] = (versions['t-1'] as number) + 1;
            return new Promise((resolve, reject) => void writes.push({ resolve, reject }));
          }
          asked.push(input.teamId);
          const seen = versions[input.teamId];
          const { fails } = reads;
          await wait(reads.slow);
          if (fails) throw new Error('down');
          return { items: [seen], ...(more.holds === undefined ? { version: seen } : (more.holds(seen) as object)) };
        },
      },
      {
        state,
        actions: { 'team.add': { ...add, invalidates: [call], ...more.action }, 'team.clear': { purpose: 'x', sets: { 'team.draft': '' }, invalidates: [call] } } as unknown as Record<string, Action>,
        plan,
        calls,
        follow: (key, onSignal) => {
          const set = heard.get(key) ?? new Set();
          heard.set(key, set.add(onSignal));
          return () => void set.delete(onSignal);
        },
        ...more.layer,
      },
    );
    open.push(layer);
    const shown = more.shown ?? ['t-1'];
    const query = (teamId: string) => layer.query(call, { teamId });
    for (const teamId of shown) query(teamId).subscribe(() => undefined);
    await wait(20);
    expect(asked).toEqual([...shown]);
    asked.length = 0;
    const key = changedKey(call, await entryHash(call, ['teamId'], { teamId: 't-1' }, SALT));
    let count = 0;
    const answer = more.answers ?? ((version: unknown) => ({ rev: version }));
    const tagged = async (): Promise<string> => signalValue((count += 1), await versionTag(key, versions['t-1'] as number, SALT));
    const send = (value: string): void => {
      for (const listener of [...(heard.get(key) ?? [])]) listener(value);
    };
    return {
      layer,
      asked,
      reads,
      send,
      /** What the registry says of team t-1 as it stands now, for `send` later. */
      tagged,
      query,
      get: () => query('t-1').get(),
      /** The registry's signal for team t-1, with the version it has now, or with none. */
      signal: async (withVersion = true): Promise<void> => send(withVersion ? await tagged() : signalValue((count += 1))),
      elsewhere: (teamId = 't-1') => void (versions[teamId] = (versions[teamId] as number) + 1),
      /** Sends the write. `ends` lets its answer come, `fails` refuses it. The version is the one its change made. */
      press: async () => {
        const outcome = layer.run({ action: 'team.add', args: {} });
        await wait();
        const made = versions['t-1'];
        const mine = writes.at(-1);
        return { outcome, ends: async () => (mine?.resolve(answer(made)), void (await outcome)), fails: async () => (mine?.reject(new Error('refused')), void (await outcome)) };
      },
    };
  }

  for (const tagged of [true, false])
    test(`and the signal ${tagged ? '' : 'with no version '}that comes before its answer are one request`, async () => {
      const page = await showing();
      const write = await page.press();
      await page.signal(tagged);
      await wait(20);
      expect(page.asked).toEqual(['t-1']);
      await write.ends();
      await wait(20);
      expect(page.asked).toEqual(['t-1']);
      expect(page.get()).toMatchObject({ status: 'ready', value: { items: [2] }, stale: false, fetching: false });
      // The same signal said again is about what the page has.
      if (tagged) await page.signal();
      await wait(20);
      expect(page.asked).toEqual(['t-1']);
      expect(warn.mock.calls).toEqual([]);
    });

  test('and the signal that comes after its answer are one request', async () => {
    const page = await showing();
    const write = await page.press();
    await write.ends();
    await wait(20);
    await page.signal();
    await wait(20);
    expect(page.asked).toEqual(['t-1']);
    expect(page.get()).toMatchObject({ value: { items: [2] }, stale: false });
  });

  test('and ends while the request for the signal is on its way waits for it, and asks no more', async () => {
    const page = await showing();
    page.reads.slow = 15;
    const write = await page.press();
    await page.signal();
    await wait(5);
    expect(page.get().fetching).toBe(true);
    await write.ends();
    expect(page.get().fetching).toBe(true);
    await wait(40);
    expect(page.asked).toEqual(['t-1']);
    expect(page.get()).toMatchObject({ value: { items: [2] }, stale: false, fetching: false });
  });

  for (const first of ['action', 'signal'])
    for (const [what, wrong, asks] of [
      ['fits both asks no more', undefined, 1],
      ['does not fit the signal asks once more', 'signal', 2],
      ['does not fit the action asks once more', 'action', 2],
    ] as const)
      test(`and its signal both wait for the request on its way, the ${first} first: an answer that ${what}`, async () => {
        const page = await showing(wrong === 'action' ? { answers: () => ({ rev: 9 }) } : {});
        page.reads.slow = 25;
        const write = await page.press();
        page.query('t-1').refetch();
        // The request has version 2 by now. A later change makes the signal's 3.
        if (wrong === 'signal') page.elsewhere();
        if (first === 'signal') await page.signal();
        await write.ends();
        if (first === 'action') await page.signal();
        expect(page.get()).toMatchObject({ value: { version: 1 }, fetching: true });
        await wait(80);
        expect(page.asked).toHaveLength(asks);
        expect(page.get()).toMatchObject({ value: { version: wrong === 'signal' ? 3 : 2 }, stale: false, fetching: false });
      });

  test('is asked for when the answer on its way turns out to have another version', async () => {
    const page = await showing({ answers: () => ({ rev: 9 }) });
    page.reads.slow = 15;
    const write = await page.press();
    await page.signal();
    await wait(5);
    expect(page.get().fetching).toBe(true);
    await write.ends();
    await wait(60);
    expect(page.asked).toEqual(['t-1', 't-1']);
  });

  test('is asked for when the answer the page holds has another version', async () => {
    const page = await showing({ answers: () => ({ rev: 3 }) });
    const write = await page.press();
    await page.signal();
    await wait(20);
    await write.ends();
    await wait(20);
    expect(page.asked).toEqual(['t-1', 't-1']);
  });

  test('twice, while a request sent after both is on its way, is asked for no more: it has the later version, so the earlier too', async () => {
    const page = await showing();
    page.reads.slow = 15;
    const [first, second] = [await page.press(), await page.press()];
    page.query('t-1').refetch();
    // Both answers come, with versions 2 and 3. The request has 3.
    await Promise.all([first.ends(), second.ends()]);
    await wait(60);
    expect(page.asked).toHaveLength(1);
    expect(page.get()).toMatchObject({ value: { version: 3 }, stale: false });
  });

  test('and a later change someone else made, signalled as one, are one request', async () => {
    const page = await showing();
    const write = await page.press();
    page.elsewhere();
    await page.signal();
    await wait(20);
    await write.ends();
    await wait(20);
    expect(page.asked).toEqual(['t-1']);
    expect(page.get()).toMatchObject({ value: { version: 3 }, stale: false });
  });

  test('is known when its signal comes after the page has a later version still', async () => {
    const page = await showing();
    const write = await page.press();
    const late = await page.tagged();
    page.elsewhere();
    await write.ends();
    await wait(20);
    page.send(late);
    await wait(20);
    expect(page.asked).toEqual(['t-1']);
  });

  test('leaves alone the entry that has it, and asks for another entry of the call with another version', async () => {
    const page = await showing({ shown: ['t-1', 't-2'] });
    const write = await page.press();
    await page.signal();
    page.query('t-2').refetch();
    await wait(20);
    page.asked.length = 0;
    await write.ends();
    await wait(20);
    expect(page.asked).toEqual(['t-2']);
  });

  test('asks for an entry whose answer is from before the write, though its own count is at the same number', async () => {
    const page = await showing({ shown: ['t-1', 't-2'], versions: { 't-2': 2 } });
    const write = await page.press();
    await page.signal();
    await wait(20);
    // The write changed team t-2 as well, which was at 2 and is at 3 now. Team t-1 went from 1 to 2.
    page.elsewhere('t-2');
    page.asked.length = 0;
    await write.ends();
    await wait(20);
    expect(page.asked).toEqual(['t-2']);
    expect(page.query('t-2').get()).toMatchObject({ value: { items: [3] }, stale: false });
  });

  for (const [what, more] of [
    ['the action names no version', { action: { version: undefined } }],
    ['the action\'s answer has no such field', { answers: () => ({}) }],
    ['the action\'s answer has the field deeper in', { answers: (version: unknown) => ({ item: { rev: version } }) }],
    ['the action\'s version is a text', { answers: (version: unknown) => ({ rev: String(version) }) }],
    ['the action\'s list is empty', { answers: () => ({ rev: [] }) }],
    ['the action\'s list has something else in it', { answers: (version: unknown) => ({ rev: [version, null] }) }],
    ['both versions are texts', { answers: () => ({ rev: 'b' }), holds: () => ({ version: 'b' }) }],
    ['both versions are numbers too large to be told from the next one', { answers: () => ({ rev: 2 ** 53 }), holds: () => ({ version: 2 ** 53 }) }],
    ['both versions are numbers that are not whole', { answers: () => ({ rev: 1.5 }), holds: () => ({ version: 1.5 }) }],
    ['both versions are below 0', { answers: () => ({ rev: -1 }), holds: () => ({ version: -1 }) }],
    ['neither version is a number', { answers: () => ({ rev: null }), holds: () => ({ version: null }) }],
    ['the call it marks old names no version', { call: 'plain.list' }],
    ['the answer the page holds lacks the field', { holds: () => ({}) }],
  ] as const)
    test(`asks as before when ${what}`, async () => {
      const page = await showing(more as never);
      const write = await page.press();
      await page.signal(false);
      await wait(20);
      expect(page.asked).toEqual(['t-1']);
      await write.ends();
      await wait(20);
      expect(page.asked).toEqual(['t-1', 't-1']);
    });

  test('takes the largest version there may be', async () => {
    const page = await showing({ answers: () => ({ rev: Number.MAX_SAFE_INTEGER }), holds: () => ({ version: Number.MAX_SAFE_INTEGER }) });
    const write = await page.press();
    await page.signal(false);
    await wait(20);
    await write.ends();
    await wait(20);
    expect(page.asked).toEqual(['t-1']);
  });

  test('asks for an answer that has only an earlier version of its list, when no signal would say later which entry that is', async () => {
    // The entry may be at 2 because it is the one that went to 2, or because it has yet to go to 7.
    for (const [layer, asks] of [[{ follow: undefined }, 2], [{}, 1]] as const) {
      const page = await showing({ answers: version => ({ rev: [version, 7] }), layer: layer as never });
      const write = await page.press();
      page.query('t-1').refetch();
      await wait(20);
      await write.ends();
      await wait(20);
      expect(page.asked).toHaveLength(asks);
    }
  });

  describe('still asks for an answer that has it but is old for another reason:', () => {
    test('something marked it old while no one listened', async () => {
      const page = await showing({ shown: [] });
      const write = await page.press();
      await page.layer.load({ name: 'other', data: { team: { call: 'team.list', input: { teamId: 't-1' } } } } as never);
      page.layer.invalidate(['team.list']);
      await write.ends();
      expect(page.get()).toMatchObject({ value: { version: 2 }, stale: true });
      page.query('t-1').subscribe(() => undefined);
      await wait(20);
      expect(page.asked).toEqual(['t-1', 't-1']);
    });

    test('its fresh time has passed', async () => {
      const page = await showing({ layer: { calls: { ...calls, 'team.list': { ...calls['team.list'], fresh: 0 } } as never } });
      const write = await page.press();
      await page.signal();
      await wait(20);
      await write.ends();
      await wait(20);
      expect(page.asked).toEqual(['t-1', 't-1']);
    });

    test('its last request failed, and it is asked at once, not after its wait', async () => {
      const page = await showing();
      const write = await page.press();
      await page.signal();
      await wait(20);
      page.reads.fails = true;
      page.query('t-1').refetch();
      await wait(20);
      expect(page.get()).toMatchObject({ status: 'failed', value: { version: 2 } });
      page.reads.fails = false;
      page.asked.length = 0;
      await write.ends();
      await wait(20);
      expect(page.asked).toEqual(['t-1']);
      expect(page.get()).toMatchObject({ status: 'ready', stale: false });
    });

    test('the request it waited for failed', async () => {
      const page = await showing();
      page.reads.slow = 15;
      page.reads.fails = true;
      const write = await page.press();
      await page.signal();
      await wait(5);
      expect(page.get().fetching).toBe(true);
      await write.ends();
      await wait(40);
      expect(page.get()).toMatchObject({ status: 'failed', stale: true });
    });

    test('the connection came back while the request was on its way', async () => {
      const page = await showing();
      page.reads.slow = 15;
      const write = await page.press();
      await page.signal();
      await wait(5);
      expect(page.get().fetching).toBe(true);
      await write.ends();
      page.layer.catchUp();
      await wait(60);
      expect(page.asked).toEqual(['t-1', 't-1']);
    });
  });

  test('that is refused leaves the signal\'s request as it was, and the next signal is heard', async () => {
    const page = await showing();
    const write = await page.press();
    page.reads.slow = 15;
    await page.signal();
    await wait(5);
    expect(page.get().fetching).toBe(true);
    await write.fails();
    expect((await write.outcome).status).toBe('failed');
    await wait(30);
    expect(page.asked).toEqual(['t-1']);
    page.elsewhere();
    await page.signal();
    await wait(30);
    expect(page.asked).toEqual(['t-1', 't-1']);
    expect(page.get()).toMatchObject({ value: { items: [3] }, stale: false });
  });

  test('and runs another that marks the same call old is still one request', async () => {
    const page = await showing({ action: { runs: [{ action: 'team.clear' }] } });
    const write = await page.press();
    await page.signal();
    await wait(20);
    await write.ends();
    await wait(20);
    expect(page.layer.state.get()).toMatchObject({ team: { draft: '' } });
    expect(page.asked).toEqual(['t-1']);
  });

  test('is not believed of an action that only reads, which changes nothing', async () => {
    const page = await showing({ action: { call: 'team.list', version: 'version' }, shown: ['t-1', 't-2'] });
    const looked = page.layer.run({ action: 'team.add', args: { teamId: 't-1' } });
    page.query('t-2').refetch();
    await looked;
    await wait(20);
    expect(page.asked).toEqual(['t-1', 't-2', 't-2']);
  });
});

describe('an action and the signals for its change ask each entry once', () => {
  const SALT = 'registry-salt';
  const holds = { type: 'object', properties: { items: { type: 'array' }, version: {} }, required: ['items'] };
  const calls = { ...CALLS, 'team.list': { ...CALLS['team.list'], returns: holds, changes: { by: ['teamId'], version: 'version' } } } as unknown as Record<string, Call>;
  const actions = { 'team.add': { purpose: 'x', call: 'books.add', invalidates: ['team.list'], version: 'made' } } as unknown as Record<string, Action>;
  const plan = { owners: { team: { provides: ['team.add'], slices: [], hasCode: false, wait: 5000 } }, names: { 'team.add': 'team' }, always: ['team'], pages: {}, salt: SALT };
  const open: ContractLayer[] = [];
  afterEach(() => {
    for (const layer of open.splice(0)) layer.close();
  });

  /** A page showing teams, each at version 1, a backend that answers a write when told to, and a registry that sends what `/live` does. */
  async function site(shown: number) {
    const versions = new Map<string, number>();
    const at = (teamId: string): number => versions.get(teamId) ?? 1;
    const asked: string[] = [];
    const heard = new Map<string, Set<(value?: string) => void>>();
    let answers: ((made: unknown) => void) | undefined;
    let count = 0;
    const layer = layerOf(
      {
        call: async (name: string, input: { teamId: string }) => {
          if (name === 'books.add') return new Promise(done => (answers = made => done({ made })));
          asked.push(input.teamId);
          const version = at(input.teamId);
          await wait(2);
          return { items: [version], version };
        },
      },
      {
        actions,
        plan,
        calls,
        follow: (key, onSignal) => {
          const set = heard.get(key) ?? new Set();
          heard.set(key, set.add(onSignal));
          return () => void set.delete(onSignal);
        },
      },
    );
    open.push(layer);
    const names = Array.from({ length: shown }, (_, index) => `t-${index}`);
    const get = (teamId: string) => layer.query('team.list', { teamId }).get();
    for (const teamId of names) layer.query('team.list', { teamId }).subscribe(() => undefined);
    await wait(30);
    expect(asked).toEqual(names);
    asked.length = 0;
    const [whole, any] = [changedKey('team.list'), changedKey('team.list', 'any')];
    /**
     * What the registry sends for one join of signals: each team's version on its own key, and the whole call's on the call's.
     * The `any` key has a tag only when the whole call alone was signalled.
     */
    const signals = async (teams: readonly string[], all?: number): Promise<void> => {
      count += 1;
      const said: [string, string | undefined][] = [];
      for (const teamId of teams) {
        const key = changedKey('team.list', await entryHash('team.list', ['teamId'], { teamId }, SALT));
        said.push([key, await versionTag(key, at(teamId), SALT)]);
      }
      if (all !== undefined) said.push([whole, await versionTag(whole, all, SALT)]);
      said.push([any, all === undefined || teams.length > 0 ? undefined : await versionTag(any, all, SALT)]);
      for (const [key, tag] of said) for (const listener of [...(heard.get(key) ?? [])]) listener(signalValue(count, tag));
      await wait(30);
    };
    return {
      names,
      asked,
      at,
      signals,
      to: (teamId: string, version: number) => void versions.set(teamId, version),
      shows: () => names.map(teamId => (get(teamId).value as { version: number }).version),
      settled: () => names.every(teamId => get(teamId).status === 'ready' && !get(teamId).stale && !get(teamId).fetching),
      press: async () => {
        const outcome = layer.run({ action: 'team.add', args: {} });
        await wait();
        return async (made: unknown): Promise<void> => {
          answers?.(made);
          expect((await outcome).status).toBe('done');
          await wait(30);
        };
      },
    };
  }

  const LAST = FOLLOW_SHARE + 1;
  for (const first of ['action', 'signals'] as const) {
    const inTurn = async (ends: () => Promise<void>, signals: () => Promise<void>): Promise<void> => {
      if (first === 'action') await ends();
      await signals();
      if (first === 'signals') await ends();
    };
    /** Each team shown was asked for once, and what is shown is what the backend has. */
    const once = (page: Awaited<ReturnType<typeof site>>): void => {
      expect([...page.asked].sort()).toEqual([...page.names].sort());
      expect(page.shows()).toEqual(page.names.map(page.at));
      expect(page.settled()).toBe(true);
    };

    test(`one entry with a key of its own, the ${first} first`, async () => {
      const page = await site(FOLLOW_SHARE);
      const ends = await page.press();
      page.to('t-0', 2);
      await inTurn(() => ends(2), () => page.signals(['t-0']));
      once(page);
    });

    test(`one entry the page does not show, the ${first} first`, async () => {
      const page = await site(FOLLOW_SHARE);
      const ends = await page.press();
      page.to('elsewhere', 2);
      await inTurn(() => ends(2), () => page.signals(['elsewhere']));
      once(page);
    });

    test(`the whole call, by a version no entry has, the ${first} first`, async () => {
      const page = await site(LAST + 1);
      const ends = await page.press();
      for (const teamId of page.names) page.to(teamId, 2);
      await inTurn(() => ends(100), () => page.signals([], 100));
      once(page);
    });

    test(`the whole call, by the version each answer has, the ${first} first`, async () => {
      const page = await site(LAST + 1);
      const ends = await page.press();
      for (const teamId of page.names) page.to(teamId, 2);
      await inTurn(() => ends(2), () => page.signals([], 2));
      once(page);
    });

    test(`several entries at versions of their own, the ${first} first`, async () => {
      const page = await site(FOLLOW_SHARE);
      const ends = await page.press();
      page.to('t-0', 9);
      page.to('t-1', 2);
      page.to('t-2', 5);
      await inTurn(() => ends([9, 2, 5]), () => page.signals(['t-0', 't-1', 't-2']));
      once(page);
    });

    test(`joined with a later change of someone else's, the ${first} first`, async () => {
      const page = await site(FOLLOW_SHARE);
      const ends = await page.press();
      page.to('t-0', 3);
      // The action made 2. The registry joined that with the 3 that came after it, and sent the greater.
      await inTurn(() => ends(2), () => page.signals(['t-0']));
      once(page);
    });
  }

  // The one case that stays (0148): the key those entries follow never says which entry changed.
  test('but for the entries past the share, which a signal after the action asks once more', async () => {
    const page = await site(LAST + 1);
    const ends = await page.press();
    page.to(`t-${LAST}`, 2);
    await ends(2);
    await page.signals([`t-${LAST}`]);
    expect(page.asked).toHaveLength(page.names.length + 2);
    expect(page.asked.slice(-2)).toEqual([`t-${FOLLOW_SHARE}`, `t-${LAST}`]);
    expect(page.shows()).toEqual(page.names.map(page.at));
  });

  test('and an entry past the share that the action changed is asked once when the signal comes first', async () => {
    const page = await site(LAST + 1);
    const ends = await page.press();
    page.to(`t-${LAST}`, 2);
    await page.signals([`t-${LAST}`]);
    await ends(2);
    expect(page.asked.filter(teamId => teamId === `t-${LAST}`)).toHaveLength(1);
    expect(page.shows()).toEqual(page.names.map(page.at));
  });

  test('a change to an entry past the share, joined with a signal for the whole call that the page has, is not missed', async () => {
    const page = await site(LAST + 1);
    const ends = await page.press();
    await ends(100);
    page.asked.length = 0;
    page.to(`t-${LAST}`, 101);
    await page.signals([`t-${LAST}`], 100);
    expect(page.asked).toEqual([`t-${FOLLOW_SHARE}`, `t-${LAST}`]);
    expect(page.shows()).toEqual(page.names.map(page.at));
  });

  test('a signal for the whole call that is later than what the action made asks again, once', async () => {
    const page = await site(2);
    const ends = await page.press();
    await ends(100);
    page.to('t-0', 2);
    page.to('t-1', 2);
    page.asked.length = 0;
    await page.signals([], 101);
    expect(page.asked).toEqual(['t-0', 't-1']);
    expect(page.shows()).toEqual([2, 2]);
  });

  test('a request an earlier signal caused is not taken for one that has a later write', async () => {
    const page = await site(1);
    await page.signals([], 100);
    page.asked.length = 0;
    const ends = await page.press();
    page.to('t-0', 2);
    await ends(101);
    await page.signals([], 101);
    expect(page.asked).toEqual(['t-0']);
    expect(page.shows()).toEqual([2]);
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

describe('a site whose own code leaves out the value of a live key', () => {
  const held = globalThis as { document?: unknown };
  const LAYERS = Symbol.for('inregister.contract-layers');
  const made: ContractLayer[] = [];
  afterEach(() => {
    for (const layer of made.splice(0)) layer.close();
    delete held.document;
    delete (globalThis as Record<symbol, unknown>)[LAYERS];
  });

  /** Two signals to each of two layers on one page, what the console heard of `onSignal`, and how often the backend was asked. */
  async function hear(page: boolean, value: string | undefined): Promise<{ lines: string[]; asked: number }> {
    delete (globalThis as Record<symbol, unknown>)[LAYERS];
    // A server has none, also when a page was tried before it in the same test.
    delete held.document;
    if (page) held.document = {};
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined);
    const api = backend();
    try {
      for (const keepAs of ['one', 'two']) {
        const heard = new Set<(value?: string) => void>();
        const layer = layerOf(api, { keepAs, overlays: { subscribe: () => () => undefined } as never, follow: (_key, onSignal) => (heard.add(onSignal), () => void heard.delete(onSignal)) });
        made.push(layer);
        layer.query('team.list', { teamId: 't-1' }).subscribe(() => undefined);
        await wait(20);
        for (const _turn of [1, 2]) {
          [...heard][0]?.(value);
          await wait(20);
        }
      }
      return { lines: warn.mock.calls.map(([line]: unknown[]) => String(line)).filter((line: string) => line.includes('onSignal')), asked: api.asked.length };
    } finally {
      warn.mockRestore();
    }
  }

  test('is told once for the page, in plain words, and still asks at each signal', async () => {
    const { lines, asked } = await hear(true, undefined);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('onSignal(value)');
    expect(asked).toBe(6);
  });

  test('is not told so when the value is there, or on a server', async () => {
    expect((await hear(true, '1')).lines).toEqual([]);
    expect((await hear(false, undefined)).lines).toEqual([]);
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
