import { afterAll, describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { draftDefinition, draftWords, FindingsError, parseFindings, ProjectError } from '../src/index.ts';
import { readRtkEndpoints, callName, readHandCall } from '../src/contract.ts';
import { kebab, matchCards, readLibrary } from '../src/cards.ts';
import { sharedList } from '../../generate/src/web.ts';
import { check } from '../../check/src/index.ts';
import { loadDefinition } from '../../definition/src/index.ts';
import { libraryFiles } from '../../release/src/library.ts';
import { fullWords } from '../src/draft.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const GOLDEN = join(ROOT, 'packages', 'scan', 'test', 'golden', 'out.json');
const CLI = join(ROOT, 'packages', 'migrate', 'src', 'cli.ts');
const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});
function temp(): string {
  const folder = mkdtempSync(join(tmpdir(), 'migrate-'));
  made.push(folder);
  return folder;
}
function put(folder: string, files: Record<string, string>): void {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, name)), { recursive: true });
    writeFileSync(join(folder, name), text);
  }
}
const row = (kind: string, file: string, what: string, line = 1) => ({ kind, file, line, what, instead: 'x' });

/** A released library, as a release writes it, under `folder`. */
function release(folder: string): void {
  const styles = readFileSync(join(ROOT, 'packages', 'web', 'src', 'styles.css'), 'utf8');
  for (const file of libraryFiles(loadDefinition(join(ROOT, 'definition')), styles)) put(folder, { [file.path]: String(file.content) });
}
const make = (findings: unknown[], formatVersion = 1) => JSON.stringify({ formatVersion, folder: 'app', findings });
function listing(folder: string): string[] {
  return readdirSync(folder, { recursive: true }).map(String).sort();
}

describe('parseFindings', () => {
  test('refuses text that is not JSON', () => expect(() => parseFindings('nope')).toThrow(FindingsError));
  test('refuses a format version it does not know', () => expect(() => parseFindings(make([], 2))).toThrow(/version 2/));
  test('refuses a finding with a missing field', () => expect(() => parseFindings(make([{ kind: 'typed-in-words' }]))).toThrow(FindingsError));
  test('reads a scan that has host overrides in it', () => expect(parseFindings(make([row('overrides', 'src/globals.css', 'Host CSS restyles the close-button block.')])).findings).toHaveLength(1));
});

describe('draftWords', () => {
  const draft = draftWords(
    parseFindings(
      make([
        row('typed-in-words', 'src/InviteModal.tsx', 'Words typed into the screen: "Send invite".'),
        row('typed-in-words', 'src/InviteModal.tsx', 'Words typed into the screen: "Send invite".'),
        row('typed-in-words', 'src/InviteModal.tsx', 'Words typed into the screen: "Send, invite!".'),
        row('typed-in-words', 'src/Long.tsx', 'Words typed into the screen: "A very long sentence cut ...".'),
        row('typed-in-colour', 'src/A.tsx', 'A colour typed in: #fff.'),
      ]),
    ),
  );
  test('names a key from the screen and the first words', () => expect(draft.words['invite-modal.send-invite']).toBe('Send invite'));
  test('the same words in one screen share one key', () => expect(draft.clears['invite-modal.send-invite']).toBe(2));
  test('different words that slug alike get a new key', () => expect(draft.words['invite-modal.send-invite-2']).toBe('Send, invite!'));
  test('words the scan cut short, with no source to read them back from, are left out and listed', () => {
    expect(draft.truncated).toHaveLength(1);
    expect(Object.values(draft.words).some(w => w.includes('very long'))).toBe(false);
  });
});

