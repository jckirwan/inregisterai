import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));

type Seen = { drawn: Record<string, unknown>; actions: string[]; errors: string[] };
let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'removable-tag.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('a removable tag is a recipe, not a control the tag draws (#268, 0053, 0064)', () => {
  test('the tag card makes no control of its own, and the recipe is a composition', () => {
    expect(SAMPLE.entries['tag']?.alsoMakes).toBeUndefined();
    expect(SAMPLE.entries['tag']?.events).toBeUndefined();
    const card = SAMPLE.entries['removable-tag'];
    expect([card?.kind, card?.level]).toEqual(['composition', 'block']);
  });

  test('the icon button sits inside the tag after its words, named by the remove words, and the fill reaches the tag', () => {
    expect(seen.drawn).toEqual({ words: 'Red', inside: true, name: 'Remove red', fill: true, ownButtons: 0 });
    expect(seen.errors).toEqual([]);
  });

  test('pressing it raises remove, which the page ties to its own action', () => {
    expect(seen.actions).toEqual(['drop']);
  });
});
