import { NEUTRAL_BRAND, ownValue } from '@inregister/definition';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Duplex } from 'node:stream';
import { PageDrawer } from './drawer.ts';
import { Projects, PROJECT_PREFIX, withoutPrefix } from './projects.ts';
import type { ProjectsOptions } from './projects.ts';
import { createAuth } from './auth.ts';
import type { Auth } from './auth.ts';
import type { AuthStore } from './store.ts';
import { mayMaintain, sameKey, startLive } from './live.ts';
import type { Live } from './live.ts';
import { plainLog } from './log-line.ts';
import { mcpServer } from './mcp.ts';
import { Registry } from './registry.ts';
import { followBuilds } from './rebuild.ts';
import { REGISTRY_RECORD, projectRecord, sealedRecord, tokenKeyFrom } from './sealed.ts';
import type { SealedRecord } from './sealed.ts';
import { restore } from './store.ts';
import type { TrialOptions } from './trial.ts';
import { SCHEMES, describeDatabase, kindOfAddress, openDatabase } from './stores.ts';
import type { Database } from './stores.ts';

export type { Database } from './stores.ts';

export { SERVE_USAGE } from './usage.ts';

/** What the live side needs that differs between the product's source and a release. */
export interface LiveParts {
  /** The script of the drawing process. */
  readonly drawerFile: string;
  /** What to hand that script, such as the generated list of registrations. */
  readonly drawerArgs?: (registry: Registry, outDir: string | undefined) => readonly string[];
  /** The release's library folder, for the projects of a hosted registry to be built on. `INREGISTER_LIBRARY` overrides it. */
  readonly library?: string;
  /** The blocks' stylesheet, with no brand in it. Asked for again after every change. */
  readonly blocksCss: (registry: Registry) => string | Promise<string>;
}

export interface ServeOptions {
  readonly definitionDir: string;
  readonly outDir?: string;
  /** The folder the site serves as it stands. With `outDir`, font and picture files are written there too. */
  readonly filesDir?: string;
  /** With a port, pages are served as HTML5 and the web socket is opened. 0 takes any free port. */
  readonly port?: number;
  /** A hosted service: it answers on every address, over HTTP only, and changes need the write key. */
  readonly public?: boolean;
  /** Run the manifest's `postGenerate` command after each accepted change. Only on your own machine: refused with `--public` or any host name set. */
  readonly runPostGenerate?: boolean;
}

export function parseServeArgs(args: readonly string[]): ServeOptions {
  let definitionDir: string | undefined;
  let outDir: string | undefined;
  let filesDir: string | undefined;
  let port: number | undefined;
  let open = false;
  let runPost = false;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] ?? '';
    if (arg === '--out') {
      index += 1;
      outDir = args[index];
      if (outDir === undefined) throw new Error('--out needs a folder.');
    } else if (arg === '--files') {
      index += 1;
      filesDir = args[index];
      if (filesDir === undefined || filesDir.startsWith('--')) throw new Error('--files needs a folder.');
    } else if (arg === '--port') {
      index += 1;
      port = Number(args[index]);
      if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('--port needs a number from 0 to 65535.');
    } else if (arg === '--public') open = true;
    else if (arg === '--run-post-generate') runPost = true;
    else if (arg.startsWith('--')) throw new Error(`Unknown option ${arg}.`);
    else definitionDir ??= arg;
  }
  return { definitionDir: definitionDir ?? 'definition', ...(outDir === undefined ? {} : { outDir }), ...(filesDir === undefined ? {} : { filesDir }), ...(port === undefined ? {} : { port }), ...(open ? { public: true } : {}), ...(runPost ? { runPostGenerate: true } : {}) };
}