describe('long words', () => {
  const long = 'Every member of the team can see this page, and only owners can change the plan.';
  const cut = `${long.slice(0, 57)}...`;
  test('are read back in full from the source, over several lines', () => {
    const lines = ['<p>', '  Every member of the team can see this page, and only', '  owners can change the plan.', '</p>'];
    expect(fullWords(lines, 2, cut)).toBe(long);
  });
  test('in an attribute run to the closing quote', () => {
    expect(fullWords([`<p title="${long}">`], 1, cut)).toBe(long);
  });
  test('that do not start with what the scan kept are not read back', () => {
    expect(fullWords(['<p>Something else entirely, and long enough to have been cut short.</p>'], 1, cut)).toBeUndefined();
  });
  test('go into the draft in full', () => {
    const findings = parseFindings(make([row('typed-in-words', 'src/Help.tsx', `Words typed into the screen: "${cut}".`, 2)]));
    const draft = draftWords(findings, () => ['<div>', `  <p>${long}</p>`, '</div>']);
    expect(Object.values(draft.words)).toEqual([long]);
    expect(draft.restored).toBe(1);
    expect(draft.truncated).toHaveLength(0);
  });
});

describe('the contract reader', () => {
  test('reads RTK Query endpoints with method and path', () => {
    const calls = readRtkEndpoints(`api.injectEndpoints({ endpoints: b => ({
      getPlans: b.query({ query: () => '/v2/plans' }),
      invite: b.mutation({ query: body => ({ url: '/v2/team/invitations', method: 'POST', body }) }),
    }) })`);
    expect(calls.map(c => [c.name, c.method, c.path, c.hook])).toEqual([
      ['getPlans', 'GET', '/v2/plans', 'useGetPlansQuery'],
      ['invite', 'POST', '/v2/team/invitations', 'useInviteMutation'],
    ]);
  });
  test('names a call from its address', () => {
    expect(callName('POST', '/api/v2/team/invitations')).toBe('team.invitations');
    expect(callName('GET', '/api/v2/plans')).toBe('plans.get');
  });
});

describe('library exports and matching', () => {
  const folder = temp();
  put(folder, {
    'ui/Button.tsx': `interface ButtonProps { size?: 'regular' | 'small'; onPress: () => void; children: string }\nexport function Button(p: ButtonProps) { return null }\n`,
    'ui/PrimaryBtn.tsx': `export default function PrimaryBtn() { return null }\n`,
    'ui/Gizmo.tsx': `export const Gizmo = () => null;\nexport const helper = 1;\n`,
  });
  const exports = readLibrary([join(folder, 'ui/Button.tsx'), join(folder, 'ui/PrimaryBtn.tsx'), join(folder, 'ui/Gizmo.tsx')]);
  test('reads components, props and events', () => {
    const button = exports.find(e => e.name === 'Button');
    expect(button?.props).toEqual({ 'size?': 'regular | small' });
    expect(button?.events).toEqual(['press']);
    expect(exports.map(e => e.name).sort()).toEqual(['Button', 'Gizmo', 'PrimaryBtn']);
  });
  test('kebab cases a name', () => expect(kebab('PrimaryBtn')).toBe('primary-btn'));
  test('marks each as matched, probable or new against the shared list', () => {
    const list = sharedList(loadDefinition(join(ROOT, 'definition')));
    const by = Object.fromEntries(matchCards(exports, list).map(c => [c.export.name, c]));
    expect(by.Button?.match).toBe('matched');
    expect(by.PrimaryBtn?.match).toBe('probable');
    expect(by.PrimaryBtn?.like).toBe('button');
    expect(by.Gizmo?.match).toBe('new');
  });
});

