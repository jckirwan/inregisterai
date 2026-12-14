import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));

type Seen = Record<string, Record<string, unknown>> & { errors: string[] };
let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'lightbox.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

const has = (list: unknown, ...names: string[]): void => {
  for (const name of names) expect(list as string[]).toContain(name);
};

describe('the lightbox, a composition of atoms and behaviours (0053)', () => {
  test('its card is a composition with no code and no passes, and keeps its settings and words', () => {
    const card = SAMPLE.entries['lightbox'];
    expect([card?.kind, card?.level, 'passes' in (card ?? {}), card?.targets]).toEqual(['composition', 'molecule', false, undefined]);
    expect(Object.keys((card?.props as { properties?: object } | undefined)?.properties ?? {}).sort()).toEqual(['backdropblur', 'backing', 'fit', 'name', 'padding', 'picture', 'ratio', 'round', 'tap', 'width']);
    expect(Object.keys(card?.text ?? {})).toEqual(['openlabel', 'closelabel']);
  });

  test('the picture is drawn like the image block, with its shape and width, and a named button on its corner', () => {
    const before = seen['before'] as Record<string, Record<string, unknown>>;
    has(before['layer'], 'ir:relative', 'ir-width-card', 'ir:max-w-full', 'ir-inset-2');
    has(before['thumbImage'], 'ir-width-full', 'ir:cursor-zoom-in');
    expect(before['thumb']?.['src']).toMatch(/^\/assets\/files\//);
    has(before['thumb']?.['classes'], 'ir-ratio-wide', 'ir-backing-raised', 'ir:w-full');
    expect(before['opener']).toEqual({ label: 'Show the picture full size', icon: 'zoom-in', tap: true });
  });

  test('the shut full view holds its picture, so it neither loads nor keeps the page waiting', () => {
    const full = (seen['before'] as Record<string, Record<string, unknown>>)['full'];
    expect(full?.['src']).toBeNull();
    expect(full?.['held']).toMatch(/^\/assets\/files\//);
  });

  test('the full view is an overlay named by the picture, with its own close button, on the blur step named', () => {
    const before = seen['before'] as Record<string, Record<string, unknown>>;
    const view = before['view'];
    expect(view?.['open']).toBe(false);
    expect(view?.['labelledBy']).toBe(true);
    expect(view?.['name']).toBe('A hill under a pale sun.');
    has(view?.['classes'], 'ir-backdropblur-soft', 'ir:bg-ir-overlay');
    // The padding is the body's, the one part it holds: a top and a footer with nothing in them take no room.
    has(view?.['body'], 'ir-padding-3');
    expect(before['closeLabel']).toBe('Close' as never);
  });

  test('the button opens the full view and the picture loads; closing it puts focus back on the button', () => {
    expect(seen['open']).toMatchObject({ open: true, held: null });
    expect(String(seen['open']?.['src'])).toMatch(/^\/assets\/files\//);
    expect(seen['closed']).toMatchObject({ open: false, focus: true });
  });

  test('pressing the picture opens it too, and Escape closes it', () => {
    expect(seen['picturePress']).toEqual({ open: true });
    expect(seen['escape']).toEqual({ open: false });
  });

  test('two on one page keep their own full views', () => {
    expect(seen['two']).toEqual({ first: false, second: true });
  });

  test('nothing is said on the console', () => {
    expect(seen.errors).toEqual([]);
  });
});
