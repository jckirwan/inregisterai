import { afterAll, afterEach, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plan } from '@inregister/definition/plan';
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

/** The sample with notes: a call that gives its version, and an action that says the version its change made. */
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
  const add = { takes: object({ text: { type: 'string' } }), returns: object({ version }) };
  edit('contract/backend.json', held => void Object.assign(held['paths'] as object, { '/v2/notes': { get: list, post: add } }));
  edit('contract/calls.json', held =>
    void Object.assign(held, {
      'notes.list': { purpose: 'The notes on a shelf.', backend: { method: 'GET', path: '/v2/notes' }, ...list, changes: { by: ['shelf'], version: 'version' } },
      'notes.add': { purpose: 'Adds a note.', backend: { method: 'POST', path: '/v2/notes' }, ...add },
    }),
  );
  writeFileSync(join(root, 'state', 'notes.json'), JSON.stringify({ purpose: 'Notes.', actions: { 'notes.add': { purpose: 'Adds a note.', takes: add.takes, call: 'notes.add', invalidates: ['notes.list'], version: 'version' } } }));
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

/** A page that shows one shelf's notes and follows the registry, and the backend behind both. */
async function pageOf(shelf: string) {
  const { registry, live } = await registryUp();
  const address = `http://127.0.0.1:${live.port}`;
  const { contract } = registry.definition;
  const notes: string[] = [];
  const asked: number[] = [];
  let letGo: (() => void) | undefined;
  const client = {
    async call(name: string, input: { text?: string }): Promise<unknown> {
      if (name === 'notes.list') {
        asked.push(notes.length);
        return { notes: [...notes], version: notes.length };
      }
      notes.push(input.text ?? '');
      const version = notes.length;
      // The change is there for all to read, and its answer is slow to come.
      await new Promise<void>(done => (letGo = done));
      return { version };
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
  const mine = createContractLayer({ client: client as never, state: contract.state, actions: contract.actions, calls: contract.calls, ...(contract.constraints === undefined ? {} : { constraints: contract.constraints }), plan: { owners: { notes: { provides: ['notes.add'], slices: [], hasCode: false, wait: 5000 } }, names: { 'notes.add': 'notes' }, always: ['notes'], pages: {} }, follow, keepAs: `changed-page-${shelf}` });
  layer = mine;
  ends.push(() => mine.close(), following);
  await until('the plan with its salt', () => salted);
  const query = mine.query('notes.list', { shelf });
  query.subscribe(() => undefined);
  await until('the first answer', () => query.get().status === 'ready');
  // The call's own key and the entry's, each with the count it stands at.
  await until('the keys to be followed', () => signals.size === 2 && [...signals.values()].every(signal => signal.last !== undefined));
  expect(asked).toEqual([0]);
  asked.length = 0;
  return {
    asked,
    get: () => query.get(),
    elsewhere: (text: string) => void notes.push(text),
    changed: async (version?: number): Promise<void> => {
      const reply = await fetch(`${address}/changed`, { method: 'POST', headers: { authorization: `Bearer ${BACKEND}`, 'content-type': 'application/json' }, body: JSON.stringify({ changes: [{ call: 'notes.list', where: { shelf }, ...(version === undefined ? {} : { version }) }] }) });
      expect(reply.status).toBe(202);
    },
    /** Waits until the page has heard the registry's next signal, and then long enough for any request it causes. */
    hears: async (work: () => Promise<void>): Promise<void> => {
      const before = [...signals.values()].map(signal => signal.last).join();
      await work();
      await until('the signal', () => [...signals.values()].map(signal => signal.last).join() !== before);
      await Bun.sleep(QUIET);
    },
    write: async (text: string) => {
      const outcome = mine.run({ action: 'notes.add', args: { text } });
      await until('the write to arrive', () => letGo !== undefined);
      return async (): Promise<void> => {
        letGo?.();
        letGo = undefined;
        expect((await outcome).status).toBe('done');
      };
    },
  };
}

afterEach(() => {
  for (const end of ends.splice(0)) end();
});
afterAll(async () => {
  await (await started)?.live.close();
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

test('a signal with the version the page holds asks nothing', async () => {
  const page = await pageOf('same');
  await page.hears(() => page.changed(0));
  expect(page.asked).toEqual([]);
  expect(page.get()).toMatchObject({ status: 'ready', stale: false, fetching: false });
});

test('a signal with another version asks once, and the page has it', async () => {
  const page = await pageOf('other');
  page.elsewhere('sea');
  await page.hears(() => page.changed(1));
  expect(page.asked).toEqual([1]);
  expect(page.get()).toMatchObject({ value: { notes: ['sea'], version: 1 }, stale: false });
});

test('a signal with no version asks once, whatever the page holds', async () => {
  const page = await pageOf('bare');
  await page.hears(() => page.changed());
  expect(page.asked).toEqual([0]);
});

test('an action and its signal are one request, the signal first', async () => {
  const page = await pageOf('signal-first');
  const answer = await page.write('sky');
  await page.hears(() => page.changed(1));
  expect(page.asked).toEqual([1]);
  await answer();
  await Bun.sleep(QUIET);
  expect(page.asked).toEqual([1]);
  expect(page.get()).toMatchObject({ value: { notes: ['sky'], version: 1 }, stale: false });
});

test('an action and its signal are one request, the answer first', async () => {
  const page = await pageOf('answer-first');
  const answer = await page.write('sun');
  await answer();
  await page.hears(() => page.changed(1));
  expect(page.asked).toEqual([1]);
  expect(page.get()).toMatchObject({ value: { notes: ['sun'], version: 1 }, stale: false });
});