/**
 * Picks the database from the environment, by the scheme of its address.
 *
 * - `DATABASE_URL` with `postgres://` or `postgresql://` is PostgreSQL, `mongodb://` or `mongodb+srv://` is MongoDB,
 *   `sqlite:<path>` is a SQLite file and `file:<folder>` is plain JSON files.
 * - `MONGODB_URI` is MongoDB, as before.
 * - `INREGISTER_STORE_MODULE` names a module of your own that opens the stores. `DATABASE_URL` then goes to it, with any scheme.
 * - With none of them set, changes are kept in memory only.
 *
 * Setting both `DATABASE_URL` and `MONGODB_URI` is a mistake.
 */
export function chooseDatabase(env: Readonly<Record<string, string | undefined>>): Database {
  const address = (env['DATABASE_URL'] ?? '').trim();
  const mongo = (env['MONGODB_URI'] ?? '').trim();
  const module = (env['INREGISTER_STORE_MODULE'] ?? '').trim();
  if (address !== '' && mongo !== '') throw new Error('Both DATABASE_URL and MONGODB_URI are set. Set only one: the registry keeps its changes in one database.');
  if (module !== '') return { kind: 'module', url: address !== '' ? address : mongo, module };
  if (address !== '') {
    const kind = kindOfAddress(address);
    if (kind === undefined) {
      if (/^[A-Za-z]:[\\/]/.test(address)) throw new Error(`DATABASE_URL "${address}" starts with a drive letter, not a scheme. Write sqlite:${address} for a SQLite file, or file:${address} for a folder of JSON files.`);
      throw new Error(
        `DATABASE_URL "${address.replace(/\/\/[^@/]*@/, '//***@')}" does not start with a known scheme. Use ${SCHEMES}. ` +
          'For any other database, write a store module and set INREGISTER_STORE_MODULE to its path or package name: see packages/service/STORES.md.',
      );
    }
    return { kind, url: address };
  }
  if (mongo !== '') return { kind: 'mongodb', url: mongo };
  return { kind: 'memory' };
}

/** The host names this service answers for: `INREGISTER_HOSTS` (a comma list), then the one Render gives it. */
export function hostsFromEnv(env: Readonly<Record<string, string | undefined>>): string[] {
  return [...(env['INREGISTER_HOSTS'] ?? '').split(','), env['RENDER_EXTERNAL_HOSTNAME'] ?? ''].map(host => host.trim()).filter(host => host !== '');
}

/**
 * The trial of a brand colour (see trial.ts): `INREGISTER_TRIAL_BRAND` names the brand, `INREGISTER_TRIAL_SETTINGS` the
 * settings (a comma list). Both are needed, or the trial is off.
 */
export function trialFromEnv(env: Readonly<Record<string, string | undefined>>): TrialOptions | undefined {
  const brand = (env['INREGISTER_TRIAL_BRAND'] ?? '').trim();
  const settings = (env['INREGISTER_TRIAL_SETTINGS'] ?? '').split(',').map(name => name.trim()).filter(name => /^--[a-z0-9-]+$/.test(name));
  return brand === '' || settings.length === 0 ? undefined : { brand, settings };
}

/** What a hosted registry is told: who it answers for, how a script may write, and how a person signs in with GitHub. */
export interface PublicOptions {
  readonly hosts: readonly string[];
  readonly writeKey?: string;
  /** The SHA-256 of a write key, for a project, whose key is never kept. */
  readonly writeKeyHash?: string;
  /** Logins that may change state/tiers.json, from `INREGISTER_MAINTAINERS`. */
  readonly maintainers?: () => readonly string[];
  /** The backend's own key, from `INREGISTER_BACKEND_KEY`. */
  readonly backendKey?: string;
  /** Only for a project: which of its named owners a request comes from, as its front door let them in (record 0058). */
  readonly owner?: (request: IncomingMessage) => { readonly login: string; readonly id: number } | undefined;
  readonly github?: {
    readonly clientId: string;
    readonly clientSecret: string;
    readonly writers: () => readonly string[];
    readonly store?: AuthStore;
    readonly fetch?: typeof fetch;
    /** For tests: the clock. */
    readonly now?: () => number;
    /** The public address, when it is not https://<the first host>. */
    readonly baseUrl?: string;
  };
}

