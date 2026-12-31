import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';

/**
 * The gateway in the release (0060, #256). A site that has only the release must be able to mount it, and nothing that holds a
 * token or a visitor's session may reach a page. Every value here is made up for the test.
 */
const ROOT = join(import.meta.dir, '..', '..', '..');
const out = mkdtempSync(join(tmpdir(), 'inregister-gateway-entry-'));
const release = join(out, 'release');
const run = (command: string[], cwd: string = ROOT) => Bun.spawnSync(command, { cwd, stdout: 'pipe', stderr: 'pipe' });

beforeAll(() => {
  const built = run(['bun', 'packages/release/src/cli.ts', release]);
  if (!built.success) throw new Error(`${built.stdout.toString()}${built.stderr.toString()}`);
}, 180_000);
afterAll(() => rmSync(out, { recursive: true, force: true }));

/** A site folder in the system's temporary folder holding only the release, installed as a package. No product source is on its path. */
function installedSite(name: string): string {
  const site = join(out, name);
  const installed = join(site, 'node_modules', '@inregister', 'release');
  mkdirSync(installed, { recursive: true });
  cpSync(release, installed, { recursive: true });
  writeFileSync(join(site, 'package.json'), JSON.stringify({ name: 'a-site', private: true, type: 'module' }));
  return site;
}

/** Runs a script of a site under plain Node and gives what it printed as JSON. */
function node<T>(site: string, file: string, source: string): T {
  writeFileSync(join(site, file), source);
  const ran = run(['node', file], site);
  expect(ran.stderr.toString()).toBe('');
  expect(ran.success).toBe(true);
  return JSON.parse(ran.stdout.toString()) as T;
}

/** The files a browser could be given: every script of the release except the ones made for a server. */
function browserFiles(): string[] {
  const web = join(release, 'web');
  return [...new Bun.Glob('**/*.{js,cjs,mjs}').scanSync(web)].filter(file => !/^(gateway|server|draw-worker)\.(js|cjs)$/.test(file));
}