describe('draftDefinition on a small project', () => {
  const project = temp();
  put(project, {
    'drift-scan.config.json': JSON.stringify({ tokens: { css: ['styles'] }, shared: { packageExports: [{ entry: 'ui', importPath: '@acme/ui' }] } }),
    'styles/tokens.css': ':root { --brand-blue: #2447F9; --space-2: 8px; }',
    'ui/Gizmo.tsx': 'export const Gizmo = () => null;\n',
    'src/api.ts': `api.injectEndpoints({ endpoints: b => ({ getPlans: b.query({ query: () => '/v2/plans' }) }) })`,
    'src/App.tsx': 'export const App = () => null;\n',
  });
  const findings = parseFindings(
    make([
      row('typed-in-words', 'src/App.tsx', 'Words typed into the screen: "Hello there".'),
      row('typed-in-colour', 'src/App.tsx', 'A colour typed in: #123456.'),
    ]),
  );
  const before = listing(project);
  const out = join(temp(), 'draft');
  const result = draftDefinition(findings, { project, out });
  test('writes brand, words, blocks, contract and a to-do list', () => {
    expect(readFileSync(join(out, 'brands', 'draft.css'), 'utf8')).toContain('--site-brand-blue: #2447F9;');
    expect(readFileSync(join(out, 'brands', 'draft.css'), 'utf8')).toContain('/* --palette-draft-1: #123456; 1 finding */');
    expect(JSON.parse(readFileSync(join(out, 'words', 'en.json'), 'utf8'))).toEqual({ 'format.missing': 'Not known', 'app.hello-there': 'Hello there' });
    expect(existsSync(join(out, 'atoms', 'gizmo.json'))).toBe(false);
    expect(Object.keys(JSON.parse(readFileSync(join(out, 'contract', 'calls.json'), 'utf8')))).toEqual(['plans.get']);
    expect(existsSync(join(out, 'TODO.md'))).toBe(true);
  });
  test('the to-do list is the check refusals and the components with no block, most findings first', () => {
    expect(result.todo.length).toBeGreaterThan(0);
    const clears = result.todo.map(t => t.clears);
    expect(clears).toEqual([...clears].sort((a, b) => b - a));
    expect(result.todo.every(t => /^IR\d{3}$/.test(t.code) || t.code === 'component' || t.code === 'api')).toBe(true);
    expect(result.todo.find(t => t.code === 'component')?.message).toMatch(/^Gizmo has no block/);
  });
  test('writes no card that cannot pass the check', () => {
    expect(readdirSync(join(out, 'atoms'))).toEqual([]);
  });
  test('names no library when the project has none', () => {
    expect(result.library).toBeUndefined();
    expect(JSON.parse(readFileSync(join(out, 'inregister.json'), 'utf8')).library).toBeUndefined();
  });
  test('never writes into the scanned project', () => expect(listing(project)).toEqual(before));
  test('refuses a draft folder inside the project', () => {
    expect(() => draftDefinition(findings, { project, out: join(project, 'draft') })).toThrow(ProjectError);
  });
});

describe('the released library', () => {
  const project = temp();
  put(project, {
    'ui/Button.tsx': 'export function Button() { return null }\n',
    'ui/Gizmo.tsx': 'export const Gizmo = () => null;\n',
  });
  release(join(project, 'node_modules', '@inregister', 'release'));
  const findings = parseFindings(make([]));

  test('the release installed in the project is found and named, and its blocks are matched', () => {
    const out = join(temp(), 'draft');
    const result = draftDefinition(findings, { project, out, library: [join(project, 'ui')] });
    expect(result.library).toBe(join(realpathSync(project), 'node_modules', '@inregister', 'release', 'library'));
    const manifest = JSON.parse(readFileSync(join(out, 'inregister.json'), 'utf8'));
    expect(existsSync(join(out, manifest.library, 'library.json'))).toBe(true);
    // The draft is built on the library, so find has its blocks to find.
    expect(sharedList(loadDefinition(out)).entries.some(e => e.name === 'button')).toBe(true);
    expect(result.cards.find(c => c.export.name === 'Button')?.match).toBe('matched');
    expect(result.cards.find(c => c.export.name === 'Gizmo')?.match).toBe('new');
  });

  test('a release given by its folder is used, and a folder with no library is refused', () => {
    const elsewhere = temp();
    release(elsewhere);
    const result = draftDefinition(findings, { project, out: join(temp(), 'draft'), libraryRelease: elsewhere });
    expect(result.library).toBe(join(elsewhere, 'library'));
    expect(() => draftDefinition(findings, { project, out: join(temp(), 'draft'), libraryRelease: temp() })).toThrow(/no released library/);
  });

  test('with two releases in the project, none is picked', () => {
    release(join(project, 'vendor', 'inregister'));
    const result = draftDefinition(findings, { project, out: join(temp(), 'draft') });
    expect(result.library).toBeUndefined();
    expect(result.releasesFound).toHaveLength(2);
  });
});