/** The most a font file may be, from `INREGISTER_MAX_ASSET_BYTES`. `undefined` (the default, 2 MB) when it is unset or not a whole number above zero. */
function assetLimit(env: NodeJS.ProcessEnv, log: (line: string) => void): number | undefined {
  const given = (env['INREGISTER_MAX_ASSET_BYTES'] ?? '').trim();
  if (given === '') return undefined;
  const most = Number(given);
  if (Number.isSafeInteger(most) && most > 0) return most;
  log(`INREGISTER_MAX_ASSET_BYTES is "${given}", which is not a whole number of bytes above zero, so the default of 2 MB is used.`);
  return undefined;
}

/**
 * Who may do what with the projects of a hosted registry, from its write key, its sign-in and its maintainers list.
 * The write key and any signed-in writer may list projects; the write key and a signed-in maintainer may make one and
 * give it a new key (0028); a signed-in maintainer alone may name its owners, and a signed-in writer opens a project
 * only when the project names them (0058).
 */
export function projectAccess(options: { readonly writeKey?: string; readonly auth: Auth | undefined; readonly maintainers: () => readonly string[] }): Pick<ProjectsOptions, 'isAdmin' | 'maintainer' | 'signedIn' | 'maintainers' | 'resourceMetadataUrl'> {
  const { writeKey, auth } = options;
  const bearer = (request: IncomingMessage): string | undefined => /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1];
  const isWriteKey = (shown: string): boolean => writeKey !== undefined && writeKey !== '' && sameKey(shown, writeKey);
  return {
    isAdmin: request => {
      const shown = bearer(request);
      return shown !== undefined && (isWriteKey(shown) || auth?.whoIs(shown) !== undefined);
    },
    maintainer: request => {
      const shown = bearer(request);
      if (shown === undefined) return undefined;
      if (isWriteKey(shown)) return 'write-key';
      const who = auth?.whoIsWithId(shown);
      return who !== undefined && mayMaintain(options.maintainers(), who.login, who.id) ? who.login : undefined;
    },
    maintainers: options.maintainers,
    ...(auth === undefined
      ? {}
      : {
          signedIn: (token: string) => auth.whoIsWithId(token),
          resourceMetadataUrl: (name: string) => auth.resourceMetadataUrl.replace(/\/mcp$/, `/p/${name}/mcp`),
        }),
  };
}

