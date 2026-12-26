/** A page taken live never carries a visitor's value into what the site as built holds as public (0060, 0124). */
import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

import { createContractLayer } from '../src/contract/layer.ts';

interface Row {
  readonly pressed: boolean;
  readonly beforeLeaving: boolean;
  readonly left: boolean;
  readonly held: boolean;
  readonly door: string[];
  readonly said: number;
  readonly readFirst: boolean;
  readonly askedAgain: number;
}
let seen: { report: Record<string, Row>; unmarked: string[] };

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'live-page-route.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  try {
    seen = JSON.parse(lines[lines.length - 1] ?? '') as typeof seen;
  } catch {
    throw new Error(run.stderr.toString() || run.stdout.toString());
  }
}, 120_000);

test('the door refuses the page while the slice is not marked, so only the mark brings it in', () => {
  expect(seen.unmarked).toEqual(['IR670']);
});

const CHANGES = [
  'the slice the press writes is marked as theirs',
  'the action no longer writes the public slice',
  'the call the page shows is marked as theirs',
  'the call the page shows goes to the visitor’s API',
];

describe.each(['followDefinition', 'followRegistry'])('%s', path => {
  test.each(CHANGES)('%s: nothing of theirs outlives sign-out', how => {
    const row = seen.report[`${path}: ${how}`]!;
    // The registry would take each of these: the door finds nothing wrong with the definition as a whole.
    expect(row.door).toEqual([]);
    expect({ beforeLeaving: row.beforeLeaving, left: row.left, held: row.held }).toEqual({ beforeLeaving: false, left: false, held: false });
  });

  test.each(CHANGES)('%s: the contract is read before the page that came with it is drawn or asks anything', how => {
    const row = seen.report[`${path}: ${how}`]!;
    expect(row.readFirst).toBe(true);
    if (how.startsWith('the call')) expect(row.askedAgain).toBe(0);
    // `followDefinition` takes the new action here, so nothing is left to shut.
    const taken = path === 'followDefinition' && how === 'the action no longer writes the public slice';
    expect(row.said > 0).toBe(!taken);
  });
});