describe('on the scanner golden findings.json and apps/messy-app', () => {
  const out = join(temp(), 'draft');
  const file = parseFindings(readFileSync(GOLDEN, 'utf8'));
  const result = draftDefinition(file, {
    project: join(ROOT, 'apps', 'messy-app'),
    out,
    library: [join(ROOT, 'apps', 'messy-app', 'src', 'components')],
    against: join(ROOT, 'definition'),
  });
  test('every to-do item points at real findings', () => {
    expect(result.todo.length).toBeGreaterThan(0);
    const real = new Set(file.findings.map(f => `${f.file}:${f.line}:${f.what}`));
    for (const item of result.todo.filter(t => t.code !== 'api')) for (const f of item.findings) expect(real.has(`${f.file}:${f.line}:${f.what}`)).toBe(true);
    // An `api` item points at places in the source, not at findings.
    const api = result.todo.filter(t => t.code === 'api');
    expect(api.map(t => t.recipe)).toEqual(['api-axios']);
    for (const item of api) for (const f of item.findings) expect(existsSync(join(ROOT, 'apps', 'messy-app', f.file))).toBe(true);
    expect(result.todo.filter(t => t.clears > 0).length).toBeGreaterThan(0);
  });
  test('the library is matched against the shared list', () => {
    expect(result.cards.some(c => c.match === 'matched' || c.match === 'probable')).toBe(true);
  });
  test('the contract has the calls written by hand', () => expect(result.calls.length).toBeGreaterThanOrEqual(5));
  test('the command line writes the same draft and exits 0', () => {
    const folder = join(temp(), 'cli');
    const run = Bun.spawnSync(['bun', CLI, 'draft', GOLDEN, '--out', folder, '--project', join(ROOT, 'apps', 'messy-app')]);
    expect(run.exitCode).toBe(0);
    expect(existsSync(join(folder, 'TODO.md'))).toBe(true);
  });
  test('a setup problem exits 2', () => {
    expect(Bun.spawnSync(['bun', CLI, 'draft']).exitCode).toBe(2);
    expect(Bun.spawnSync(['bun', CLI, 'draft', '/nope.json', '--out', '/tmp/x']).exitCode).toBe(2);
  });
});

describe('token files that import other files', () => {
  const project = temp();
  put(project, {
    'src/index.css': '@import "tailwindcss";\n@import url("./theme/base.css") layer(base);\n@import "https://example.com/x.css";\n:root { --accent: #111111; }\n',
    'src/theme/base.css': "@import './more';\n:root { --accent: #222222; --space-1: 4px; }\n",
    'src/theme/more.css': '@import "../index.css";\n:root { --radius: 6px; }\n',
  });
  const findings = parseFindings(make([]));
  const result = draftDefinition(findings, { project, out: join(temp(), 'draft'), tokens: [join(project, 'src', 'index.css')] });
  test('reads what the file imports, once each, and says which files', () => {
    expect(result.settings).toBe(3);
    expect(result.tokenFiles.map(f => f.slice(f.indexOf('src')))).toEqual(['src/index.css', 'src/theme/base.css', 'src/theme/more.css']);
  });
  test('the importing file own settings win over what it imports', () => {
    const brand = readFileSync(join(result.out, 'brands', 'draft.css'), 'utf8');
    expect(brand).toContain('--accent: #111111;');
    expect(brand).not.toContain('#222222');
    expect(brand).toContain('Settings read from src/index.css, src/theme/base.css, src/theme/more.css.');
  });
});

