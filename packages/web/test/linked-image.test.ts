import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));

type Link = { anchors: number; href: string | null; target: string | null; alts: (string | null)[]; hint: string | null; ownLinksInImage: number };
type Seen = { urls: Record<string, string | null>; links: Link[]; helper: Record<string, unknown>; errors: string[] };
let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'linked-image.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('a picture that opens its own file is a recipe, not a link the image draws (#268, 0053, 0068)', () => {
  test('the image card makes no control, and the recipe is a composition over outside-link and image', () => {
    expect(SAMPLE.entries['image']?.alsoMakes).toBeUndefined();
    const card = SAMPLE.entries['linked-image'];
    expect([card?.kind, card?.level]).toEqual(['composition', 'block']);
    expect(JSON.stringify(card?.composition)).toContain('picture-file');
  });

  test('the link goes to the picture file, is named by its alt text, and opens a new window with its words', () => {
    expect(seen.urls['landscape']).toBeTruthy();
    const [landscape] = seen.links;
    expect(landscape?.anchors).toBe(1);
    expect(landscape?.href).toBe(seen.urls['landscape'] ?? '');
    expect(landscape?.target).toBe('_blank');
    expect(landscape?.alts.every(alt => alt !== null && alt !== '')).toBe(true);
    expect(landscape?.hint).toBe('opens in a new window');
    expect(landscape?.ownLinksInImage).toBe(0);
    expect(seen.errors).toEqual([]);
  });

  test('with a brand it opens that brand own picture; without one, the picture every brand shows', () => {
    expect(seen.urls['logoB']).not.toBe(seen.urls['logoDefault']);
    expect(seen.links[1]?.href).toBe(seen.urls['logoB'] ?? '');
    expect(seen.links[2]?.href).toBe(seen.urls['logoDefault'] ?? '');
    expect(seen.links[2]?.target).toBeNull();
  });

  test('picture-file reads the image registry only: a brand with no picture of its own falls back, an unknown name gives nothing', () => {
    expect(seen.helper).toEqual({ landscape: seen.urls['landscape'], logoB: seen.urls['logoB'], logoNoSuchBrand: seen.urls['logoDefault'], missing: '' });
  });
});
