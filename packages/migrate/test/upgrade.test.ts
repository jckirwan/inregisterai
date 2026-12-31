import { afterAll, describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { SHIPPED_LOOKS, upgradeDefinition } from '../src/upgrade.ts';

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

describe('a followed call with no version (IR687, IR688, IR689)', () => {
  const backend = (method: string) => ({ method, path: '/x' });
  const upgrade = (calls: object, action: object) => upgradeDefinition(new Map<string, unknown>([['contract/calls.json', calls], ['state/team.json', { purpose: 'x', actions: { 'team.add': action } }]]), () => undefined);
  const list = { purpose: 'x', backend: backend('GET'), returns: { items: ['string'], version: 'integer' } };
  const add = { purpose: 'x', backend: backend('POST'), returns: { version: 'integer' } };
  const press = { purpose: 'x', call: 'team.add', invalidates: ['team.list'] };

  test('is listed with what the backend must send, and nothing is written', () => {
    const { changed, left } = upgrade({ 'team.list': { ...list, changes: { by: [] } }, 'team.add': add }, press);
    expect(changed.size).toBe(0);
    expect(left).toHaveLength(2);
    expect(left[0]).toContain('"team.list" has "changes", and no "version" in it');
    expect(left[0]).toContain('POST /changed');
    expect(left[1]).toContain('state/team.json: the action "team.add" marks "team.list" old and gives no "version"');
  });

  test('is listed when the version is a text', () => {
    const { left } = upgrade({ 'team.list': { ...list, returns: { version: 'string' }, changes: { by: [], version: 'version' } }, 'team.add': add }, { ...press, version: 'version' });
    expect(left).toEqual([expect.stringContaining('does not name a number')]);
  });

  test('is not listed when both give one, when no call is followed, or when the action only reads', () => {
    const named = { ...list, changes: { by: [], version: 'version' } };
    expect(upgrade({ 'team.list': named, 'team.add': add }, { ...press, version: 'version' }).left).toEqual([]);
    expect(upgrade({ 'team.list': list, 'team.add': add }, press).left).toEqual([]);
    expect(upgrade({ 'team.list': named, 'team.add': { ...add, backend: backend('GET') } }, press).left).toEqual([]);
  });
});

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


describe('the close-button and icon-button atoms became the button atom (#309)', () => {
  const defn = {
    'pages/p.json': {
      name: 'p',
      level: 'page',
      composition: [
        { 'close-button': { emphasis: 'text', icontone: 'accent', label: '@content.close', 'on press': { close: 'window' } } },
        { 'close-button': { label: '@content.close' } },
        { row: { children: [{ 'icon-button': { icon: 'search', tap: 'compact', label: '@content.search' } }, { 'icon-button': { move: 'up', label: '@content.up' } }] } },
      ],
    },
  };
  const root = folder(defn);
  const result = upgradeDefinition(files(root, Object.keys(defn)), text(root));
  const page = JSON.stringify(result.changed.get('pages/p.json'));
  test('a close-button use becomes a button with the square frame and the close icon, keeping every setting', () => {
    expect(page).toContain('{"button":{"iconframe":"square","icon":"close","emphasis":"text","icontone":"accent","label":"@content.close","on press":{"close":"window"}}}');
    expect(page).not.toContain('close-button');
  });
  test('a close-button that says nothing about a press is listed, since it no longer closes the dialog round it', () => {
    expect(result.left.filter(l => l.startsWith('pages/p.json') && l.includes('on press'))).toHaveLength(1);
  });
  test('an icon-button use becomes a button with the padded frame, inside other blocks too', () => {
    expect(page).toContain('{"button":{"iconframe":"padded","icon":"search","tap":"compact","label":"@content.search"}}');
    expect(page).toContain('{"button":{"iconframe":"padded","move":"up","label":"@content.up"}}');
  });
  test('a definition with its own card of that name keeps its uses as they are', () => {
    const own = folder({
      'compositions/own.json': { name: 'own', level: 'block', composition: [{ 'icon-button': { icon: 'x', label: '@text.x' } }] },
      'compositions/icon-button.json': { name: 'icon-button', level: 'block', composition: [{ button: { label: '@text.label' } }] },
    });
    expect(upgradeDefinition(files(own, ['compositions/own.json', 'compositions/icon-button.json']), text(own)).changed.size).toBe(0);
  });
});

describe('the tag no longer draws a remove button (#312)', () => {
  const root = folder({
    'pages/p.json': { name: 'p', level: 'page', composition: [{ tag: { label: '@content.t', removelabel: '@content.r', 'on remove': { set: { x: null } } } }, { tag: { label: '@content.t' } }] },
  });
  const result = upgradeDefinition(files(root, ['pages/p.json']), text(root));
  test('a tag with a remove button is listed with the recipe to use, and not changed', () => {
    expect(result.changed.has('pages/p.json')).toBe(false);
    expect(result.left).toHaveLength(1);
    expect(result.left[0]).toMatch(/pages\/p\.json.*removable-tag/);
  });
});

describe('levels are atom, block and page (0066, IR177)', () => {
  const root = folder({
    'compositions/a.json': { name: 'a', level: 'molecule', composition: [] },
    'compositions/b.json': { name: 'b', level: 'organism', composition: [] },
    'compositions/c.json': { name: 'c', level: 'template', composition: [] },
    'blocks/pill.json': { name: 'pill', level: 'atom', kind: 'coded', control: 'span', targets: { web: 'pill.ts' } },
  });
  const result = upgradeDefinition(files(root, ['compositions/a.json', 'compositions/b.json', 'compositions/c.json', 'blocks/pill.json']), text(root));
  test('an old level name becomes block', () => {
    for (const name of ['a', 'b', 'c']) expect((result.changed.get(`compositions/${name}.json`) as { level?: string }).level).toBe('block');
  });
  test('atoms in the old blocks folder are listed, to be moved to atoms', () => {
    expect(result.changed.has('blocks/pill.json')).toBe(false);
    expect(result.left.some(l => l.includes('blocks/') && l.includes('atoms/'))).toBe(true);
  });
});

describe('the hidden-text atom became the text atom, unseen (#289)', () => {
  const root = folder({ 'pages/p.json': { name: 'p', level: 'page', composition: [{ 'hidden-text': { text: '@content.said' } }] } });
  const result = upgradeDefinition(files(root, ['pages/p.json']), text(root));
  test('a hidden-text use becomes a text with unseen, keeping its words', () => {
    expect(JSON.stringify(result.changed.get('pages/p.json'))).toContain('{"text":{"unseen":true,"text":"@content.said"}}');
  });
});

describe('the image no longer draws a link (#324)', () => {
  const page = {
    name: 'p',
    level: 'page',
    composition: [
      { image: { name: 'landscape', fullsize: true, opens: 'new', newwindowlabel: '@content.newWindow', ratio: 'wide' } },
      { image: { name: 'logo', fullsize: true, ring: 'line' } },
      { image: { picture: '@content.photo', fullsize: true } },
      { image: { name: 'plain' } },
    ],
  };
  test('a full-size image becomes the linked-image recipe when the site registers it, keeping its settings', () => {
    const root = folder({ 'inregister.json': { registerFrom: ['../recipes/linked-image/blocks'] }, 'pages/p.json': page });
    const result = upgradeDefinition(files(root, ['inregister.json', 'pages/p.json']), text(root));
    const out = JSON.stringify(result.changed.get('pages/p.json'));
    expect(out).toContain('{"linked-image":{"name":"landscape","opens":"new","newwindowlabel":"@content.newWindow","ratio":"wide"}}');
    expect(out).toContain('{"image":{"name":"plain"}}');
    expect(result.left.filter(l => l.includes('linked-image'))).toHaveLength(2);
  });
  test('with the recipe not registered, each is listed with the fix and nothing changes', () => {
    const root = folder({ 'pages/p.json': page });
    const result = upgradeDefinition(files(root, ['pages/p.json']), text(root));
    expect(result.changed.has('pages/p.json')).toBe(false);
    expect(result.left.filter(l => l.includes('linked-image'))).toHaveLength(3);
  });
});

describe("a variant of a library's set is asked for within the set's name (0070, #338)", () => {
  const registerFrom = ['../recipes/shadcn-badge-variants/blocks', '../recipes/mui-button-variants/blocks'];
  const page = (composition: unknown[]) => ({ name: 'p', level: 'page', composition });
  const run = (defn: Record<string, unknown>) => {
    const root = folder(defn);
    return upgradeDefinition(files(root, Object.keys(defn)), text(root));
  };

  test('a use of a shipped look is rewritten, in the shorthand and in the long form, inside other blocks too', () => {
    const result = run({
      'inregister.json': { registerFrom },
      'pages/p.json': page([{ badge: { variant: 'secondary', label: '@content.new' } }, { row: { children: [{ use: 'button', props: { variant: 'outlined' } }] } }]),
    });
    const out = JSON.stringify(result.changed.get('pages/p.json'));
    expect(out).toContain('{"badge":{"variant":"shadcn.secondary","label":"@content.new"}}');
    expect(out).toContain('{"use":"button","props":{"variant":"mui.outlined"}}');
    expect(result.left).toEqual([]);
    expect(result.done.filter(line => line.includes('(0070)'))).toHaveLength(2);
  });

  test('a second run changes nothing', () => {
    const result = run({ 'inregister.json': { registerFrom }, 'pages/p.json': page([{ badge: { variant: 'shadcn.secondary' } }]) });
    expect(result.changed.size).toBe(0);
    expect(result.left).toEqual([]);
  });

  test('a name the definition gives itself in a set with no "as" stays bare, and so does a set that is not registered', () => {
    const own = { name: 'acme-badge-variants', kind: 'variants', block: 'badge', variants: { secondary: { settings: {} } } };
    const kept = run({ 'inregister.json': { registerFrom }, 'variants/acme-badge-variants.json': own, 'pages/p.json': page([{ badge: { variant: 'secondary' } }]) });
    expect(kept.changed.size).toBe(0);
    const unregistered = run({ 'inregister.json': { registerFrom: [] }, 'pages/p.json': page([{ badge: { variant: 'secondary' } }]) });
    expect(unregistered.changed.size).toBe(0);
  });

  test("a site's own set that says \"as\" is rewritten from its card", () => {
    const own = { name: 'acme-badge-variants', kind: 'variants', block: 'badge', as: 'acme', variants: { quiet: { settings: {} } } };
    const result = run({ 'variants/acme-badge-variants.json': own, 'pages/p.json': page([{ badge: { variant: 'quiet' } }]) });
    expect(JSON.stringify(result.changed.get('pages/p.json'))).toContain('"variant":"acme.quiet"');
  });

  test('a variant bound to content, and a name two sets give, are listed for a person', () => {
    const result = run({
      'inregister.json': { registerFrom: [...registerFrom, '../recipes/shadcn-button-variants/blocks'] },
      'variants/acme.json': { name: 'acme', kind: 'variants', block: 'button', as: 'acme', variants: { outlined: { settings: {} } } },
      'pages/p.json': page([{ badge: { variant: '@content.look' } }, { button: { variant: 'outlined' } }]),
    });
    expect(result.changed.size).toBe(0);
    expect(result.left.filter(line => line.includes('@content.look'))).toHaveLength(1);
    expect(result.left.filter(line => line.includes('mui.outlined') && line.includes('acme.outlined'))).toHaveLength(1);
  });

  test('the sets upgrade knows are the shipped cards, each asked for within its library\'s name', () => {
    const shipped = readdirSync(join(ROOT, 'recipes'), { withFileTypes: true }).flatMap(entry => {
      const blocks = join(ROOT, 'recipes', entry.name, 'blocks');
      if (!entry.isDirectory() || !existsSync(blocks)) return [];
      return readdirSync(blocks).filter(name => name.endsWith('.json'))
        .map(name => JSON.parse(readFileSync(join(blocks, name), 'utf8')) as { name: string; kind?: string; as?: string; block: string; variants: object })
        .filter(card => card.kind === 'variants')
        .map(card => [card.name, { recipe: entry.name, as: card.as, block: card.block, names: Object.keys(card.variants).sort() }] as const);
    });
    const known = Object.entries(SHIPPED_LOOKS).map(([name, set]) => [name, { recipe: set.recipe, as: name.split('-')[0], block: set.block, names: [...set.names].sort() }] as const);
    expect(Object.fromEntries(known)).toEqual(Object.fromEntries(shipped));
    expect([...new Set(shipped.map(([, set]) => set.as))].sort()).toEqual(['ir', 'mui', 'shadcn']);
  });
});

describe('a tag with a tone and a wash (0184)', () => {
  const block = (tag: object) => upgradeDefinition(new Map<string, unknown>([['blocks/a.json', { name: 'a', level: 'block', composition: [{ tag }] }]]), () => undefined);

  test('loses the wash it never drew', () => {
    const { changed, done } = block({ tone: 'accent', wash: 'action', label: 'x' });
    expect(changed.get('blocks/a.json')).toEqual({ name: 'a', level: 'block', composition: [{ tag: { tone: 'accent', label: 'x' } }] });
    expect(done.length).toBe(1);
  });

  test('keeps the wash of a tag whose tone is bound, which may hold nothing', () => {
    const { changed, left } = block({ tone: '@props.tone', wash: '@props.wash', label: 'x' });
    expect(changed.size).toBe(0);
    expect(left.some(line => line.includes('bound tone'))).toBe(true);
  });

  test('keeps a wash that is drawn', () => {
    expect(block({ wash: 'muted', label: 'x' }).changed.size).toBe(0);
  });
});