describe('the gateway in a release', () => {
  test('is its own entry, for Node only, with types, for a module and for CommonJS', () => {
    const pack = JSON.parse(readFileSync(join(release, 'package.json'), 'utf8')) as { exports: Record<string, Record<string, unknown>>; typesVersions: { '*': Record<string, string[]> } };
    const entry = pack.exports['./gateway'] as { browser?: unknown; import: { types: string; default: string }; require: { types: string; default: string } };
    expect(entry.import).toEqual({ types: './web/gateway.d.ts', default: './web/gateway.js' });
    expect(entry.require).toEqual({ types: './web/gateway.d.cts', default: './web/gateway.cjs' });
    // A bundler building for a browser is told there is no such entry, so the gateway cannot be taken into a page by a mistake.
    expect('browser' in entry && entry.browser === null).toBe(true);
    expect(Object.keys(entry)[0]).toBe('browser');
    expect(pack.typesVersions['*']['gateway']).toEqual(['./web/gateway.d.ts']);
    for (const file of ['gateway.js', 'gateway.cjs', 'gateway.d.ts', 'gateway.d.cts']) expect(readFileSync(join(release, 'web', file), 'utf8').length).toBeGreaterThan(0);
  });

  test('reaches no browser entry: no script a page loads holds any of it, and none imports it', () => {
    const files = browserFiles();
    expect(files.length).toBeGreaterThan(50);
    // Names only the gateway's code holds, which a minifier keeps because they are options or exports a site reads.
    const marks = ['createGateway', 'subjectKey', 'endSession', 'clientOf', 'sessionCookie', 'clearSessionCookie', '__Host-ir-session', 'DEFAULT_CALLS_A_MINUTE', 'THEFT_SHOWINGS', 'ROTATED_KEEP'];
    const found: string[] = [];
    for (const file of files) {
      const text = readFileSync(join(release, 'web', file), 'utf8');
      // The generator for a browser writes a comment that names it, into a file for the site's server, and no page loads the generator.
      for (const mark of marks) if (text.includes(mark) && !(file === 'tools.js' && mark === 'createGateway')) found.push(`${file}: ${mark}`);
      if (/gateway\.(c?js)\b/.test(text)) found.push(`${file}: imports the gateway`);
    }
    expect(found).toEqual([]);
    // The hashed pair and the manifest a site serves to a page do not name it either.
    expect(readFileSync(join(release, 'web', 'manifest.json'), 'utf8')).not.toContain('gateway');
    // The gateway is one piece: it imports no other file of the release.
    for (const file of ['gateway.js', 'gateway.cjs']) expect(readFileSync(join(release, 'web', file), 'utf8')).not.toMatch(/(?:from|require\()\s*["']\.{1,2}\//);
  });

  test('is mounted from the release alone: sign-in, a named call and sign-out', () => {
    // A site folder in the system's temporary folder, holding only the release as an installed package. No product source is on
    // the path: the folder's parents are the system's, and `node` is plain Node.
    const site = join(out, 'site');
    const installed = join(site, 'node_modules', '@inregister', 'release');
    mkdirSync(installed, { recursive: true });
    cpSync(release, installed, { recursive: true });
    expect(relative(ROOT, site).startsWith('..')).toBe(true);
    writeFileSync(join(site, 'package.json'), JSON.stringify({ name: 'a-site', private: true, type: 'module' }));
    writeFileSync(
      join(site, 'server.mjs'),
      [
        "import { createServer } from 'node:http';",
        "import { createGateway, sessionCookie } from '@inregister/release/gateway';",
        '',
        "const contract = { apis: { account: { purpose: 'The account service.', base: { $setting: 'account.url' }, session: { source: 'provider', provider: 'stand-in-id' } } }, calls: { 'account.me': { purpose: 'Who I am.', backend: { method: 'GET', path: '/me', api: 'account' }, returns: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] } } }, providers: ['stand-in-id'], pages: {} };",
        'const seen = [];',
        "const provider = { token: async session => (session === 'session-good' ? 'backend-token' : undefined), refresh: async () => undefined, signOut: async session => { seen.push('signOut:' + session); } };",
        'const gateway = createGateway({',
        '  contract,',
        "  settings: { 'account.url': 'https://account.example' },",
        "  adapters: { 'stand-in-id': provider },",
        '  clientOf: request => request.headers.get("x-test-caller") ?? "unknown",',
        '  singleCopy: true,',
        "  fetch: async (url, init) => { seen.push('api:' + url + ':' + (init.headers.authorization ?? init.headers.Authorization ?? new Headers(init.headers).get('authorization'))); return Response.json({ name: 'Ada' }); },",
        '});',
        'const server = createServer(async (incoming, outgoing) => {',
        '  const chunks = [];',
        '  for await (const chunk of incoming) chunks.push(chunk);',
        "  const url = 'http://localhost:' + server.address().port + incoming.url;",
        "  const request = new Request(url, { method: incoming.method, headers: incoming.headers, body: ['GET', 'HEAD'].includes(incoming.method) ? undefined : Buffer.concat(chunks) });",
        "  let response;",
        // The site's own sign-in route: it sets the session cookie, naming the adapter that issued the session.
        "  if (new URL(url).pathname === '/sign-in') response = new Response('ok', { headers: { 'set-cookie': sessionCookie('session-good', { adapter: 'stand-in-id' }) } });",
        '  else if (gateway.owns(url)) response = await gateway.handle(request);',
        "  else response = new Response('not here', { status: 404 });",
        "  const pairs = [...response.headers].filter(([name]) => name !== 'set-cookie').concat(response.headers.getSetCookie().map(value => ['set-cookie', value]));",
        '  outgoing.writeHead(response.status, pairs.flat());',
        '  outgoing.end(Buffer.from(await response.arrayBuffer()));',
        '});',
        "await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));",
        "const base = 'http://localhost:' + server.address().port;",
        "const headers = extra => ({ 'x-test-caller': 'one', origin: base, ...extra });",
        'const out = {};',
        'const signedOut = await fetch(base + "/ir-gateway/session", { headers: headers() });',
        'out.before = await signedOut.json();',
        'const signIn = await fetch(base + "/sign-in", { headers: headers() });',
        'const cookie = signIn.headers.getSetCookie()[0];',
        'out.signInCookie = cookie;',
        'const jar = cookie.split(";")[0];',
        'const session = await fetch(base + "/ir-gateway/session", { headers: headers({ cookie: jar }) });',
        'out.during = await session.json();',
        'const call = await fetch(base + "/ir-gateway/call/account.me", { method: "POST", headers: headers({ cookie: jar, "content-type": "application/json" }), body: JSON.stringify({ input: {} }) });',
        'out.call = { status: call.status, body: await call.json(), setCookie: call.headers.getSetCookie(), headers: Object.fromEntries(call.headers) };',
        'const signOut = await fetch(base + "/ir-gateway/sign-out", { method: "POST", headers: headers({ cookie: jar }) });',
        'out.signOut = { status: signOut.status, cookie: signOut.headers.getSetCookie()[0] };',
        'out.seen = seen;',
        'server.close();',
        'console.log(JSON.stringify(out));',
        '',
      ].join('\n'),
    );
    const ran = run(['node', 'server.mjs'], site);
    expect(ran.stderr.toString()).toBe('');
    expect(ran.success).toBe(true);
    const result = JSON.parse(ran.stdout.toString()) as {
      before: unknown;
      signInCookie: string;
      during: { signedIn: boolean; subject: string };
      call: { status: number; body: unknown; setCookie: string[]; headers: Record<string, string> };
      signOut: { status: number; cookie: string };
      seen: string[];
    };
    expect(result.before).toEqual({ signedIn: false });
    for (const flag of ['__Host-ir-session=stand-in-id~session-good', 'HttpOnly', 'Secure', 'SameSite=Lax']) expect(decodeURIComponent(result.signInCookie)).toContain(flag);
    expect(result.during.signedIn).toBe(true);
    expect(result.call.status).toBe(200);
    expect(result.call.body).toEqual({ name: 'Ada' });
    // The page receives the answer only: never the backend's token, never the session.
    expect(JSON.stringify(result.call)).not.toContain('backend-token');
    expect(JSON.stringify(result.call)).not.toContain('session-good');
    expect(result.seen).toContain('api:https://account.example/me:Bearer backend-token');
    expect(result.signOut.status).toBe(200);
    for (const flag of ['Max-Age=0', 'HttpOnly', 'Secure', 'SameSite=Lax']) expect(result.signOut.cookie).toContain(flag);
    expect(result.seen).toContain('signOut:session-good');
  }, 60_000);

  test('loads as CommonJS under plain Node, with the same exports as the module', () => {
    const script = join(out, 'cjs.cjs');
    writeFileSync(script, [`const g = require(${JSON.stringify(join(release, 'web', 'gateway.cjs'))});`, "console.log(['createGateway', 'sessionCookie', 'clearSessionCookie', 'goesThroughGateway', 'readLimited'].filter(name => typeof g[name] !== 'function').join(','));"].join('\n'));
    const ran = run(['node', script], out);
    expect(ran.stderr.toString()).toBe('');
    expect(ran.stdout.toString().trim()).toBe('');
  });

  // A site installs the release as a package. Its types resolve under each common module setting.
  for (const resolution of ['node10', 'node16', 'nodenext', 'bundler'] as const) {
    test(`type-checks under moduleResolution ${resolution}`, () => {
      const site = join(out, `types-${resolution}`);
      const installed = join(site, 'node_modules', '@inregister');
      mkdirSync(installed, { recursive: true });
      symlinkSync(release, join(installed, 'release'), 'dir');
      const use = [
        "import { createGateway, sessionCookie, type Gateway, type GatewayOptions, type SessionAdapter } from '@inregister/release/gateway';",
        'const adapter: SessionAdapter = { token: async () => undefined, refresh: async () => undefined, signOut: async () => undefined };',
        "const options: GatewayOptions = { contract: { calls: {}, apis: {} }, adapters: { id: adapter }, clientOf: request => request.url };",
        'export const gateway: Gateway = createGateway(options);',
        "export const cookie: string = sessionCookie('a');",
        '',
      ];
      writeFileSync(join(site, 'module.mts'), use.join('\n'));
      writeFileSync(join(site, 'common.cts'), use.join('\n'));
      const module = resolution === 'bundler' ? 'esnext' : resolution === 'node10' ? 'commonjs' : resolution;
      const files = resolution === 'node10' ? ['common.cts'] : ['module.mts', 'common.cts'];
      writeFileSync(
        join(site, 'tsconfig.json'),
        JSON.stringify({ compilerOptions: { noEmit: true, strict: true, skipLibCheck: false, types: [], target: 'es2022', lib: ['es2022', 'dom', 'dom.iterable'], module, moduleResolution: resolution }, files }),
      );
      const ran = run([join(ROOT, 'node_modules', '.bin', 'tsc'), '-p', join(site, 'tsconfig.json')]);
      expect(ran.stdout.toString()).toBe('');
      expect(ran.success).toBe(true);
    });
  }

  test('does not carry the registry-only mode: the release type has no `only`, and giving one throws', () => {
    const site = installedSite('only');
    const result = node<{ threw: string; fine: boolean }>(
      site,
      'only.mjs',
      [
        "import { createGateway } from '@inregister/release/gateway';",
        "const contract = { apis: {}, calls: {} };",
        'let threw = "";',
        "try { createGateway({ contract, only: { sources: ['site-token'], methods: ['GET'], https: true } }); } catch (problem) { threw = String(problem.message); }",
        'let fine = false;',
        "try { createGateway({ contract, clientOf: () => 'a' }); fine = true; } catch {}",
        'console.log(JSON.stringify({ threw, fine }));',
      ].join('\n'),
    );
    expect(result.threw).toContain('only');
    expect(result.fine).toBe(true);
    // The shipped types: every declaration the entry reaches. The one named by the entry has no `only`, and a site that gives one fails to compile.
    const entry = readFileSync(join(release, 'web', 'types', 'generated', 'release', 'entries', 'gateway.d.ts'), 'utf8');
    expect(entry).toContain('Omit<');
    expect(entry).not.toMatch(/\bonly\??:/);
    writeFileSync(
      join(site, 'only.ts'),
      ["import { createGateway } from '@inregister/release/gateway';", "export const bad = createGateway({ contract: { calls: {}, apis: {} }, only: { sources: ['site-token'], methods: ['GET'], https: true } });", ''].join('\n'),
    );
    writeFileSync(join(site, 'tsconfig.json'), JSON.stringify({ compilerOptions: { noEmit: true, strict: true, types: [], target: 'es2022', lib: ['es2022', 'dom'], module: 'esnext', moduleResolution: 'bundler' }, files: ['only.ts'] }));
    const ran = run([join(ROOT, 'node_modules', '.bin', 'tsc'), '-p', join(site, 'tsconfig.json')]);
    expect(ran.success).toBe(false);
    expect(ran.stdout.toString()).toContain("'only' does not exist");
  });

  test('gives a site the types of a connector, for the page and for the gateway (0096)', () => {
    const site = installedSite('connector');
    writeFileSync(
      join(site, 'connector.ts'),
      [
        "import type { Connector, ConnectorRequest } from '@inregister/release/core';",
        "import { createGateway } from '@inregister/release/gateway';",
        "import type { GatewayConnector } from '@inregister/release/gateway';",
        'const ask = (send: typeof fetch): Connector => async ({ url, body, signal }: ConnectorRequest) => (await send(url, { method: "POST", body: body ?? null, signal: signal ?? null })).json();',
        'export const inThePage: Connector = ask(fetch);',
        'export const onTheServer: GatewayConnector = send => ask(send);',
        "export const gateway = createGateway({ contract: { calls: { 'shop.books': { purpose: 'Books.', backend: { api: 'shop', reads: true }, returns: { type: 'object' } } }, apis: {} }, clientOf: () => 'a', connectors: { shop: onTheServer } });",
        '// @ts-expect-error a connector answers with a promise',
        'export const wrong: Connector = () => 1;',
        '',
      ].join('\n'),
    );
    writeFileSync(join(site, 'tsconfig.json'), JSON.stringify({ compilerOptions: { noEmit: true, strict: true, exactOptionalPropertyTypes: true, types: [], target: 'es2022', lib: ['es2022', 'dom'], module: 'esnext', moduleResolution: 'bundler' }, files: ['connector.ts'] }));
    const ran = run([join(ROOT, 'node_modules', '.bin', 'tsc'), '-p', join(site, 'tsconfig.json')]);
    expect(ran.stdout.toString()).toBe('');
    expect(ran.success).toBe(true);
  });

  test('refuses an empty secret when it is made, naming it and never a value', () => {
    const site = installedSite('empty');
    const result = node<{ threw: string }>(
      site,
      'empty.mjs',
      [
        "import { createGateway } from '@inregister/release/gateway';",
        "const contract = { apis: { cms: { purpose: 'c', base: { $setting: 'cms.url' }, session: { source: 'site-token', token: { $secret: 'cms.token' } } } }, calls: {} };",
        'let threw = "";',
        "try { createGateway({ contract, settings: { 'cms.url': 'https://cms.example' }, secrets: { 'cms.token': '' }, clientOf: () => 'a' }); } catch (problem) { threw = String(problem.message); }",
        'console.log(JSON.stringify({ threw }));',
      ].join('\n'),
    );
    expect(result.threw).toContain('cms.token');
    expect(result.threw).toContain('empty');
  });

  test('a bundle for a browser never holds the gateway', async () => {
    const site = installedSite('browser');
    writeFileSync(join(site, 'page.mjs'), "import { createGateway } from '@inregister/release/gateway';\nconsole.log(createGateway);\n");
    const bundle = async (target: 'browser' | 'node'): Promise<string | undefined> => {
      try {
        const built = await Bun.build({ entrypoints: [join(site, 'page.mjs')], target, root: site });
        return built.success ? (await Promise.all(built.outputs.map(output => output.text()))).join('\n') : undefined;
      } catch {
        return undefined;
      }
    };
    // The control: for Node the same file bundles and holds the gateway, so the setup resolves the package.
    expect(await bundle('node')).toContain('subjectKey');
    // For a browser the bundler is told there is no such entry (`browser: null`), so nothing is made.
    expect(await bundle('browser')).toBeUndefined();
  });

  test('on every failure no body, header or log line holds a backend token, a site token or a session', () => {
    const site = installedSite('errors');
    const result = node<{ texts: string[]; statuses: number[] }>(
      site,
      'errors.mjs',
      [
        "import { createGateway } from '@inregister/release/gateway';",
        "const BACKEND = 'backend-token-zq81'; const SITE = 'site-token-zq82'; const GOOD = 'session-good-zq83'; const BAD = 'session-bad-zq84';",
        "const returns = { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] };",
        "const contract = {",
        "  apis: { cms: { purpose: 'c', base: { $setting: 'cms.url' }, session: { source: 'site-token', token: { $secret: 'cms.token' } } }, account: { purpose: 'a', base: { $setting: 'account.url' }, session: { source: 'provider', provider: 'p' } } },",
        "  calls: { 'cms.entry': { purpose: 'e', backend: { method: 'GET', path: '/e', api: 'cms' }, returns }, 'account.me': { purpose: 'm', backend: { method: 'GET', path: '/me', api: 'account' }, returns } },",
        "  providers: ['p'], pages: {} };",
        'const logs = [];',
        'let mode = "ok";',
        "const provider = { token: async s => (s === GOOD ? BACKEND : undefined), refresh: async () => undefined, signOut: async () => { if (mode === 'signout-throws') throw new Error('sign-out failed for ' + BACKEND + ' ' + GOOD); } };",
        'const gateway = createGateway({ contract, settings: { "cms.url": "https://cms.example", "account.url": "https://account.example" }, secrets: { "cms.token": SITE }, adapters: { p: provider }, clientOf: () => "one", over: () => false, singleCopy: true, log: line => logs.push(line),',
        "  fetch: async (url, init) => {",
        "    const sent = new Headers(init.headers).get('authorization') ?? '';",
        "    if (mode === 'throws') throw new Error('connect to ' + url + ' failed, sent ' + sent);",
        "    if (mode === '502') return new Response('bad gateway ' + sent, { status: 502 });",
        "    if (mode === '401') return new Response('no ' + sent, { status: 401 });",
        "    return Response.json({ name: 'Ada' }); } });",
        'const texts = []; const statuses = [];',
        'const record = async response => { statuses.push(response.status); texts.push(JSON.stringify([...response.headers]) + (await response.text())); };',
        "const call = (name, session) => new Request('http://localhost/ir-gateway/call/' + name, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://localhost', ...(session ? { cookie: '__Host-ir-session=p~' + session } : {}) }, body: JSON.stringify({ input: {} }) });",
        "for (const m of ['ok', 'throws', '502', '401']) { mode = m; await record(await gateway.handle(call('cms.entry'))); await record(await gateway.handle(call('account.me', GOOD))); }",
        "mode = 'ok'; await record(await gateway.handle(call('account.me', BAD)));",
        "await record(await gateway.handle(call('account.me', 'p~' + BAD)));",
        "mode = 'signout-throws'; await record(await gateway.handle(new Request('http://localhost/ir-gateway/sign-out', { method: 'POST', headers: { origin: 'http://localhost', cookie: '__Host-ir-session=p~' + GOOD } })));",
        "console.log(JSON.stringify({ texts: [...texts, ...logs], statuses }));",
      ].join('\n'),
    );
    expect(result.statuses.length).toBeGreaterThan(10);
    expect(result.statuses.some(status => status >= 400)).toBe(true);
    const all = result.texts.join('\n');
    for (const secret of ['backend-token-zq81', 'site-token-zq82', 'session-good-zq83', 'session-bad-zq84']) expect(all).not.toContain(secret);
  });

  test('imports nothing but node:path, so a later file-system or network import in what it bundles fails here', () => {
    const specifiers = new Set<string>();
    for (const file of ['gateway.js', 'gateway.cjs']) {
      const text = readFileSync(join(release, 'web', file), 'utf8');
      for (const match of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)["']([^"']+)["']/g)) specifiers.add(match[1] ?? '');
    }
    expect([...specifiers].sort()).toEqual(['node:path']);
  });

  test('no other script of the release holds a literal only the gateway has', () => {
    const found: string[] = [];
    for (const file of browserFiles()) {
      const text = readFileSync(join(release, 'web', file), 'utf8');
      for (const mark of ['ir-session', '__Host-', 'HttpOnly', 'hmac', 'HMAC']) if (text.includes(mark)) found.push(`${file}: ${mark}`);
    }
    expect(found).toEqual([]);
  });
});
