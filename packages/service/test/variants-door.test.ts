import { afterAll, beforeEach, describe, expect, test } from 'bun:test';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileStore } from '../src/file-store.ts';
import { MAX_VARIANT_SET_BYTES, Registry } from '../src/registry.ts';
import { restore } from '../src/store.ts';
import { webBundle as webDefinition } from '../../generate/src/web.ts';

/** A variant set sent through the door (0063): the same door and check as any card. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const made: string[] = [];

function copySample(): { tmp: string; root: string } {
  const tmp = mkdtempSync(join(tmpdir(), 'inregister-variants-'));
  made.push(tmp);
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  return { tmp, root: join(tmp, 'definition') };
}

afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

const GOOD = { name: 'probe-badge-variants', kind: 'variants', block: 'badge', purpose: 'Probe looks for the badge.', variants: { quiet: { settings: { wash: 'muted' } }, loud: { settings: { wash: 'danger' } } } };
const codes = (answer: { problems: readonly { code: string }[] }): string[] => answer.problems.map(problem => problem.code);

let root = '';
let registry: Registry;
beforeEach(() => {
  root = copySample().root;
  registry = new Registry(root);
});

describe('a variant set through the door', () => {
  test('a good set is written to variants/, moves the version by one, and is found and got', () => {
    const before = registry.version;
    const answer = registry.register({ cards: [GOOD] as never });
    expect(answer.problems).toEqual([]);
    expect(answer.accepted).toBe(true);
    expect(answer.written).toContain(join('variants', 'probe-badge-variants.json'));
    expect(registry.version).toBe(before + 1);
    expect(JSON.parse(readFileSync(join(root, 'variants', 'probe-badge-variants.json'), 'utf8')).variants.quiet.settings.wash).toBe('muted');
    expect(registry.definition.entries['badge']?.props?.properties?.['variant']?.enum).toEqual(expect.arrayContaining(['quiet', 'loud']));
    expect(registry.findVariants('probe').map(set => set.name)).toEqual(['probe-badge-variants']);
    expect(registry.get('probe-badge-variants')?.card).toMatchObject({ block: 'badge', kind: 'variants' });
  });

  test('a page that uses the new variant in the same change passes, and one that names a missing one is refused', () => {
    const use = (variant: string): never => ({ cards: [GOOD], edits: [{ card: 'home-page', at: '0', append: { badge: { label: '#signup.name', variant } } }] }) as never;
    expect(codes(registry.register(use('nope'), { dryRun: true }))).toContain('IR105');
    expect(registry.register(use('quiet'), { dryRun: true }).problems.filter(problem => problem.severity === 'error')).toEqual([]);
  });

  test('the web definition a site follows over /live carries the set, and the version after is a change', () => {
    const was = JSON.stringify(webDefinition(registry.definition, {}));
    expect(registry.register({ cards: [GOOD] as never }).accepted).toBe(true);
    const now = JSON.parse(JSON.stringify(webDefinition(registry.definition, {}))) as { variants?: Record<string, Record<string, unknown>> };
    expect(was).not.toBe(JSON.stringify(now));
    expect(now.variants?.['badge']?.['quiet']).toEqual({ wash: 'muted' });
  });

  test('a registered set survives a restart on the file store', async () => {
    const store = await fileStore(`file:${join(root, '..', 'kept')}`);
    const kept = await restore(root, store);
    kept.follow(registry);
    expect(registry.register({ cards: [GOOD] as never }).accepted).toBe(true);
    await kept.settled();
    // A new machine: a fresh copy of the sample, then what the store kept laid back over it.
    const again = copySample();
    expect(existsSync(join(again.root, 'variants'))).toBe(false);
    const back = await restore(again.root, store);
    expect(back.restored).toContain(join('variants', 'probe-badge-variants.json'));
    const reloaded = new Registry(again.root);
    expect(Object.keys(reloaded.definition.variants ?? {})).toContain('probe-badge-variants');
    expect(reloaded.definition.entries['badge']?.props?.properties?.['variant']?.enum).toContain('quiet');
  });
});

describe('what the door refuses, with nothing written and the version unmoved', () => {
  const refused = (card: unknown, expected: string): void => {
    const before = registry.version;
    const answer = registry.register({ cards: [card] as never });
    expect(answer.accepted).toBe(false);
    expect(codes(answer)).toContain(expected);
    expect(registry.version).toBe(before);
    expect(existsSync(join(root, 'variants'))).toBe(false);
  };

  test('a raw value is IR175', () => {
    for (const raw of ['#ff0000', '12px', '0 0 4px red', 'red']) refused({ ...GOOD, variants: { bold: { settings: { wash: raw } } } }, 'IR175');
  });

  test('a block that is not registered is IR174', () => {
    refused({ ...GOOD, block: 'no-such-block' }, 'IR174');
    refused({ ...GOOD, block: 'home-page' }, 'IR174');
    refused({ ...GOOD, block: 'constructor' }, 'IR174');
  });

  test('a setting the block does not take, or the variant setting itself, is IR174', () => {
    refused({ ...GOOD, variants: { odd: { settings: { nothing: 'muted' } } } }, 'IR174');
    refused({ ...GOOD, variants: { odd: { settings: { variant: 'quiet' } } } }, 'IR174');
  });

  test('a set too large is refused', () => {
    const big = Object.fromEntries(Array.from({ length: 65 }, (_, index) => [`look-${index}`, { settings: { wash: 'muted' } }]));
    refused({ ...GOOD, variants: big }, 'IR900');
    refused({ ...GOOD, purpose: 'x'.repeat(MAX_VARIANT_SET_BYTES) }, 'IR900');
  });

  test('a set cannot replace another owner\'s: a recipe\'s, or a block\'s name', () => {
    refused({ ...GOOD, name: 'shadcn-badge-variants' }, 'IR900');
    refused({ ...GOOD, name: 'badge' }, 'IR900');
  });

  test('a set it wrote itself may be replaced, and a second set cannot give the same variant', () => {
    expect(registry.register({ cards: [GOOD] as never }).accepted).toBe(true);
    expect(registry.register({ cards: [{ ...GOOD, variants: { quiet: { settings: { wash: 'clear' } } } }] as never }).accepted).toBe(true);
    const twice = registry.register({ cards: [{ ...GOOD, name: 'probe-other-variants', variants: { quiet: { settings: { wash: 'muted' } } } }] as never });
    expect(twice.accepted).toBe(false);
    expect(codes(twice)).toContain('IR174');
  });

  test('names and values that try to break out of CSS, a file or a prototype are refused', () => {
    const attempts: unknown[] = [
      { ...GOOD, name: '../escape' },
      { ...GOOD, name: 'a/b' },
      { ...GOOD, name: 'x}</style><script>' },
      { ...GOOD, variants: { 'a}{b': { settings: { wash: 'muted' } } } },
      { ...GOOD, variants: { 'a;b': { settings: { wash: 'muted' } } } },
      { ...GOOD, variants: { '</style>': { settings: { wash: 'muted' } } } },
      { ...GOOD, variants: { __proto__x: { settings: { wash: 'muted' } } } },
      { ...GOOD, variants: { ok: { settings: { wash: 'muted}; body{display:none' } } } },
      { ...GOOD, variants: { ok: { settings: { wash: 'url(https://evil.test/x.png)' } } } },
      { ...GOOD, variants: { ok: { settings: { wash: 'expression(alert(1))' } } } },
      { ...GOOD, variants: { ok: { settings: { wash: '</style><script>alert(1)</script>' } } } },
      { ...GOOD, variants: { ok: { settings: { 'wash}': 'muted' } } } },
      { ...GOOD, variants: { ok: { settings: { constructor: 'muted' } } } },
      { ...GOOD, variants: { ok: { settings: { wash: { toString: 'x' } } } } },
      { ...GOOD, targets: { web: '../../etc/passwd' } },
    ];
    for (const attempt of attempts) {
      const answer = registry.register({ cards: [attempt] as never });
      expect(answer.accepted).toBe(false);
    }
    expect(existsSync(join(root, 'variants'))).toBe(false);
    expect(Object.keys(registry.definition.variants ?? {}).some(name => name.includes('probe'))).toBe(false);
  });
});