describe('common colour names', () => {
  const project = temp();
  put(project, {
    'src/theme.css': ':root { --background: 0 0% 100%; --foreground: oklch(0.2 0 0); --primary: #2447F9; --border: #dddddd; --color-text: #000000; --muted-foreground: var(--foreground); }\n',
  });
  const findings = parseFindings(make([]));
  const result = draftDefinition(findings, { project, out: join(temp(), 'draft'), tokens: [join(project, 'src', 'theme.css')] });
  test('gives the check settings from the names the site uses, and lists each one', () => {
    expect(result.mapped.map(m => [m.setting, m.from, m.value])).toEqual([
      ['--color-surface', '--background', 'hsl(0 0% 100%)'],
      ['--color-action', '--primary', '#2447F9'],
      ['--color-muted', '--muted-foreground', 'var(--foreground)'],
      ['--color-line', '--border', '#dddddd'],
    ]);
    const brand = readFileSync(join(result.out, 'brands', 'draft.css'), 'utf8');
    expect(brand).toContain('--color-surface: hsl(0 0% 100%); /* from --background */');
    expect(brand).toContain('Delete a line to undo it');
  });
  test('a setting the site already sets is left as it is', () => {
    expect(result.mapped.some(m => m.setting === '--color-text')).toBe(false);
    expect(readFileSync(join(result.out, 'brands', 'draft.css'), 'utf8')).not.toContain('--color-text: oklch');
  });
});

describe('hand-written calls', () => {
  const project = temp();
  put(project, {
    'src/Team.tsx': [
      'export function Team() {',
      '  const load = () => fetch(`${API_URL}/v2/team/members`, { method: "DELETE" });',
      '  const send = () => fetch(url, { method: "POST" });',
      '  const list = () => axios.get(`${base}/v2/plans`);',
      '}',
    ].join('\n'),
  });
  const findings = parseFindings(
    make([
      row('hand-written-call', 'src/Team.tsx', 'A backend call written by hand with fetch.', 2),
      row('hand-written-call', 'src/Team.tsx', 'A backend call written by hand with fetch.', 3),
      row('hand-written-call', 'src/Team.tsx', 'A backend call written by hand with axios.', 4),
      row('hand-written-call', 'src/Team.tsx', 'A backend call written by hand with axios: GET /v2/sign-in.', 4),
    ]),
  );
  const result = draftDefinition(findings, { project, out: join(temp(), 'draft') });
  test('a call whose address the scan did not keep is read again from its line', () => {
    expect(result.calls.map(c => [c.method, c.path])).toEqual([
      ['DELETE', '/v2/team/members'],
      ['GET', '/v2/plans'],
      ['GET', '/v2/sign-in'],
    ]);
    const calls = JSON.parse(readFileSync(join(result.out, 'contract', 'calls.json'), 'utf8'));
    expect(calls['team.members'].backend).toEqual({ method: 'DELETE', path: '/v2/team/members' });
  });
  test('a call that cannot be read is on the to-do list with why', () => {
    expect(result.callsLeftOut).toBe(1);
    const item = result.todo.find(t => t.code === 'call');
    expect(item?.message).toMatch(/^1 backend call written by hand could not be drafted as a contract entry: its address is not written in the call/);
    expect(item?.findings[0]?.line).toBe(3);
    expect(readFileSync(join(result.out, 'TODO.md'), 'utf8')).toContain('Call: 1 backend call');
  });
});

describe('a hand-written call keeps to its own options', () => {
  test('the method of the next call is not read', () => {
    const lines = ['const a = () => fetch(`${BASE}/v2/a`);', 'const b = () => fetch(`${BASE}/v2/b`, { method: "POST" });'];
    const one = { kind: 'hand-written-call', file: 'a.ts', line: 1, what: 'A backend call written by hand with fetch.', instead: 'x', key: 'k' } as never;
    expect(readHandCall(one, () => lines)).toEqual({ method: 'GET', path: '/v2/a' });
  });
});

describe('shared components named by importSources', () => {
  const project = temp();
  put(project, {
    'drift-scan.config.json': JSON.stringify({ shared: { importSources: ['@/components/ui/*', '~/widgets/*', '@acme/design/*', '!@/components/ui/legacy/*'] } }),
    'tsconfig.json': '{\n  // comment\n  "compilerOptions": { "paths": { "~/*": ["./src/*",], }, },\n}\n',
    'src/components/ui/Button.tsx': 'export function Button() { return null }\n',
    'src/components/ui/Gizmo.tsx': 'export const Gizmo = () => null;\n',
    'src/widgets/Chart.tsx': 'export const Chart = () => null;\n',
    'src/other/Skip.tsx': 'export const Skip = () => null;\n',
  });
  const result = draftDefinition(parseFindings(make([])), { project, out: join(temp(), 'draft') });
  test('their components are drafted, the same as package exports', () => {
    expect(result.cards.map(c => c.export.name).sort()).toEqual(['Button', 'Chart', 'Gizmo']);
    expect(result.todo.filter(t => t.code === 'component').map(t => t.message.split(' ')[0]).sort()).toEqual(['Button', 'Chart', 'Gizmo']);
  });
});

