import { afterAll, afterEach, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plan } from '@inregister/definition/plan';
import { FOLLOW_SHARE } from '../../web/src/contract/cache.ts';
import { createContractLayer } from '../../web/src/contract/layer.ts';
import type { ContractLayer } from '../../web/src/contract/layer.ts';
import { followRegistry } from '../../web/src/follow.ts';
import type { Following } from '../../web/src/follow.ts';
import { SOURCE_LIVE } from '../src/cli.ts';
import type { Live } from '../src/live.ts';
import { Registry } from '../src/registry.ts';
import { startLiveFor } from '../src/serve.ts';

/**
 * A backend tells a real registry its data changed, and a page that follows the registry over `/live` asks again only when
 * it lacks that version (#459, 0148). The two halves have tests of their own: `changed.test.ts` here, and
 * `one-request.test.ts` in `packages/web`. This holds them to one another.
 */

setDefaultTimeout(60_000);

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const BACKEND = 'backend-key-for-tests';
/** Longer than the registry holds signals back to join them, so a request that should not come has had time to. */
const QUIET = 700;
const made: string[] = [];
const ends: (() => unknown)[] = [];

/** The sample with notes: a call that gives its version, an action that says the version its change made, and one that says several. */
function sampleWithNotes(): string {
  mkdirSync(join(ROOT, 'generated'), { recursive: true });
  const tmp = join(ROOT, 'generated', `test-changed-page-${crypto.randomUUID().slice(0, 8)}`);
  made.push(tmp);
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  // The code paths of the copied cards still reach the product.
  for (const [folder, from, to] of [
    [join(tmp, 'definition', 'atoms'), '"../../packages/', '"../../../../packages/'],
    [join(tmp, 'definition', 'behaviours'), '"../../packages/', '"../../../../packages/'],
    [join(tmp, 'registered'), "'../../packages/", "'../../../../packages/"],
  ] as const) {
    for (const file of readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter(name => name.endsWith('.json') || name.endsWith('.ts'))) {
      const text = readFileSync(join(folder, file), 'utf8');
      if (text.includes(from)) writeFileSync(join(folder, file), text.replaceAll(from, to));
    }
  }
  const root = realpathSync(join(tmp, 'definition'));
  const edit = (file: string, change: (held: Record<string, unknown>) => void): void => {
    const held = JSON.parse(readFileSync(join(root, file), 'utf8')) as Record<string, unknown>;
    change(held);
    writeFileSync(join(root, file), `${JSON.stringify(held, null, 2)}\n`);
  };
  const object = (properties: object): object => ({ type: 'object', properties, required: Object.keys(properties) });
  const version = { type: 'integer' };
  const list = { takes: object({ shelf: { type: 'string' } }), returns: object({ notes: { type: 'array', items: { type: 'string' } }, version }) };
  const add = { takes: object({}), returns: object({ version }) };
  const move = { takes: object({}), returns: object({ versions: { type: 'array', items: version } }) };
  edit('contract/backend.json', held => void Object.assign(held['paths'] as object, { '/v2/notes': { get: list, post: add }, '/v2/notes/moves': { post: move } }));
  edit('contract/calls.json', held =>
    void Object.assign(held, {
      'notes.list': { purpose: 'The notes on a shelf.', backend: { method: 'GET', path: '/v2/notes' }, ...list, changes: { by: ['shelf'], version: 'version' } },
      'notes.add': { purpose: 'Adds a note.', backend: { method: 'POST', path: '/v2/notes' }, ...add },
      'notes.move': { purpose: 'Moves notes between shelves.', backend: { method: 'POST', path: '/v2/notes/moves' }, ...move },
    }),
  );
  writeFileSync(join(root, 'state', 'notes.json'), JSON.stringify({
    purpose: 'Notes.',
    actions: {
      'notes.add': { purpose: 'Adds a note.', takes: add.takes, call: 'notes.add', invalidates: ['notes.list'], version: 'version' },
      'notes.move': { purpose: 'Moves notes.', takes: move.takes, call: 'notes.move', invalidates: ['notes.list'], version: 'versions' },
    },
  }));
  return root;
}

const until = async (what: string, check: () => boolean): Promise<void> => {
  const end = Date.now() + 10_000;
  while (!check()) {
    if (Date.now() > end) throw new Error(`timed out: ${what}`);
    await Bun.sleep(5);
  }
};

let started: Promise<{ registry: Registry; live: Live }> | undefined;
/** One registry for the file, taken through its own check. */
const registryUp = () =>
  (started ??= (async () => {
    const registry = new Registry(sampleWithNotes());
    expect(registry.problems.filter(problem => problem.severity === 'error')).toEqual([]);
    return { registry, live: await startLiveFor(registry, SOURCE_LIVE, { public: { hosts: ['demo.example'], backendKey: BACKEND } }) };
  })());

/** The backend's one count of changes, for every shelf. So a version is never used twice, and one for the whole call is greater than any before it. */
let rev = 0;