/** Starts the live side for a registry: the drawing process, the pages, the stylesheet and the web socket. */
export async function startLiveFor(
  registry: Registry,
  parts: LiveParts,
  options: {
    port?: number;
    outDir?: string;
    log?: (line: string) => void;
    public?: PublicOptions;
    version?: string;
    saved?: boolean;
    commit?: string;
    maxAssetBytes?: number;
    /** The salt for entry hashes. Left out, each start makes its own. */
    signalSalt?: string;
    maxSignalCounts?: number;
    /** What a visitor may try (see trial.ts). Left out, nothing. */
    trial?: TrialOptions;
    /** Where the gateway's tokens are kept, sealed (record 0136). Left out, they are held in memory only. */
    gatewayTokens?: SealedRecord;
    /** For a registry that a front door routes to, as a project: do not listen, and say the path it is reached under. */
    attach?: boolean;
    behindProxy?: boolean;
    urlPrefix?: string;
    /** Adds routes in front of the registry's own. Given who may write, it answers for them. */
    extend?: (context: { readonly auth: Auth | undefined }) => Promise<{ before: (request: IncomingMessage, response: ServerResponse) => Promise<boolean>; beforeUpgrade: (request: IncomingMessage, socket: Duplex, head: Buffer) => boolean; close: () => Promise<void> }>;
  },
): Promise<Live> {
  const { github, ...hosted } = options.public ?? { hosts: [] };
  const baseUrl = github?.baseUrl ?? (hosted.hosts[0] === undefined ? undefined : `https://${hosted.hosts[0]}`);
  if (github !== undefined && baseUrl === undefined) options.log?.('auth: no host name is set, so signing in is off: set INREGISTER_HOSTS.');
  const auth =
    github === undefined || baseUrl === undefined
      ? undefined
      : await createAuth({ ...github, baseUrl, ...(options.behindProxy === true ? { behindProxy: true } : {}), ...(options.log === undefined ? {} : { log: options.log }) });
  const extra = await options.extend?.({ auth });
  const drawer = new PageDrawer(parts.drawerFile, parts.drawerArgs?.(registry, options.outDir) ?? []);
  const live = await startLive(registry, {
    port: options.port ?? 0,
    ...(options.attach === true ? { attach: true } : {}),
    ...(options.behindProxy === true ? { behindProxy: true } : {}),
    ...(options.urlPrefix === undefined ? {} : { urlPrefix: options.urlPrefix }),
    ...(extra === undefined ? {} : { before: extra.before, beforeUpgrade: extra.beforeUpgrade }),
    draw: drawOptions => drawer.draw(drawOptions),
    blocksCss: () => parts.blocksCss(registry),
    ...(options.log === undefined ? {} : { log: options.log }),
    ...(options.public === undefined ? {} : { public: { ...hosted, ...(auth === undefined ? {} : { auth }) } }),
    saved: options.saved === true,
    ...(options.maxAssetBytes === undefined ? {} : { maxAssetBytes: options.maxAssetBytes }),
    ...(options.signalSalt === undefined ? {} : { signalSalt: options.signalSalt }),
    ...(options.maxSignalCounts === undefined ? {} : { maxSignalCounts: options.maxSignalCounts }),
    ...(options.trial === undefined ? {} : { trial: options.trial }),
    ...(options.gatewayTokens === undefined ? {} : { gatewayTokens: options.gatewayTokens }),
    release: options.version ?? '0.0.0',
    ...(options.commit === undefined ? {} : { commit: options.commit }),
    mcp: ({ write, signIn, url, who, maintainer }) => mcpServer(registry, options.version ?? '0.0.0', url, { readOnly: !write && !signIn, signedIn: write, ...(who === undefined ? {} : { who }), ...(maintainer === true ? { maintainer } : {}), ...(options.maxAssetBytes === undefined ? {} : { maxAssetBytes: options.maxAssetBytes }), ...(options.log === undefined ? {} : { log: options.log }) }),
  });
  return {
    ...live,
    async close() {
      await live.close();
      drawer.close();
      await extra?.close();
    },
  };
}

/**
 * Runs the registry as a local service, speaking MCP on standard input and output, until the host closes it.
 * With `--out`, the generated files are written again after every accepted change.
 * With `--port`, pages are also served as HTML5 at that port, with a web socket that sends each change as it lands.
 * With `--public` it is a hosted service: no standard input, every address, the port from `--port` or `PORT`, the host
 * names from `INREGISTER_HOSTS` (and `RENDER_EXTERNAL_HOSTNAME`), and the write key from `INREGISTER_WRITE_KEY`.
 * With `DATABASE_URL` (postgres://, mongodb://, sqlite: or file:), `MONGODB_URI` or `INREGISTER_STORE_MODULE` set, every
 * accepted change is saved there and laid back over the files when the service starts. See `chooseDatabase`.
 * With `INREGISTER_TOKEN_KEY` set too, the tokens its gateway holds are kept there, sealed with that key (record 0136).
 * With `INREGISTER_BUILD_HOOK` set, every accepted change also asks the site to build again, through that hook.
 * Everything said to a person goes to standard error: standard output carries only the protocol.
 */
