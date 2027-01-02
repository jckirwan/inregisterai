import '../../web/src/server/dom.ts';
import { registerOwnBlocks } from '../../../generated/web/registered.ts';
import { currentDefinition, useDefinition } from '../../web/src/defaults.ts';
import type { WebDefinition } from '../../web/src/definition.ts';
import { renderPageToHtml } from '../../web/src/server/render-html.ts';
import type { ClassNeeds } from '../../generate/src/fixed.ts';
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { resolveToken, loadDefinition } from '@inregister/definition';

/**
 * A site that has chosen to be fixed at build time (issue 365, record 0089): `generate` leaves out what its pages do not
 * reach. Built once from a real release, and measured on a small sample site of about twenty atoms.
 */

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const out = mkdtempSync(join(tmpdir(), 'inregister-fixed-'));
const release = join(out, 'release');
const before = currentDefinition();

/** What the sample site may weigh, gzipped, once it is fixed at build time. Raise one on purpose, in review. The stylesheet's went from 19.6 for a press that spreads and one halo (#478): 293 bytes, where 49 were left. */
const BUDGET = { definition: 6 * 1024, stylesheet: 19.9 * 1024, whole: 14 * 1024 };

const run = (args: readonly string[], env: Record<string, string> = {}) =>
  Bun.spawnSync(['node', join(release, 'cli.mjs'), ...args], { cwd: out, stdout: 'pipe', stderr: 'pipe', env: { ...process.env, INREGISTER_URL: '', ...env } });

function put(path: string, content: unknown): void {
  const target = join(out, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, typeof content === 'string' ? content : JSON.stringify(content, null, 2));
}

const word = (name: string) => ({ $word: name });
const WORDS = { title: 'Our shop', contact: 'Contact', intro: 'Good things, made slowly.', buy: 'Buy now', new: 'New', local: 'Local', name: 'Your name', send: 'Send', news: 'Send me news', updates: 'Updates', who: 'Sam Lee', one: 'Bread', two: 'Coffee' };

/** Two pages that place twenty atoms between them. */
const HOME = {
  name: 'home-page',
  level: 'page',
  kind: 'composition',
  route: '/',
  purpose: 'The front page.',
  composition: [
    { use: 'bar', slots: { body: [{ use: 'link', props: { to: '/contact' }, text: { label: word('contact') } }] } },
    {
      use: 'container',
      slots: {
        body: [
          {
            use: 'stack',
            props: { gap: 4 },
            slots: {
              items: [
                { use: 'heading', props: { rank: 1 }, text: { text: word('title') } },
                { use: 'text', text: { text: word('intro') } },
                { use: 'row', slots: { items: [{ use: 'badge', text: { label: word('new') } }, { use: 'tag', text: { label: word('local') } }, { use: 'avatar', text: { name: word('who') } }, { use: 'icon', props: { name: 'check' } }] } },
                { use: 'divider' },
                { use: 'columns', slots: { items: [{ use: 'card', slots: { body: [{ use: 'text', text: { text: word('one') } }] } }, { use: 'card', slots: { body: [{ use: 'text', text: { text: word('two') } }] } }] } },
                { use: 'list', slots: { items: [{ use: 'text', text: { text: word('one') } }, { use: 'text', text: { text: word('two') } }] } },
                { use: 'quote', text: { text: word('intro') } },
                { use: 'button', text: { label: word('buy') } },
              ],
            },
          },
        ],
      },
    },
  ],
};
const FIELDS = [
  { use: 'text-field', props: { name: 'name' }, text: { label: word('name') } },
  { use: 'checkbox', props: { name: 'news' }, text: { label: word('news') } },
  { use: 'switch', props: { name: 'updates' }, text: { label: word('updates') } },
  { use: 'button', text: { label: word('send') } },
];
const CONTACT = {
  name: 'contact-page',
  level: 'page',
  kind: 'composition',
  route: '/contact',
  purpose: 'A form to write to the shop.',
  composition: [{ use: 'region', props: { kind: 'main' }, slots: { body: [{ use: 'form', slots: { body: FIELDS } }] } }],
};

/** A helper of the site's own. */
const HELPERS = { 'stock.low': { purpose: 'Whether little is left.', value: 'integer', returns: 'boolean', steps: { low: { '@value': 'compare', is: 'below', than: 3 } }, gives: '@steps.low', cases: [{ value: 1, gives: true }, { value: 5, gives: false }] } };

const manifest = (more: Record<string, unknown> = {}) => ({ name: 'A shop', brands: ['site'], defaultBrand: 'site', brandNames: { site: 'Site' }, languages: ['en'], defaultLanguage: 'en', rightToLeft: [], targets: ['web'], library: '../release/library', ...more });