/** A page that shows some shelves' notes and follows the registry, and the backend behind both. */
async function pageOf(name: string, shown = 1) {
  const { registry, live } = await registryUp();
  const address = `http://127.0.0.1:${live.port}`;
  const { contract } = registry.definition;
  const shelves = Array.from({ length: shown }, (_, index) => `${name}-${index}`);
  const versions = new Map(shelves.map(shelf => [shelf, (rev += 1)]));
  const at = (shelf: string): number => versions.get(shelf) ?? 0;
  const change = (shelf: string): number => {
    versions.set(shelf, (rev += 1));
    return rev;
  };
  const asked: string[] = [];
  let letGo: ((answer: unknown) => void) | undefined;
  const client = {
    async call(call: string, input: { shelf: string }): Promise<unknown> {
      // A write is there for all to read as it arrives, and its answer is slow to come.
      if (call !== 'notes.list') return new Promise(done => (letGo = done));
      asked.push(input.shelf);
      return { notes: [`as of ${at(input.shelf)}`], version: at(input.shelf) };
    },
  };

  // The way a site follows a key (`followKey` in the demo site): the first value is where the count stands, and each after it is news.
  const signals = new Map<string, { last?: string; listeners: Set<(value?: string) => void> }>();
  let layer: ContractLayer | undefined;
  let salted = false;
  const following: Following = followRegistry(address, {
    keys: ['plan'],
    onState: ({ key, value }) => {
      if (key === 'plan') {
        const plan = JSON.parse(value) as Plan;
        layer?.setPlan(plan);
        salted = plan.salt !== undefined;
        return;
      }
      const signal = signals.get(key);
      if (signal === undefined) return;
      const news = signal.last !== undefined && signal.last !== value;
      signal.last = value;
      if (news) for (const listener of signal.listeners) listener(value);
    },
  });
  const follow = (key: string, onSignal: (value?: string) => void): (() => void) => {
    const signal = signals.get(key) ?? { listeners: new Set() };
    if (!signals.has(key)) following.subscribe([key]);
    signals.set(key, signal);
    signal.listeners.add(onSignal);
    return () => {
      signal.listeners.delete(onSignal);
      if (signal.listeners.size > 0) return;
      signals.delete(key);
      following.unsubscribe([key]);
    };
  };
  const mine = createContractLayer({ client: client as never, state: contract.state, actions: contract.actions, calls: contract.calls, ...(contract.constraints === undefined ? {} : { constraints: contract.constraints }), plan: { owners: { notes: { provides: ['notes.add', 'notes.move'], slices: [], hasCode: false, wait: 5000 } }, names: { 'notes.add': 'notes', 'notes.move': 'notes' }, always: ['notes'], pages: {} }, follow, keepAs: `changed-page-${name}` });
  layer = mine;
  ends.push(() => mine.close(), following);
  await until('the plan with its salt', () => salted);
  const queries = shelves.map(shelf => mine.query('notes.list', { shelf }));
  for (const query of queries) query.subscribe(() => undefined);
  await until('the first answers', () => queries.every(query => query.get().status === 'ready'));
  // The call's own key, one for each entry up to the share, and `any` for those past it. Each with the count it stands at.
  const keys = 1 + Math.min(shown, FOLLOW_SHARE) + (shown > FOLLOW_SHARE ? 1 : 0);
  await until('the keys to be followed', () => signals.size === keys && [...signals.values()].every(signal => signal.last !== undefined));
  expect(asked).toEqual(shelves);
  asked.length = 0;
  const tell = (changes: readonly { shelf?: string; version?: number }[]): Promise<Response> =>
    fetch(`${address}/changed`, {
      method: 'POST',
      headers: { authorization: `Bearer ${BACKEND}`, 'content-type': 'application/json' },
      body: JSON.stringify({ changes: changes.map(({ shelf, version }) => ({ call: 'notes.list', ...(shelf === undefined ? {} : { where: { shelf } }), ...(version === undefined ? {} : { version }) })) }),
    });
  return {
    shelves,
    asked,
    at,
    /** The backend changes a shelf, and gives the version it made. */
    change,
    tell,
    /** Tells the registry of each change in a message of its own. */
    changed: async (...changes: { shelf?: string; version: number }[]): Promise<void> => {
      for (const one of changes) expect((await tell([one])).status).toBe(202);
    },
    /** Waits until the page has heard the registry's next signal, and then long enough for any request it causes. */
    hears: async (work: () => Promise<void>): Promise<void> => {
      const heard = (): string => [...signals.values()].map(signal => signal.last).join();
      const before = heard();
      await work();
      await until('the signal', () => heard() !== before);
      await Bun.sleep(QUIET);
    },
    /** Runs an action. Give the answer its write has to what comes back. */
    write: async (action: 'notes.add' | 'notes.move' = 'notes.add') => {
      const outcome = mine.run({ action, args: {} });
      await until('the write to arrive', () => letGo !== undefined);
      return async (answer: unknown): Promise<void> => {
        letGo?.(answer);
        letGo = undefined;
        expect((await outcome).status).toBe('done');
        await Bun.sleep(QUIET);
      };
    },
    /** What is shown is what the backend has, and nothing is on its way. */
    isNew: (): void => {
      for (const [index, query] of queries.entries()) expect(query.get()).toMatchObject({ status: 'ready', stale: false, fetching: false, value: { version: at(shelves[index] as string) } });
    },
  };
}

