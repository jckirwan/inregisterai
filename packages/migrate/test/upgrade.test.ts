import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { upgradeDefinition } from '../src/upgrade.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const CLI = join(ROOT, 'packages', 'migrate', 'src', 'cli.ts');
const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});
function folder(files: Record<string, unknown | string>): string {
  const root = mkdtempSync(join(tmpdir(), 'migrate-upgrade-'));
  made.push(root);
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), typeof content === 'string' ? content : `${JSON.stringify(content, null, 2)}\n`);
  }
  return root;
}
const files = (root: string, names: string[]) => new Map(names.map(n => [n, JSON.parse(readFileSync(join(root, n), 'utf8')) as unknown]));
const text = (root: string) => (path: string): string | undefined => {
  try {
    return readFileSync(join(root, path), 'utf8');
  } catch {
    return undefined;
  }
};

describe('a list that repeats with no key (IR144)', () => {
  const defn = {
    'contract/calls.json': { 'plans.list': { purpose: 'x', backend: { method: 'GET', path: '/p' }, returns: [{ id: 'string', name: 'string', features: ['string'] }] } },
    'pages/pricing.json': {
      name: 'pricing',
      level: 'page',
      data: { plans: { call: 'plans.list' } },
      content: { key: 'pricing', shape: { tags: ['string'], links: [{ href: 'string', label: 'string' }] } },
      composition: [
        { stack: [{ 'plan-card': { plan: '@plan', each: '@data.plans as plan' } }] },
        { list: [{ text: { text: '@tag', each: '@content.tags as tag' } }, { text: { text: '@l.label', each: '@content.links as l' } }] },
      ],
    },
    'compositions/plan-card.json': {
      name: 'plan-card',
      level: 'composition',
      props: { 'plan?': { id: 'string', features: ['string'] }, 'rows?': [{ key: 'string', n: 'number' }] },
      composition: [{ list: [{ text: { text: '@f', each: '@props.plan.features as f' } }, { 'row': { each: '@props.rows as r' } }, { 'row': { each: '@props.rows as r', key: '@r.key' } }] }],
    },
  };
  const root = folder(defn);
  const result = upgradeDefinition(files(root, Object.keys(defn)), text(root));
  test('adds a key where each item has an obvious id, or is plain words', () => {
    const page = JSON.stringify(result.changed.get('pages/pricing.json'));
    expect(page).toContain('"each":"@data.plans as plan","key":"@plan.id"');
    expect(page).toContain('"each":"@content.tags as tag","key":"@tag"');
    const card = JSON.stringify(result.changed.get('compositions/plan-card.json'));
    expect(card).toContain('"each":"@props.plan.features as f","key":"@f"');
    expect(card).toContain('"each":"@props.rows as r","key":"@r.key"');
  });
  test('lists the rest, with where and why', () => {
    expect(result.left).toHaveLength(1);
    expect(result.left[0]).toMatch(/pages\/pricing\.json.*content\.links.*no id/);
  });
  test('an item that already has a key is not touched', () => {
    expect(JSON.stringify(result.changed.get('compositions/plan-card.json')).match(/"key":"@r\.key"/g)).toHaveLength(2);
  });
});

describe('an atom that does not name its control (IR714)', () => {
  const root = folder({
    'atoms/pill.json': { name: 'pill', level: 'atom', kind: 'coded', targets: { web: 'pill.ts' } },
    'atoms/pill.ts': "const e = document.createElement('span');",
    'atoms/two.json': { name: 'two', level: 'atom', kind: 'coded', targets: { web: 'two.ts' } },
    'atoms/two.ts': "document.createElement('div'); document.createElement('button');",
    'atoms/named.json': { name: 'named', level: 'atom', kind: 'coded', control: 'self', targets: { web: 'named.ts' } },
    'blocks/panel.json': { name: 'panel', level: 'composition', control: 'div' },
  });
  const result = upgradeDefinition(files(root, ['atoms/pill.json', 'atoms/two.json', 'atoms/named.json', 'blocks/panel.json']), text(root));
  test('names the control when the code makes exactly one element', () => {
    expect((result.changed.get('atoms/pill.json') as { control?: string }).control).toBe('span');
  });
  test('lists an atom whose code makes several, and takes a control off a block above atoms', () => {
    expect(result.changed.has('atoms/two.json')).toBe(false);
    expect(result.left.some(l => l.startsWith('atoms/two.json'))).toBe(true);
    expect(result.changed.has('atoms/named.json')).toBe(false);
    expect('control' in (result.changed.get('blocks/panel.json') as object)).toBe(false);
  });
});

describe('the command line', () => {
  test('a dry run changes nothing, and --write applies', () => {
    const root = folder({
      'contract/calls.json': { 'a.list': { purpose: 'x', backend: { method: 'GET', path: '/a' }, returns: [{ id: 'string' }] } },
      'pages/p.json': { name: 'p', level: 'page', data: { xs: { call: 'a.list' } }, composition: [{ text: { each: '@data.xs as x' } }] },
    });
    const before = readFileSync(join(root, 'pages/p.json'), 'utf8');
    const dry = Bun.spawnSync(['bun', CLI, 'upgrade', root]);
    expect(dry.exitCode).toBe(0);
    expect(dry.stdout.toString()).toContain('dry run');
    expect(readFileSync(join(root, 'pages/p.json'), 'utf8')).toBe(before);
    expect(Bun.spawnSync(['bun', CLI, 'upgrade', root, '--write']).exitCode).toBe(0);
    expect(readFileSync(join(root, 'pages/p.json'), 'utf8')).toContain('"key": "@x.id"');
    expect(Bun.spawnSync(['bun', CLI, 'upgrade']).exitCode).toBe(2);
  });
});