describe('the draft of a site that calls its backend', () => {
  const project = temp();
  const lib = join(project, 'node_modules', '@inregister', 'release');
  const styles = readFileSync(join(ROOT, 'packages', 'web', 'src', 'styles.css'), 'utf8');
  for (const f of libraryFiles(loadDefinition(join(ROOT, 'definition')), styles)) put(lib, { [f.path]: String(f.content) });
  put(project, {
    'src/App.tsx': "export const load = () => fetch('/api/orders');\nexport const save = () => fetch('/api/orders', { method: 'POST' });\n",
  });
  const out = join(temp(), 'draft');
  const drafted = draftDefinition(
    parseFindings(make([row('hand-written-call', 'src/App.tsx', 'A backend call written by hand with fetch: GET /api/orders.', 1), row('hand-written-call', 'src/App.tsx', 'A backend call written by hand with fetch: POST /api/orders.', 2)])),
    { project, out },
  );
  const errors = (): string[] => check(loadDefinition(out)).flatMap(p => (p.severity === 'error' ? [`${p.code} ${p.message}`] : []));

  test('passes the check, with the methods and paths and nothing guessed', () => {
    const backend = JSON.parse(readFileSync(join(out, 'contract', 'backend.json'), 'utf8')) as { todo: string; paths: unknown };
    expect(backend.paths).toEqual({ '/api/orders': { get: { returns: {} }, post: { returns: {} } } });
    expect(backend.todo).toStartWith('TODO');
    expect(errors()).toEqual([]);
    const held = JSON.parse(readFileSync(join(out, 'contract', 'calls.json'), 'utf8')) as Record<string, { returns: unknown }>;
    expect(Object.values(held).map(call => call.returns)).toEqual([{}, {}]);
  });

  test('and says, once for each operation and on the to-do list, what is not compared', () => {
    const said = check(loadDefinition(out)).filter(p => p.code === 'IR675');
    expect(said.map(p => p.message.match(/what (\w+ \S+) returns/)?.[1])).toEqual(['GET /api/orders', 'POST /api/orders']);
    expect(drafted.todo.find(item => item.code === 'IR675')?.where).toHaveLength(2);
  });

  test('a call can then say what it returns, with backend.json still unfilled', () => {
    const calls = join(out, 'contract', 'calls.json');
    const held = JSON.parse(readFileSync(calls, 'utf8')) as Record<string, Record<string, unknown>>;
    held['orders.get'] = { ...held['orders.get'], returns: { type: 'array', items: { type: 'string' } } };
    writeFileSync(calls, JSON.stringify(held));
    expect(errors()).toEqual([]);
  });
});

describe('words written with entities, cut short by the scan (#375)', () => {
  test('are read back as the page shows them', () => {
    const shown = 'Here\'s a list of your "apps" for the integration, with <all> of them in it.';
    const source = '<p>Here&apos;s a list of your &quot;apps&quot; for the integration, with &lt;all&gt; of them in it.</p>';
    expect(fullWords([source], 1, `${shown.slice(0, 57)}...`)).toBe(shown);
    expect(fullWords([`<p title="${shown.replaceAll('"', '&quot;')}">`], 1, `${shown.slice(0, 57)}...`)).toBe(shown);
  });

  test('the scanner and this package read them the same way', () => {
    const file = (name: string): string => readFileSync(join(import.meta.dir, '..', '..', name, 'src', 'entities.ts'), 'utf8');
    expect(file('migrate')).toBe(file('scan'));
  });
});