afterEach(async () => {
  for (const end of ends.splice(0)) end();
  // The registry counts the keys an address follows, so it hears that this page has gone before the next one comes.
  await Bun.sleep(100);
});
afterAll(async () => {
  await (await started)?.live.close();
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

test('a signal with the version the page holds asks nothing', async () => {
  const page = await pageOf('same');
  const [shelf] = page.shelves as [string];
  await page.hears(() => page.changed({ shelf, version: page.at(shelf) }));
  expect(page.asked).toEqual([]);
  page.isNew();
});

test('a signal with another version asks once, and the page has it', async () => {
  const page = await pageOf('other');
  const [shelf] = page.shelves as [string];
  await page.hears(() => page.changed({ shelf, version: page.change(shelf) }));
  expect(page.asked).toEqual([shelf]);
  page.isNew();
});

test('a signal with no version is refused, and reaches no page', async () => {
  const page = await pageOf('bare');
  const [shelf] = page.shelves as [string];
  page.change(shelf);
  for (const one of [{ shelf }, {}]) expect((await page.tell([one])).status).toBe(400);
  await Bun.sleep(QUIET);
  expect(page.asked).toEqual([]);
});

for (const first of ['signal', 'answer'] as const) {
  /** The write's answer and the registry's signals, in the order the test is for. */
  const inTurn = async (page: Awaited<ReturnType<typeof pageOf>>, answer: () => Promise<void>, signals: () => Promise<void>): Promise<void> => {
    if (first === 'answer') await answer();
    await page.hears(signals);
    if (first === 'signal') await answer();
    // The action marks every shelf old, so each is asked for, and once.
    expect([...page.asked].sort()).toEqual([...page.shelves].sort());
    page.isNew();
  };

  test(`an action and its signal are one request, the ${first} first`, async () => {
    const page = await pageOf(`${first}-one`);
    const [shelf] = page.shelves as [string];
    const answer = await page.write();
    const version = page.change(shelf);
    await inTurn(page, () => answer({ version }), () => page.changed({ shelf, version }));
  });

  test(`an action that changed two entries, and their signals, ask each once, the ${first} first`, async () => {
    const page = await pageOf(`${first}-list`, 3);
    const [one, two] = page.shelves as [string, string];
    const answer = await page.write('notes.move');
    const versions = [page.change(one), page.change(two)] as const;
    await inTurn(page, () => answer({ versions }), () => page.changed({ shelf: one, version: versions[0] }, { shelf: two, version: versions[1] }));
  });

  test(`an action and a signal for the whole call ask each entry once, also past the share, the ${first} first`, async () => {
    const page = await pageOf(`${first}-whole`, FOLLOW_SHARE + 2);
    const answer = await page.write();
    for (const shelf of page.shelves) page.change(shelf);
    const version = (rev += 1);
    await inTurn(page, () => answer({ version }), () => page.changed({ version }));
  });

  test(`an action and a later change signalled with it are one request, the ${first} first`, async () => {
    const page = await pageOf(`${first}-joined`);
    const [shelf] = page.shelves as [string];
    const answer = await page.write();
    const version = page.change(shelf);
    const later = page.change(shelf);
    // They reach the registry the wrong way round, and it sends the greater.
    await inTurn(page, () => answer({ version }), () => page.changed({ shelf, version: later }, { shelf, version }));
  });
}

// The case that stays (0148). The key those entries follow never says which one changed, so that nobody can watch them.
test('an entry past the share is asked once when the signal comes first, and once more when it comes after', async () => {
  for (const first of ['signal', 'answer'] as const) {
    const page = await pageOf(`past-${first}`, FOLLOW_SHARE + 1);
    const shelf = page.shelves.at(-1) as string;
    const answer = await page.write();
    const version = page.change(shelf);
    if (first === 'answer') await answer({ version });
    await page.hears(() => page.changed({ shelf, version }));
    if (first === 'signal') await answer({ version });
    expect(page.asked.filter(one => one === shelf)).toHaveLength(first === 'signal' ? 1 : 2);
    expect(page.asked).toHaveLength(page.shelves.length + (first === 'signal' ? 0 : 1));
    page.isNew();
    for (const end of ends.splice(0)) end();
    await Bun.sleep(100);
  }
});

test('an entry past the share does not miss its change when the whole call is signalled in the same moment', async () => {
  const page = await pageOf('both', FOLLOW_SHARE + 1);
  const shelf = page.shelves.at(-1) as string;
  const answer = await page.write();
  const whole = (rev += 1);
  await answer({ version: whole });
  page.asked.length = 0;
  const version = page.change(shelf);
  // The page has what the whole call's signal is about. Nothing but the bare count tells it of the entry.
  await page.hears(async () => expect((await page.tell([{ version: whole }, { shelf, version }])).status).toBe(202));
  expect(page.asked).toEqual([shelf]);
  page.isNew();
});