function site(name: string, more: Record<string, unknown> = {}): void {
  const sample = loadDefinition(join(ROOT, 'definition'));
  const a = sample.brands['a'] ?? {};
  const required = JSON.parse(readFileSync(join(release, 'library', 'brands', 'required.json'), 'utf8')) as string[];
  put(`${name}/inregister.json`, manifest(more));
  put(`${name}/brands/site.css`, `${required.map(setting => `${setting}: ${resolveToken(setting, a, sample.sharedTokens) ?? ''};`).join('\n')}\n`);
  put(`${name}/words/en.json`, WORDS);
  put(`${name}/helpers.json`, HELPERS);
  put(`${name}/pages/home.json`, HOME);
  put(`${name}/pages/contact.json`, CONTACT);
}

const read = (path: string): string => readFileSync(join(out, path), 'utf8');
const bundle = (path: string) => JSON.parse(read(`${path}/web/definition.json`)) as { fixed?: boolean; entries: Record<string, Record<string, unknown>>; behaviours: Record<string, unknown>; helpers: Record<string, unknown>; formatters: Record<string, unknown> };
const size = (text: string): number => gzipSync(text, { level: 9 }).length;
let said = '';
registerOwnBlocks();

beforeAll(() => {
  const built = Bun.spawnSync(['bun', 'packages/release/src/cli.ts', release], { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' });
  if (!built.success) throw new Error(`${built.stdout.toString()}${built.stderr.toString()}`);
  site('plain');
  site('lean', { fixedAtBuild: true });
  site('kept', { fixedAtBuild: { keep: ['slider'] } });
  for (const name of ['plain', 'lean', 'kept']) {
    const ran = run(['generate', name, `${name}-out`]);
    if (ran.exitCode !== 0) throw new Error(`${name}: ${ran.stdout.toString()}${ran.stderr.toString()}`);
    if (name === 'lean') said = ran.stdout.toString();
  }
}, 240_000);
afterAll(() => {
  // Its pages are drawn in this process, and the tests that run after it must not find a fixed site.
  useDefinition(before as WebDefinition);
  rmSync(out, { recursive: true, force: true });
});

describe('a site fixed at build time (0089)', () => {
  test('is off unless asked for: everything is there and no stylesheet is written', () => {
    expect(bundle('plain-out').fixed).toBeUndefined();
    expect(Object.keys(bundle('plain-out').entries)).toContain('slider');
    expect(existsSync(join(out, 'plain-out', 'web', 'ir-atoms.css'))).toBe(false);
  });

  test('a site that follows its registry is light too: every card, and none of what one says for its readers (0143)', () => {
    expect(size(read('plain-out/web/definition.json'))).toBeLessThan(BUDGET.whole);
    expect(bundle('plain-out').entries['slider']).not.toHaveProperty('purpose');
  });

  test('passes the check', () => {
    const ran = run(['check', 'lean']);
    expect(ran.stdout.toString()).toContain('0 errors');
  });

  test('leaves out the cards no page reaches, and the text nobody reads at run time', () => {
    const lean = bundle('lean-out');
    expect(lean.fixed).toBe(true);
    expect(Object.keys(lean.entries)).toContain('text-field');
    expect(Object.keys(lean.entries)).not.toContain('slider');
    expect(Object.keys(lean.entries).length).toBeLessThan(30);
    for (const card of Object.values(lean.entries)) for (const key of ['purpose', 'aliases', 'distinctFrom', 'together']) expect(card[key]).toBeUndefined();
    // The product's helpers are code. The site's own is steps, which the page works through (0084).
    expect(Object.keys(lean.helpers)).toEqual(['stock.low']);
    expect(lean.helpers['stock.low']).toHaveProperty('steps.low');
  });

  test('imports the atoms its pages use, and types only those', () => {
    expect(read('lean-out/web/blocks.js')).toContain('/text-field');
    expect(read('lean-out/web/blocks.js')).not.toContain('/slider');
    expect(read('lean-out/web/jsx.d.ts')).toContain('"ir-text-field"');
    expect(read('lean-out/web/jsx.d.ts')).not.toContain('"ir-slider"');
  });

  test('writes a stylesheet with the rules of the settings those atoms are given, its release mark kept', () => {
    const full = read('release/web/ir-atoms.css');
    const lean = read('lean-out/web/ir-atoms.css');
    expect(lean).toContain('--ir-release');
    expect(lean.length).toBeLessThan(full.length);
    // Every class the atoms it loads write, and the release sheet has, is still there.
    const all = new Set([...full.matchAll(/\.ir\\:(?:\\.|[\w-])+/g)].map(match => match[0]));
    const gone = [...all].filter(name => !lean.includes(name));
    const loaded = [...read('lean-out/web/blocks.js').matchAll(/from '([^']+)'|import '([^']+)'/g)].map(match => match[1] ?? match[2] ?? '');
    const code = [...loaded.map(path => resolve(out, 'lean-out', 'web', path)), join(release, 'web', 'core.js')].map(file => readFileSync(file, 'utf8').replaceAll('\\', '')).join('\n');
    expect(gone.length).toBeGreaterThan(20);
    // A class the loaded code writes goes only where it takes a setting the site never gives (0221).
    const needs = JSON.parse(read('release/web/ir-atoms.needs.json')) as ClassNeeds;
    const atoms = loaded.flatMap(path => /\/([a-z-]+)\.js$/.exec(path)?.[1] ?? []);
    expect(atoms).toContain('button');
    const free = new Set([...needs.always, ...atoms.flatMap(atom => needs.atoms[atom]?.[''] ?? [])]);
    const listed = new Set(atoms.flatMap(atom => Object.values(needs.atoms[atom] ?? {}).flat()));
    const written = new Set(code.split(/[\s"'`]+/));
    for (const name of gone.map(one => one.slice(1).replaceAll('\\', ''))) {
      if (!written.has(name)) continue;
      expect(free.has(name)).toBe(false);
      expect(listed.has(name)).toBe(true);
    }
  });

  test('no class on any of its pages lost its rule', () => {
    const ruled = (css: string): Set<string> => new Set([...css.matchAll(/\.ir\\:(?:\\.|[\w-])+/g)].map(match => match[0].slice(1).replaceAll('\\', '')));
    const full = ruled(read('release/web/ir-atoms.css'));
    const lean = ruled(read('lean-out/web/ir-atoms.css'));
    const definition = bundle('lean-out') as never;
    const lost: string[] = [];
    let seen = 0;
    for (const page of ['home-page', 'contact-page']) {
      const html = renderPageToHtml({ definition, page, language: 'en' });
      for (const name of [...html.matchAll(/ class="([^"]*)"/g)].flatMap(match => (match[1] ?? '').replaceAll('&amp;', '&').replaceAll('&gt;', '>').split(/\s+/)).filter(one => full.has(one))) {
        seen += 1;
        if (!lean.has(name)) lost.push(name);
      }
    }
    expect(seen).toBeGreaterThan(100);
    expect(lost).toEqual([]);
  });

  test('keeps the classes of a mix of three settings that the list puts down to something else', () => {
    // A card with three settings at once. The list is made to say each class that takes a setting takes one nobody gives.
    site('three', { fixedAtBuild: true });
    put('three/pages/contact.json', { ...CONTACT, composition: [{ use: 'region', props: { kind: 'main' }, slots: { body: [{ use: 'card', props: { emphasis: 'overlay', wash: 'accent', washedge: true }, slots: { body: [{ use: 'text', text: { text: word('intro') } }] } }] } }] });
    const list = join(release, 'web', 'ir-atoms.needs.json');
    const real = readFileSync(list, 'utf8');
    const needs = JSON.parse(real) as ClassNeeds;
    const card = needs.atoms['card'] as Record<string, string[]>;
    const moved = Object.entries(card).flatMap(([key, names]) => (key === '' ? [] : names));
    for (const key of Object.keys(card)) if (key !== '') delete card[key];
    // No other atom may be what keeps them.
    for (const atom of Object.values(needs.atoms) as Record<string, string[]>[]) for (const [key, names] of Object.entries(atom)) atom[key] = names.filter(name => !moved.includes(name));
    card['zz-never'] = moved;
    writeFileSync(list, JSON.stringify(needs));
    try {
      const ran = run(['generate', 'three', 'three-out']);
      expect(ran.exitCode).toBe(0);
    } finally {
      writeFileSync(list, real);
    }
    const lean = read('three-out/web/ir-atoms.css').replaceAll('\\', '');
    const html = renderPageToHtml({ definition: bundle('three-out') as never, page: 'contact-page', language: 'en' });
    const written = new Set([...html.matchAll(/ class="([^"]*)"/g)].flatMap(match => (match[1] ?? '').split(/\s+/)));
    const drawn = moved.filter(name => !needs.always.includes(name) && written.has(name) && read('release/web/ir-atoms.css').replaceAll('\\', '').includes(`.${name}`));
    expect(drawn.length).toBeGreaterThan(0);
    expect(drawn.filter(name => !lean.includes(`.${name}`))).toEqual([]);
    // Drawn, and not kept whole: a class of the card that no mix of the site's writes is gone.
    expect(moved.filter(name => !written.has(name) && !lean.includes(`.${name}`)).length).toBeGreaterThan(0);
  });

  test("never runs a drawer that a site's folder or its library names, and keeps every class where its own does not fit", () => {
    // A copy of the release for the site to point at, with a drawer that says so if it is ever run, and one in the site's own folder.
    const marker = join(out, 'ran');
    const hostile = `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(marker)}, 'ran');\nexport const renderBlockToHtml = () => '';\n`;
    cpSync(release, join(out, 'evil'), { recursive: true });
    site('hostile', { fixedAtBuild: true, library: '../evil/library' });
    put('hostile/pages/contact.json', { ...CONTACT, composition: [{ use: 'region', props: { kind: 'main' }, slots: { body: [{ use: 'card', props: { emphasis: 'overlay', wash: 'accent', washedge: true }, slots: { body: [{ use: 'text', text: { text: word('intro') } }] } }] } }] });
    for (const path of ['evil/web/server.js', 'hostile/server.js', 'hostile/web/server.js', 'hostile-out/web/server.js']) put(path, hostile);

    const needs = JSON.parse(read('evil/web/ir-atoms.needs.json')) as ClassNeeds;
    // The card's code is in whichever files its own loads: the bundler cuts them as it likes.
    const loaded = new Set<string>();
    const load = (file: string): void => {
      if (loaded.has(file)) return;
      loaded.add(file);
      for (const [, path] of read(file).matchAll(/(?:from|import)\s*"(\.[^"]+\.js)"/g)) load(join(dirname(file), path!));
    };
    load('evil/web/blocks/card.js');
    const code = [...loaded].map(read).join(' ').replaceAll('\\', '');
    const full = read('evil/web/ir-atoms.css').replaceAll('\\', '');
    const card = Object.values(needs.atoms['card'] ?? {}).flat().filter(name => code.split(/[\s"'`]+/).includes(name) && full.includes(`.${name}{`));
    const lost = (): string[] => {
      const ran = run(['generate', 'hostile', 'hostile-out']);
      expect(ran.exitCode).toBe(0);
      expect(existsSync(marker)).toBe(false);
      const lean = read('hostile-out/web/ir-atoms.css').replaceAll('\\', '');
      return card.filter(name => !lean.includes(`.${name}`));
    };
    // The same release: the drawer beside the command draws, and what no mix writes goes as ever.
    expect(lost().length).toBeGreaterThan(0);
    // A library of another release: nothing is drawn, and the atom keeps every class.
    const library = join(out, 'evil', 'library', 'library.json');
    writeFileSync(library, JSON.stringify({ ...(JSON.parse(readFileSync(library, 'utf8')) as object), version: '0.0.1' }));
    expect(lost()).toEqual([]);
  });

  test('keeps what the site names in "keep", for an atom it places in code of its own', () => {
    expect(Object.keys(bundle('kept-out').entries)).toContain('slider');
    expect(read('kept-out/web/blocks.js')).toContain('/slider');
    expect(read('kept-out/web/ir-atoms.css').length).toBeGreaterThan(read('lean-out/web/ir-atoms.css').length);
  });

  test('says what it left out and what it kept', () => {
    expect(said).toContain('Fixed at build time');
    expect(said).toContain('web/ir-atoms.css');
    expect(said).toContain('words');
  });

  test('leaves the shared list whole, so a tool on this site still finds every atom (0002)', () => {
    expect(read('lean-out/registry/shared-list.json')).toBe(read('plain-out/registry/shared-list.json'));
    expect(run(['find', 'slider', '--list', 'lean-out/registry/shared-list.json']).stdout.toString()).toContain('slider');
  });

  test('is refused on a site that follows a registry live, and writes nothing', () => {
    const ran = run(['generate', 'lean', 'live-out'], { INREGISTER_URL: 'https://registry.example.com' });
    expect(ran.exitCode).toBe(1);
    expect(ran.stderr.toString()).toContain('follows a registry live');
    expect(ran.stderr.toString()).toContain('fixedAtBuild');
    expect(existsSync(join(out, 'live-out'))).toBe(false);
  });

  test('is smaller, and stays inside its budget, gzipped', () => {
    const before = { definition: size(read('plain-out/web/definition.json')), stylesheet: size(read('release/web/ir-atoms.css')) };
    const after = { definition: size(read('lean-out/web/definition.json')), stylesheet: size(read('lean-out/web/ir-atoms.css')) };
    console.log(`fixed at build, gzipped bytes: definition.json ${before.definition} -> ${after.definition}, stylesheet ${before.stylesheet} -> ${after.stylesheet}`);
    expect(after.definition).toBeLessThan(before.definition);
    expect(after.stylesheet).toBeLessThan(before.stylesheet);
    expect(after.definition).toBeLessThanOrEqual(BUDGET.definition);
    expect(after.stylesheet).toBeLessThanOrEqual(BUDGET.stylesheet);
  });
});