describe('newer app state taken with no page', () => {
  const shape = { type: 'object', properties: { name: { type: 'string' } } };
  const contract = (note: Record<string, unknown>) =>
    ({
      state: { note: { purpose: 'x', shape, initial: { name: '' }, ...note } },
      actions: { 'note.save': { purpose: 'x', sets: { 'note.name': { $bind: 'args.name' } } } },
      calls: {},
    }) as never;
  const plan = { owners: { note: { provides: ['note', 'note.save'], slices: ['note'], hasCode: false, wait: 500 } }, names: { note: 'note', 'note.save': 'note' }, always: ['note'], pages: {} } as never;
  const layerOf = (source: string) => {
    const built = contract({}) as { state: never; actions: never };
    return createContractLayer({ state: built.state, actions: built.actions, plan, apis: { me: { purpose: 'x', base: 'x', session: { source } } } as never, client: { session: async () => ({ signedIn: true, subject: 'a' }) } as never });
  };
  const save = (layer: ReturnType<typeof createContractLayer>, name: string) => layer.run({ action: 'note.save', args: { name } });

  test('a slice marked there takes no write until a build, and a later state does not open it', async () => {
    const layer = layerOf('visitor-session');
    await save(layer, 'public');
    layer.setContract(contract({ visitor: true }), plan);
    expect((await save(layer, 'theirs')).status).toBe('error');
    layer.setContract(contract({}), plan);
    expect((await save(layer, 'theirs')).status).toBe('error');
    layer.state.set({ ...layer.state.get(), note: { name: 'theirs' } });
    expect(layer.state.get()['note']).toEqual({ name: 'public' });
    layer.close();
  });

  test('a site with no sign-in is left alone', async () => {
    const layer = layerOf('none');
    layer.setContract(contract({ visitor: true }), plan);
    expect((await save(layer, 'words')).status).toBe('done');
    layer.close();
  });

  test('an action is shut only for an input the registry no longer writes to public state', async () => {
    const saves = (sets: Record<string, unknown>, more: Record<string, unknown> = {}) => ({ purpose: 'x', sets, ...more });
    const name = { $bind: 'args.name' };
    const builtSets = { 'note.name': name, 'note.open': true };
    const of = (action: unknown, marked = {}) => ({ state: { note: { purpose: 'x', shape, initial: { name: '' } }, other: { purpose: 'x', shape, initial: { name: '' }, ...marked } }, actions: { 'note.save': action }, calls: {} }) as never;
    const status = async (offered: unknown, marked = {}) => {
      const layer = createContractLayer({ ...(of(saves(builtSets)) as { state: never; actions: never }), plan: { ...(plan as object), owners: { note: { provides: ['note', 'other', 'note.save'], slices: ['note', 'other'], hasCode: false, wait: 500 } }, names: { note: 'note', other: 'note', 'note.save': 'note' } } as never, apis: { me: { purpose: 'x', base: 'x', session: { source: 'visitor-session' } } } as never, client: { session: async () => ({ signedIn: true, subject: 'a' }) } as never });
      layer.heed(of(offered, marked));
      const outcome = await save(layer, 'typed');
      layer.close();
      return outcome.status;
    };
    // Another fixed value, another field, or one input more: the door has judged "name" as public already.
    expect(await status(saves({ 'note.name': name, 'note.open': false }))).toBe('done');
    expect(await status(saves({ 'other.name': name }))).toBe('done');
    expect(await status(saves({ 'note.name': name, 'other.name': { $bind: 'args.more' } }))).toBe('done');
    // Written nowhere, or only where the registry has it as the visitor's: a page may now give theirs.
    expect(await status(saves({ 'note.open': true }))).toBe('error');
    expect(await status(saves({ 'other.name': name }, {}), { visitor: true })).toBe('error');
    // Passed on in place of written.
    expect(await status(saves({}, { runs: [{ action: 'note.other', args: { name } }] }))).toBe('error');
  });

  /** A layer over plain slices, with a sign-in, and one action that writes "args.name" at `path`. */
  const over = (state: Record<string, unknown>, path: string) => {
    const names = Object.keys(state);
    const written = (slices: Record<string, unknown>) => ({ state: slices, actions: { 'note.save': { purpose: 'x', sets: { [path]: { $bind: 'args.name' } } } }, calls: {} }) as never;
    const owners = { owners: { note: { provides: [...names, 'note.save'], slices: names, hasCode: false, wait: 500 } }, names: Object.fromEntries([...names, 'note.save'].map(name => [name, 'note'])), always: ['note'], pages: {} } as never;
    const layer = createContractLayer({ ...(written(state) as { state: never; actions: never }), plan: owners, apis: { me: { purpose: 'x', base: 'x', session: { source: 'visitor-session' } } } as never, client: { session: async () => ({ signedIn: true, subject: 'a' }) } as never });
    return { layer, written, owners };
  };
  const plain = (more: Record<string, unknown> = {}) => ({ purpose: 'x', shape: { type: 'object' }, initial: {}, ...more });

  test('a wider slice marked there shuts the public one inside it, and leaves the visitor\'s own beside it open', async () => {
    const { layer, written } = over({ 'my.note': plain(), 'my.list': plain({ visitor: true }) }, 'my.note.name');
    layer.heed(written({ my: plain({ visitor: true }) }));
    expect((await save(layer, 'theirs')).status).toBe('error');
    layer.state.set({ my: { note: { name: 'theirs' }, list: {} } });
    expect(JSON.stringify(layer.state.get()['my'])).not.toContain('theirs');
    layer.close();
  });

  test('a shut place that held nothing takes no first write, and what is beside it does', () => {
    const { layer, written } = over({ note: plain() }, 'note.name');
    layer.heed(written({ note: plain(), 'note.secret': plain({ visitor: true }) }));
    layer.state.set({ ...layer.state.get(), note: { secret: { name: 'theirs' }, open: true } });
    expect(layer.state.get()['note']).toEqual({ open: true });
    layer.close();
  });

  test('a contract read before newer app state was taken is read again after it', async () => {
    const { layer, owners } = over({ note: plain(), other: plain() }, 'note.name');
    const sets = (path: string) => ({ state: { note: plain(), other: plain() }, actions: { 'note.save': { purpose: 'x', sets: { [path]: { $bind: 'args.name' } } } }, calls: {} }) as never;
    const first = sets('note.name');
    layer.heed(first);
    layer.setContract({ ...(sets('note.name') as object), actions: { 'note.save': { purpose: 'x', sets: { 'note.name': { $bind: 'args.more' } } } } } as never, owners);
    expect((await layer.run({ action: 'note.save', args: { more: 'typed' } })).status).toBe('done');
    layer.heed(first);
    expect((await layer.run({ action: 'note.save', args: { more: 'theirs' } })).status).toBe('error');
    layer.close();
  });

  test('an input the build keeps in the address and the registry does not is shut, with a sign-in or without', async () => {
    for (const source of ['visitor-session', 'none']) {
      const search = (address?: unknown) => ({ purpose: 'x', shape, initial: { name: '' }, ...(address === undefined ? {} : { address }) });
      const of = (state: Record<string, unknown>, path: string) => ({ state, actions: { 'note.save': { purpose: 'x', sets: { [path]: { $bind: 'args.name' } } } }, calls: {} }) as never;
      const status = async (path: string, address: unknown) => {
        const built = of({ note: search({ name: 'q' }) }, 'note.name') as { state: never; actions: never };
        const layer = createContractLayer({ ...built, plan, apis: { me: { purpose: 'x', base: 'x', session: { source } } } as never, client: { session: async () => ({ signedIn: true, subject: 'a' }) } as never });
        layer.heed(of({ note: search(address), other: search() }, path));
        const outcome = await save(layer, 'typed');
        layer.close();
        return outcome.status;
      };
      expect(await status('note.name', { name: 'q' })).toBe('done');
      expect(await status('other.name', { name: 'q' })).toBe('error');
      expect(await status('note.name', undefined)).toBe('error');
    }
  });

  test('an input handed on by "runs" into the address is shut the same way, with a sign-in or without', async () => {
    const name = { $bind: 'args.name' };
    const pass = (value: unknown) => ({ runs: [{ action: 'find.put', with: { name: value } }] });
    const slices = { note: { purpose: 'x', shape, initial: { name: '' } }, find: { purpose: 'x', shape, initial: { name: '' }, address: { name: 'q' } } };
    const of = (save: Record<string, unknown>) => ({ state: slices, actions: { 'note.save': { purpose: 'x', ...save }, 'find.put': { purpose: 'x', sets: { 'find.name': name } } }, calls: {} }) as never;
    const owners = { owners: { note: { provides: ['note', 'note.save'], slices: ['note'], hasCode: false, wait: 500 }, find: { provides: ['find', 'find.put'], slices: ['find'], hasCode: false, wait: 500 } }, names: { note: 'note', 'note.save': 'note', find: 'find', 'find.put': 'find' }, always: ['note', 'find'], pages: {} } as never;
    for (const source of ['visitor-session', 'none']) {
      const status = async (offered: Record<string, unknown>) => {
        const layer = createContractLayer({ ...(of(pass(name)) as { state: never; actions: never }), plan: owners, apis: { me: { purpose: 'x', base: 'x', session: { source } } } as never, client: { session: async () => ({ signedIn: true, subject: 'a' }) } as never });
        layer.heed(of(offered));
        const outcome = await save(layer, 'typed');
        layer.close();
        return outcome.status;
      };
      expect(await status(pass(name))).toBe('done');
      expect(await status({ sets: { 'note.name': name } })).toBe('error');
      expect(await status({ sets: { 'note.name': name }, ...pass('fixed') })).toBe('error');
    }
  });
});
