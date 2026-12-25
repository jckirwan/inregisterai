import { beforeAll, describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** A site's own atom (#375): what it is handed that no attribute can hold, and a change of brand. */
let seen: Record<string, unknown>;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'own-atoms.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  expect(run.stderr.toString()).toBe('');
  seen = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) ?? '{}') as Record<string, unknown>;
}, 60_000);

describe('a list handed to an atom', () => {
  test('reaches it as a list, set before or after the element is defined', () => {
    expect([seen['early'], seen['again']]).toEqual(['a,b', 'c']);
  });

  test('is never turned into text by the atom, and the newer of a list and an attribute wins', () => {
    expect([seen['object'], seen['attribute'], seen['back'], seen['cleared']]).toEqual(['text:[object Object]', 'text:plain', ['d', false], 'text:']);
  });
});

describe('a new brand', () => {
  test('draws again an atom that reads it in script: on the event, on data-brand and from a followed registry', () => {
    expect([seen['event'], seen['dataBrand'], seen['followed']]).toEqual([1, 1, 1]);
  });

  test('draws nothing for another key, or for an atom that left the page', () => {
    expect([seen['otherKey'], seen['removed']]).toEqual([0, 0]);
  });
});

describe('a bound list that is then cleared', () => {
  let cleared: Record<string, Record<string, unknown[]>>;
  beforeAll(() => {
    const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'own-atoms-cleared.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
    expect(run.stderr.toString()).toBe('');
    cleared = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) ?? '{}') as typeof cleared;
  }, 60_000);

  const full = ['secret,rows', ['secret', 'rows'], null];
  /** `reflect` gives empty text for a setting with nothing; an accessor of the author's own is given null. */
  const empty = [['', '', null], ['', '', null]];

  test('is shown first', () => {
    expect(cleared['null']?.['before']).toEqual([full, full]);
  });

  test('by null or by nothing, leaves the atom empty and holding nothing', () => {
    expect([cleared['null']?.['after'], cleared['undefined']?.['after']]).toEqual([empty, empty]);
  });

  test('by text, shows the text and not the list', () => {
    expect((cleared['text']?.['after'] as unknown[][]).map(one => one[0])).toEqual(['none', '']);
  });

  test('behind a `when` that turned off, is gone and comes back empty', () => {
    expect(cleared['when']).toEqual({ gone: [], back: empty });
  });

  test('of an item that goes, goes with it, and a row that takes its key starts empty', () => {
    expect(cleared['each']?.['oneGone']).toEqual([['two', ['two'], null], ['two', ['two'], null]]);
    expect(cleared['each']?.['reused']).toEqual(empty);
  });

  test('emptied as a sign-out empties it, is not on the page or on the atoms that showed it', () => {
    expect(cleared['signOut']).toEqual({ page: empty, elements: [['', ''], ['', '']] });
  });
});

test('no field of a block has the name of one of its settings, which would hide the setting (#375)', () => {
  const folder = join(import.meta.dir, '..', 'src', 'blocks');
  const files = readdirSync(folder).filter(file => file.endsWith('.ts')).map(file => [file, readFileSync(join(folder, file), 'utf8')] as const);
  const settings = new Set(files.flatMap(([, code]) => [...code.matchAll(/observedAttributes = \[([^\]]*)\]/g)].flatMap(([, list]) => [...(list ?? '').matchAll(/'([^']+)'/g)].map(([, name]) => name))));
  expect(settings.size).toBeGreaterThan(50);
  const fields = files.flatMap(([file, code]) => [...code.matchAll(/^  (?:(?:protected|private|public|override|readonly) )+([a-z]\w*)(?:: [^=;(]+)? = /gm)].map(([, name]) => ({ file, name })));
  expect(fields.filter(({ name }) => settings.has(name))).toEqual([]);
});