export async function runServe(args: readonly string[], version: string, parts?: LiveParts): Promise<number> {
  const options = parseServeArgs(args);
  if (options.runPostGenerate === true && (options.public === true || hostsFromEnv(process.env).length > 0)) throw new Error('--run-post-generate runs a shell command from the definition, so it is only for a registry on your own machine. It is refused with --public, and when INREGISTER_HOSTS is set.');
  const log = plainLog(line => console.error(line));
  // What was saved is laid back over the files before the registry reads them.
  const database: Database = options.public === true ? chooseDatabase(process.env) : { kind: 'memory' };
  const tokenKey = options.public === true ? tokenKeyFrom(process.env['INREGISTER_TOKEN_KEY']) : undefined;
  // Read once. The processes this one starts, such as the one that draws pages, are not handed it.
  delete process.env['INREGISTER_TOKEN_KEY'];
  const { store, openAuth, openSealed } = await openDatabase(database);
  const databaseName = describeDatabase(database);
  const kept = store === undefined ? undefined : await restore(options.definitionDir, withoutPrefix(store, PROJECT_PREFIX), log);
  const registry = new Registry(options.definitionDir, { ...(options.outDir === undefined ? {} : { outDir: options.outDir }), ...(options.filesDir === undefined ? {} : { filesDir: options.filesDir }), runPostGenerate: options.runPostGenerate === true, log, ...(options.public === true ? { strict: true } : {}), ...(kept?.held === undefined ? {} : { held: kept.held }) });
  // The `--out` folder says what the definition says from the start, not only after the first change through the door.
  registry.writeOut();
  const failing = registry.problems.filter(problem => problem.severity === 'error').length;
  log(`InRegisterAi registry for ${registry.definition.manifest.name}: ${Object.keys(registry.definition.entries).length} entries${failing === 0 ? '' : `, ${failing} problems to fix`}.`);

  if (options.public === true) {
    if (parts === undefined) throw new Error('This build cannot serve pages.');
    const env = process.env;
    const hosts = hostsFromEnv(env);
    const writeKey = env['INREGISTER_WRITE_KEY'];
    const backendKey = env['INREGISTER_BACKEND_KEY'];
    const githubId = env['GITHUB_CLIENT_ID'] ?? '';
    const githubSecret = env['GITHUB_CLIENT_SECRET'] ?? '';
    const writers = (env['INREGISTER_WRITERS'] ?? '').split(',').map(login => login.trim()).filter(login => login !== '');
    const signIn = githubId !== '' && githubSecret !== '';
    const authStore = signIn && openAuth !== undefined ? await openAuth() : undefined;
    const sealedStore = tokenKey === undefined ? undefined : await openSealed?.();
    const gatewayTokens = (name: string): { gatewayTokens?: SealedRecord } => (tokenKey === undefined || sealedStore === undefined ? {} : { gatewayTokens: sealedRecord(sealedStore, tokenKey, name) });
    if (tokenKey !== undefined) log(sealedStore === undefined ? `gateway: WARNING: INREGISTER_TOKEN_KEY is set, but ${store === undefined ? 'no database is' : `${databaseName} has no openSealedStore`}, so site tokens are held in memory only.` : `gateway: site tokens are kept in ${databaseName}, sealed.`);
    const port = options.port ?? Number(env['PORT'] ?? 0);
    const maxAssetBytes = assetLimit(env, log);
    // Projects: a registry of their own for each team, on this service. Off unless asked for.
    const projectsOn = ['1', 'true', 'on', 'yes'].includes((env['INREGISTER_PROJECTS'] ?? '').trim().toLowerCase());
    const library = resolve(env['INREGISTER_LIBRARY'] ?? parts.library ?? 'dist/release/library');
    // A new project starts from the release's neutral brand, not from this registry's (0132). One made before keeps this one.
    const neutralFile = join(library, 'brands', `${NEUTRAL_BRAND.id}.css`);
    const brandFile = join(registry.root, 'brands', `${registry.definition.manifest.defaultBrand}.css`);
    const behindProxy = /^(1|true|yes|on)$/i.test((env['INREGISTER_BEHIND_PROXY'] ?? '').trim());
    const projectsPossible = projectsOn && existsSync(join(library, 'library.json')) && existsSync(neutralFile);
    if (projectsOn && !projectsPossible) log(`projects: INREGISTER_PROJECTS is on, but there is no release library at ${library} (set INREGISTER_LIBRARY), so projects are off.`);
    const trial = trialFromEnv(env);
    if (trial !== undefined) log(`trial: anyone may try ${trial.settings.join(', ')} of brand "${trial.brand}" at /try/brand.${registry.definition.manifest.brands.includes(trial.brand) ? '' : ' There is no such brand, so it answers 404.'}`);
    const hosted = await startLiveFor(registry, parts, {
      port,
      behindProxy,
      ...gatewayTokens(REGISTRY_RECORD),
      ...(trial === undefined ? {} : { trial }),
      ...(!projectsPossible
        ? {}
        : {
            extend: async ({ auth }: { auth: Auth | undefined }) => {
              const projects = await Projects.open({
                root: resolve(env['INREGISTER_PROJECTS_DIR'] ?? join(tmpdir(), 'inregister-projects')),
                library,
                brand: { ...NEUTRAL_BRAND, css: readFileSync(neutralFile, 'utf8') },
                ...(!existsSync(brandFile) ? {} : { earlierBrand: { id: registry.definition.manifest.defaultBrand, name: ownValue(registry.definition.manifest.brandNames, registry.definition.manifest.defaultBrand) ?? registry.definition.manifest.defaultBrand, css: readFileSync(brandFile, 'utf8') } }),
                ...(store === undefined ? {} : { store }),
                hosts,
                behindProxy,
                ...(Number(env['INREGISTER_PROJECT_MAX_BYTES']) > 0 ? { maxBytes: Number(env['INREGISTER_PROJECT_MAX_BYTES']) } : {}),
                ...(Number(env['INREGISTER_PROJECT_MAX_FILES']) > 0 ? { maxFiles: Number(env['INREGISTER_PROJECT_MAX_FILES']) } : {}),
                ...(Number(env['INREGISTER_MAX_PROJECTS']) > 0 ? { max: Number(env['INREGISTER_MAX_PROJECTS']) } : {}),
                log,
                ...projectAccess({ ...(writeKey === undefined ? {} : { writeKey }), auth, maintainers: () => (process.env['INREGISTER_MAINTAINERS'] ?? '').split(',').map(login => login.trim()).filter(login => login !== '') }),
                start: (projectRegistry, project) =>
                  startLiveFor(projectRegistry, parts, { attach: true, behindProxy, urlPrefix: `/p/${project.name}`, version, log, saved: store !== undefined, ...gatewayTokens(projectRecord(project.name)), public: { hosts, writeKeyHash: project.keyHash, owner: project.owner } }),
              });
              log(`projects: on, ${projects.names.length} running. They are made with POST /projects.`);
              return { before: (request, response) => projects.before(request, response), beforeUpgrade: (request, socket, head) => projects.beforeUpgrade(request, socket, head), close: () => projects.close() };
            },
          }),
      version,
      ...(options.outDir === undefined ? {} : { outDir: options.outDir }),
      log,
      public: {
        hosts,
        maintainers: () => (process.env['INREGISTER_MAINTAINERS'] ?? '').split(',').map(login => login.trim()).filter(login => login !== ''),
        ...(writeKey === undefined || writeKey === '' ? {} : { writeKey }),
        ...(backendKey === undefined || backendKey === '' ? {} : { backendKey }),
        ...(signIn ? { github: { clientId: githubId, clientSecret: githubSecret, writers: () => writers, ...(authStore === undefined ? {} : { store: authStore }) } } : {}),
      },
      saved: store !== undefined,
      ...(maxAssetBytes === undefined ? {} : { maxAssetBytes }),
      // Render gives every service the commit it was built from. INREGISTER_COMMIT is for any other host.
      ...((env.RENDER_GIT_COMMIT ?? env.INREGISTER_COMMIT) === undefined ? {} : { commit: (env.RENDER_GIT_COMMIT ?? env.INREGISTER_COMMIT) as string }),
    });
    console.error(`Hosted at ${hosted.url}/ on port ${hosted.port}. ${hosts.length === 0 ? 'No host name is set, so only this machine is answered: set INREGISTER_HOSTS.' : `It answers for ${hosts.join(', ')}.`}`);
    const keyed = writeKey !== undefined && writeKey !== '';
    console.error(
      signIn
        ? `Changes need a GitHub sign-in${keyed ? ' or the write key' : ''}. ${writers.length === 0 ? 'WARNING: INREGISTER_WRITERS is empty, so nobody can sign in to write.' : `${writers.length} login(s) may write.`}${authStore === undefined ? ' Sign-ins are kept in memory only: they are lost when the service restarts, because no database is set: set DATABASE_URL.' : ` Sign-ins are saved to ${databaseName}.`}`
        : keyed
          ? 'Changes need the write key. Set GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET and INREGISTER_WRITERS to let people sign in with GitHub instead.'
          : 'No write key and no GitHub sign-in are set, so nothing can be changed.',
    );
    const unfollow = kept?.follow(registry);
    // The site's build is one more subscriber: every accepted change asks it to build again.
    const hook = env['INREGISTER_BUILD_HOOK'];
    const builds = hook === undefined || hook === '' ? undefined : followBuilds(registry, hook, { log });
    console.error(builds === undefined ? 'No INREGISTER_BUILD_HOOK is set, so the site is not asked to build again after a change.' : "Every accepted change asks the site to build again, through its build hook.");
    console.error(
      store === undefined
        ? "WARNING: no database is set (DATABASE_URL), so nothing registered here is saved. On a host that wipes its disk when it restarts, every change is lost at the next restart. Set DATABASE_URL to a postgres://, mongodb://, sqlite: or file: address, or name a store module in INREGISTER_STORE_MODULE."
        : `Accepted changes are saved to ${databaseName}.${kept === undefined || kept.restored.length === 0 ? '' : ` ${kept.restored.length} saved file(s) were laid back over the definition.`}`,
    );
    // A hosted service is reached by strangers. One request that goes wrong is said and the service carries on.
    process.on('uncaughtException', problem => log(`An error was not handled: ${problem.stack ?? problem.message}`));
    process.on('unhandledRejection', problem => log(`A failure was not handled: ${String(problem)}`));
    return new Promise(resolve => {
      const stop = (): void => {
        unfollow?.();
        // Whatever was accepted is saved, and a waiting build asked for, before the service lets go.
        void Promise.all([kept?.settled(), builds?.stop()])
          .then(() => Promise.all([hosted.close(), store?.close(), authStore?.close(), sealedStore?.close()]))
          .then(() => resolve(0));
      };
      process.once('SIGINT', stop);
      process.once('SIGTERM', stop);
    });
  }

  let live: Live | undefined;
  if (options.port !== undefined) {
    if (parts === undefined) throw new Error('This build cannot serve pages.');
    const trial = trialFromEnv(process.env);
    live = await startLiveFor(registry, parts, { ...(trial === undefined ? {} : { trial }), port: options.port, version, ...(options.outDir === undefined ? {} : { outDir: options.outDir }), log });
    console.error(`Pages are served at ${live.url}/ and changes are sent on ${live.url.replace('http', 'ws')}/live.`);
  }
  const handle = serveStdio(() => mcpServer(registry, version, live?.url));
  return new Promise(resolve => {
    let stopping = false;
    const stop = (): void => {
      if (stopping) return;
      stopping = true;
      void Promise.all([handle.close(), live?.close()]).then(() => resolve(0));
    };
    process.on('SIGINT', stop);
    process.on('SIGTERM', stop);
    process.stdin.on('end', stop);
  });
}
