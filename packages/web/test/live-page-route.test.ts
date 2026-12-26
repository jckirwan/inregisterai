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
});
