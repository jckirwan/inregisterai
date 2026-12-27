/**
 * Projects: a hosted registry that more than one team uses.
 *
 * The registry itself is one shared definition. A project is a registry of its own, on the same service, built on the
 * release's library. It has its own definition, its own saved changes and its own key. Everything under `/p/<name>/`
 * answers only to that key, for reading as well as writing, so two projects cannot see or change each other's blocks, and
 * the blocks a project's `find` returns are the release's blocks plus its own: never a block the release cannot draw.
 *
 * Making a project, listing them and changing a key belong to whoever may write the shared registry (its write key or a
 * sign-in). A project's key is shown once, when it is made or changed. Only its SHA-256 is kept.
 *
 * A project may also name owners (record 0058): GitHub accounts as `login:id`, named by a signed-in maintainer of the
 * registry. An owner opens the project by signing in, in place of the key, and passes the owner rules (IR901, IR902,
 * IR903, IR905, IR906) on that project only. The key is a writer and never the owner. Who the owner is crosses from this front
 * door to the project through the request object itself, never through anything a caller can send.
 */
import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join, relative } from 'node:path';
import type { Duplex } from 'node:stream';
import { readLimited } from './body.ts';
import { mayMaintain, sameKey } from './live.ts';
import type { Live } from './live.ts';
import { CALLS_A_MINUTE, isRegistryGatewayCall, noSuchCall } from './gateway.ts';
import { RateWindow, addressGroup, clientAddress } from './rate.ts';
import { Registry } from './registry.ts';
import { placeIn } from './place.ts';
import { restore } from './store.ts';
import type { Kept, Store, StoredFile } from './store.ts';

/** Where projects keep what they save, inside the one store. The shared registry's own copy never reads these paths. */
export const PROJECT_PREFIX = '~projects/';
const NAME = /^[a-z][a-z0-9-]{1,38}[a-z0-9]$/;
/** Names that would collide with a route. */
const RESERVED = new Set(['admin', 'api', 'health', 'live', 'mcp', 'state', 'pages', 'assets', 'projects', 'try', 'backend', 'content']);
/** How long a ticket for the live socket lasts, in seconds. */
const TICKET_SECONDS = 30;
const SHA = (text: string): string => createHash('sha256').update(text).digest('hex');

/** A store that sees only the paths under a prefix, with the prefix taken off. */
export function scopedStore(store: Store, prefix: string): Store {
  return {
    load: async () => (await store.load()).filter(file => file.path.startsWith(prefix)).map(file => ({ ...file, path: file.path.slice(prefix.length) })),
    save: files => store.save(files.map(file => ({ ...file, path: prefix + file.path }))),
    drop: paths => store.drop(paths.map(path => prefix + path)),
    close: async () => undefined,
  };
}

/** A store that does not see the paths under a prefix. The shared registry reads this one. */
export function withoutPrefix(store: Store, prefix: string): Store {
  return {
    load: async () => (await store.load()).filter(file => !file.path.startsWith(prefix)),
    save: files => store.save(files.filter(file => !file.path.startsWith(prefix))),
    drop: paths => store.drop(paths.filter(path => !path.startsWith(prefix))),
    close: () => store.close(),
  };
}

export interface StarterBrand {
  readonly id: string;
  readonly name: string;
  readonly css: string;
}

interface Meta {
  readonly name: string;
  readonly keyHash: string;
  readonly created: string;
  /** The project's owners, as `login:id`. Left out, or empty, it has none. */
  readonly owners?: readonly string[];
  /** Set on a project that started from the product's neutral brand (0132). One made before it started from the registry's own. */
  readonly start?: 'neutral';
}

/** A signed-in GitHub account. */
export interface SignedIn {
  readonly login: string;
  readonly id: number;
}

/** An owner entry: a GitHub login and its account number. */
const OWNER = /^[a-z0-9](?:[a-z0-9-]{0,38})?:[1-9][0-9]{0,15}$/;
const goodOwners = (owners: unknown): owners is readonly string[] => Array.isArray(owners) && owners.length <= 50 && owners.every(owner => typeof owner === 'string' && OWNER.test(owner));

export interface ProjectsOptions {
  /** A folder to keep the projects' working copies in. It is made again from the store at every start. */
  readonly root: string;
  /** The release's library folder. A project's definition is built on it. */
  readonly library: string;
  /** What a new project starts from: the product's neutral brand, as the release carries it (0132). */
  readonly brand: StarterBrand;
  /** What a project made before 0132 started from, and still does: one brand copied from the shared registry. */
  readonly earlierBrand?: StarterBrand;
  readonly store?: Store;
  readonly hosts: readonly string[];
  /** The most projects. */
  readonly max?: number;
  /** The most bytes, and the most files, a project may hold. Defaults 8 MB and 1000. */
  readonly maxBytes?: number;
  readonly maxFiles?: number;
  /** Is this service behind a proxy that adds the caller's address? Only then is the last X-Forwarded-For entry trusted. */
  readonly behindProxy?: boolean;
  /**
   * Starts the live side of one project's registry, attached to this service. `owner` says which named owner of this
   * project a request comes from, when the front door let it in by their sign-in. Give it to the project's live side.
   */
  readonly start: (registry: Registry, project: { readonly name: string; readonly keyHash: string; readonly owner: (request: IncomingMessage) => SignedIn | undefined }) => Promise<Live>;
  /** Is this request from someone who may write the shared registry? */
  readonly isAdmin: (request: IncomingMessage) => boolean;
  /**
   * Who may make a project or give one a new key, as the name to log: "write-key", or the login of a maintainer.
   * `undefined` means this caller may not. When this is not given, anyone `isAdmin` accepts may, and is logged as "admin".
   */
  readonly maintainer?: (request: IncomingMessage) => string | undefined;
  /** The signed-in account a bearer token belongs to, while it may still write. Left out, nobody can sign in to a project. */
  readonly signedIn?: (token: string) => SignedIn | undefined;
  /** The registry's maintainers, as `login:id`. Only a signed-in one of them may name a project's owners. Read on every request. */
  readonly maintainers?: () => readonly string[];
  /** Where an AI tool learns how to sign in to one project, for its `401`. Left out when nobody can sign in. */
  readonly resourceMetadataUrl?: (name: string) => string;
  readonly log?: (line: string) => void;
}

interface Running {
  meta: Meta;
  /** What the project's own live side is told to accept. A caller shows the project's key, and the front door swaps in this. */
  readonly inner: string;
  readonly registry: Registry;
  readonly live: Live;
  readonly kept: Kept | undefined;
  readonly stop: () => void;
}

/** What a project starts as: a definition on the release, with one brand, no pages and no words. */
function writeStarter(folder: string, library: string, name: string, brand: StarterBrand): void {
  const manifest = {
    name,
    brands: [brand.id],
    defaultBrand: brand.id,
    brandNames: { [brand.id]: brand.name },
    languages: ['en'],
    defaultLanguage: 'en',
    rightToLeft: [],
    targets: ['web'],
    library: relative(folder, library).split('\\').join('/'),
  };
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(join(folder, 'brands'), { recursive: true });
  mkdirSync(join(folder, 'words'), { recursive: true });
  writeFileSync(join(folder, 'inregister.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(join(folder, 'brands', `${brand.id}.css`), brand.css);
  writeFileSync(join(folder, 'words', 'en.json'), '{}\n');
}

export class Projects {
  readonly #options: ProjectsOptions;
  readonly #running = new Map<string, Running>();
  readonly #failed = new RateWindow(30, 60_000);
  /** Gateway calls from one address, counted before any project is looked up, so names cannot be tried fast. */
  readonly #gatewayCalls = new RateWindow(CALLS_A_MINUTE, 60_000);
  /** Tickets for the live socket: single use, short lived, in memory only. */
  /** The unused live codes of each project, so one project's asks never push out another's. */
  readonly #tickets = new Map<string, Map<string, number>>();
  /** Names that are stored but could not be started. They still count toward the most. */
  readonly #broken = new Set<string>();
  /**
   * Which owner the front door let a request in as, and for which project. Keyed by the request object, so only code in
   * this process can set it: a caller cannot send it in a header or an address.
   */
  readonly #owners = new WeakMap<IncomingMessage, SignedIn & { readonly project: string }>();
  /** Making and changing projects happen one at a time. */
  #turn: Promise<unknown> = Promise.resolve();
  readonly #log: (line: string) => void;
  readonly #max: number;

  private constructor(options: ProjectsOptions) {
    this.#options = options;
    this.#log = options.log ?? ((): void => undefined);
    this.#max = options.max ?? 20;
  }

  /** Starts every project the store remembers. */
  static async open(options: ProjectsOptions): Promise<Projects> {
    const projects = new Projects(options);
    const stored = options.store === undefined ? [] : await options.store.load();
    for (const file of stored) {
      const match = /^~projects\/([^/]+)\/project\.json$/.exec(file.path);
      if (match === null || file.content === null) continue;
      try {
        await projects.#start(JSON.parse(file.content) as Meta, match[1]);
      } catch (problem) {
        projects.#broken.add(match[1] ?? '');
        projects.#log(`projects: ${match[1] ?? ''} could not be started: ${problem instanceof Error ? problem.message : String(problem)}`);
      }
    }
    return projects;
  }

  get names(): string[] {
    return [...this.#running.keys()].sort();
  }

  async #start(meta: Meta, segment: string = meta.name): Promise<Running> {
    // A name from the store is checked before it is used for a path or a prefix.
    if (typeof meta.name !== 'string' || !NAME.test(meta.name) || RESERVED.has(meta.name) || meta.name !== segment || !/^[0-9a-f]{64}$/.test(String(meta.keyHash))) throw new Error(`the stored project "${String(segment)}" has a name or key that is not valid`);
    // A stored list of owners that is not all `login:id` is not used: the project starts with none.
    if (meta.owners !== undefined && !goodOwners(meta.owners)) {
      this.#log(`projects: ${meta.name} has a stored list of owners that is not valid, so it starts with no owners`);
      const { owners: _owners, ...rest } = meta;
      meta = rest;
    }
    const folder = placeIn(this.#options.root, join(meta.name, 'definition'));
    // A project keeps the brand it started from: its saved changes are laid back over these same files.
    const brand = meta.start === 'neutral' ? this.#options.brand : (this.#options.earlierBrand ?? this.#options.brand);
    writeStarter(folder, this.#options.library, meta.name, brand);
    const store = this.#options.store === undefined ? undefined : scopedStore(this.#options.store, `${PROJECT_PREFIX}${meta.name}/files/`);
    const kept = store === undefined ? undefined : await restore(folder, store, this.#log);
    const inner = randomBytes(32).toString('hex');
    const registry = new Registry(folder, { room: added => this.#room(folder, meta.name, added), log: this.#log, strict: true, ...(kept?.held === undefined ? {} : { held: kept.held }) });
    const name = meta.name;
    const owner = (request: IncomingMessage): SignedIn | undefined => {
      const held = this.#owners.get(request);
      return held === undefined || held.project !== name ? undefined : { login: held.login, id: held.id };
    };
    const live = await this.#options.start(registry, { name, keyHash: SHA(inner), owner });
    const running: Running = { meta, inner, registry, live, kept, stop: kept?.follow(registry) ?? ((): void => undefined) };
    this.#running.set(meta.name, running);
    this.#log(`projects: ${meta.name} is running at ${live.url}`);
    return running;
  }

  /** Makes a project. The key is in the answer and nowhere else. */
  create(name: string): Promise<{ readonly ok: true; readonly key: string } | { readonly ok: false; readonly status: number; readonly message: string }> {
    return this.#inTurn(() => this.#create(name));
  }

  #inTurn<T>(work: () => Promise<T>): Promise<T> {
    const next = this.#turn.then(work, work);
    this.#turn = next.catch(() => undefined);
    return next;
  }

  /** How much a project holds now, and whether a change that adds this much fits. A sentence when it does not. */
  #room(folder: string, name: string, added: { bytes: number; files: number }): string | undefined {
    const most = { bytes: this.#options.maxBytes ?? 8 * 1024 * 1024, files: this.#options.maxFiles ?? 1000 };
    const used = { bytes: 0, files: 0 };
    const walk = (path: string): void => {
      for (const entry of readdirSync(path, { withFileTypes: true })) {
        const full = join(path, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.isFile()) {
          used.files += 1;
          used.bytes += statSync(full).size;
        }
      }
    };
    try {
      walk(folder);
    } catch {
      return undefined;
    }
    if (used.files + added.files > most.files) return `The project "${name}" is full: it may hold ${most.files} files and has ${used.files}. Nothing was written. Remove something that is not needed.`;
    if (used.bytes + added.bytes > most.bytes) return `The project "${name}" is full: it may hold ${most.bytes} bytes and has ${used.bytes}. Nothing was written. Remove something that is not needed.`;
    return undefined;
  }

  async #create(name: string): Promise<{ readonly ok: true; readonly key: string } | { readonly ok: false; readonly status: number; readonly message: string }> {
    if (!NAME.test(name) || RESERVED.has(name)) return { ok: false, status: 422, message: `"${name}" is not a name a project can have. Use 3 to 40 lower-case letters, digits and hyphens, starting with a letter, and not a name this service uses.` };
    if (this.#running.has(name) || this.#broken.has(name)) return { ok: false, status: 409, message: `There is already a project called "${name}".` };
    if (this.#running.size + this.#broken.size >= this.#max) return { ok: false, status: 429, message: `This service holds at most ${this.#max} projects.` };
    const key = randomBytes(32).toString('hex');
    const meta: Meta = { name, keyHash: SHA(key), created: new Date().toISOString(), start: 'neutral' };
    await this.#save(meta);
    await this.#start(meta);
    return { ok: true, key };
  }

  /** Gives a project a new key. The old one stops working at once, with its tickets and open sockets. The project keeps running. */
  rotate(name: string): Promise<string | undefined> {
    return this.#inTurn(async () => {
      const running = this.#running.get(name);
      if (running === undefined) return undefined;
      const key = randomBytes(32).toString('hex');
      const meta: Meta = { ...running.meta, keyHash: SHA(key) };
      await this.#save(meta);
      running.meta = meta;
      // What the old key holder was given stops with it: tickets not yet used, and sockets already open.
      this.#tickets.delete(name);
      running.live.dropSubscribers();
      return key;
    });
  }

  async #save(meta: Meta): Promise<void> {
    const file: StoredFile = { path: `${PROJECT_PREFIX}${meta.name}/project.json`, content: JSON.stringify(meta), base: '', version: 0, at: new Date().toISOString() };
    await this.#options.store?.save([file]);
  }

  async #stop(running: Running): Promise<void> {
    running.stop();
    await running.kept?.settled();
    await running.live.close();
  }

  async close(): Promise<void> {
    await Promise.all([...this.#running.values()].map(running => this.#stop(running)));
    this.#running.clear();
  }

  /**
   * Who is asking for a project: the holder of its key, one of its named owners signed in, or no one it opens to.
   * Counts a wrong try.
   */
  #opens(request: IncomingMessage, project: Running | undefined): 'key' | SignedIn | undefined {
    const shown = /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1];
    let open: 'key' | SignedIn | undefined;
    if (project !== undefined && shown !== undefined) {
      if (sameKey(SHA(shown), project.meta.keyHash)) open = 'key';
      else {
        const who = this.#options.signedIn?.(shown);
        if (who !== undefined && mayMaintain(project.meta.owners ?? [], who.login, who.id)) open = who;
      }
    }
    if (open === undefined) this.#failed.over(clientAddress(request, this.#options.behindProxy === true));
    return open;
  }

  /** The signed-in maintainer of the registry this request comes from. The write key is never one. */
  #signedInMaintainer(request: IncomingMessage): SignedIn | undefined {
    const shown = /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1];
    const who = shown === undefined ? undefined : this.#options.signedIn?.(shown);
    return who !== undefined && mayMaintain(this.#options.maintainers?.() ?? [], who.login, who.id) ? who : undefined;
  }

  /** A project's owners, as `login:id`. `undefined` when there is no such project. */
  ownersOf(name: string): readonly string[] | undefined {
    const running = this.#running.get(name);
    return running === undefined ? undefined : (running.meta.owners ?? []);
  }

  /** Sets the whole list of a project's owners. `undefined` when there is no such project. */
  setOwners(name: string, owners: readonly string[]): Promise<readonly string[] | undefined> {
    return this.#inTurn(async () => {
      const running = this.#running.get(name);
      if (running === undefined) return undefined;
      const list = [...new Set(owners.map(owner => owner.toLowerCase()))];
      const { owners: _owners, ...rest } = running.meta;
      const meta: Meta = list.length === 0 ? rest : { ...rest, owners: list };
      await this.#save(meta);
      running.meta = meta;
      return list;
    });
  }

  /** The address of a project, and the part after it. */
  static #split(path: string): { name: string; rest: string } | undefined {
    const match = /^\/p\/([^/]+)(\/.*)?$/.exec(path);
    return match === null ? undefined : { name: decodeURIComponent(match[1] ?? ''), rest: match[2] ?? '/' };
  }

  /** Answers the project routes. True when the request was one of them. */
  async before(request: IncomingMessage, response: ServerResponse): Promise<boolean> {
    const url = new URL(request.url ?? '/', 'http://localhost');
    const say = (status: number, body: unknown, extra: Record<string, string> = {}): true => {
      response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...extra });
      response.end(JSON.stringify(body));
      return true;
    };
    const unauthorized = (name?: string): true => {
      // Where a tool learns to sign in is said for any name a project could have, so it tells nothing about which exist.
      const metadata = name === undefined || !NAME.test(name) ? undefined : this.#options.resourceMetadataUrl?.(name);
      return say(401, { error: 'unauthorized', error_description: metadata === undefined ? 'Show the project key as Authorization: Bearer <key>.' : "Show the project key as Authorization: Bearer <key>, or sign in as one of the project's owners." }, { 'www-authenticate': metadata === undefined ? 'Bearer' : `Bearer resource_metadata="${metadata}"` });
    };

    const inside = url.pathname.startsWith('/p/') ? Projects.#splitSafe(url.pathname) : undefined;
    // A project's gateway call is the one route a page reaches with no key (0060): it carries no cookie, forwards only the
    // project's own named calls with the project's own token, and nothing a caller sends can make it anything more.
    if (inside !== undefined && inside.rest.startsWith('/gateway/call/')) {
      if (this.#gatewayCalls.over(addressGroup(clientAddress(request, this.#options.behindProxy === true)))) return say(429, { error: 'Too many calls. Wait a minute.' }, { 'retry-after': '60', 'access-control-allow-origin': '*' });
      const project = this.#running.get(inside.name);
      let call = '';
      try {
        call = decodeURIComponent(inside.rest.slice('/gateway/call/'.length));
      } catch {
        call = '';
      }
      // An unknown project and an unknown call of a known one give the very same answer.
      if (project === undefined || project.live.handle === undefined || !isRegistryGatewayCall(project.registry.definition, call) || (request.method !== 'POST' && request.method !== 'OPTIONS')) {
        request.resume();
        noSuchCall(response);
        return true;
      }
      this.#owners.delete(request);
      delete request.headers.authorization;
      request.url = `${inside.rest}${url.search}`;
      await project.live.handle(request, response);
      return true;
    }
    if (inside !== undefined) {
      const project = this.#running.get(inside.name);
      // An unknown project, a wrong key and a sign-in that is not an owner look the same, so names cannot be found out.
      const opener = this.#opens(request, project);
      if (opener === undefined || project === undefined || project.live.handle === undefined) return unauthorized(inside.name);
      // An owner is told to the project through the request object, in this process only. A key holder is never an owner.
      if (opener === 'key') this.#owners.delete(request);
      else this.#owners.set(request, { project: inside.name, login: opener.login, id: opener.id });
      // A ticket, or a key that was put in the address, goes no further than here: not to the project, and not to a log.
      for (const name of ['access_token', 'ticket', 'key']) url.searchParams.delete(name);
      if (inside.rest === '/live-ticket') {
        if (request.method !== 'POST') return say(405, { error: 'POST /live-ticket, with the key in Authorization, gives a ticket for /live.' });
        const ticket = this.#ticket(inside.name);
        return say(200, { ticket, expiresIn: TICKET_SECONDS, note: `Open /live?ticket=<ticket> within ${TICKET_SECONDS} seconds. It works once.` });
      }
      request.url = `${inside.rest}${url.search}`;
      request.headers.authorization = `Bearer ${project.inner}`;
      await project.live.handle(request, response);
      return true;
    }

    if (url.pathname !== '/projects' && !url.pathname.startsWith('/projects/')) return false;
    if (!this.#options.isAdmin(request)) {
      // Wrong tries at the admin routes are counted with the project ones.
      if (this.#failed.over(clientAddress(request, this.#options.behindProxy === true))) return say(429, { error: 'Too many tries. Wait a minute.' }, { 'retry-after': '60' });
      return unauthorized();
    }
    const parts = url.pathname.split('/').filter(part => part !== '');
    const base = this.#options.hosts[0] === undefined ? '' : `https://${this.#options.hosts[0]}`;
    if (parts.length === 1 && request.method === 'GET') return say(200, { projects: this.names });
    if (parts.length === 3 && parts[2] === 'owners') return this.#ownersRoute(request, parts[1] ?? '', say);
    const mayChange = parts.length === 1 ? request.method === 'POST' : parts.length === 3 && parts[2] === 'key' && request.method === 'POST';
    const actor = this.#options.maintainer === undefined ? 'admin' : this.#options.maintainer(request);
    if (mayChange && actor === undefined) return say(403, { error: 'Only a maintainer or the write key may make a project or give one a new key.' });
    if (parts.length === 1 && request.method === 'POST') {
      const body = await readLimited(request, 2048);
      let name: unknown;
      try {
        name = body === 'too-large' ? undefined : (JSON.parse(body.toString('utf8')) as { name?: unknown }).name;
      } catch {
        name = undefined;
      }
      if (typeof name !== 'string') return say(400, { error: 'The body must be JSON like { "name": "acme" }.' });
      const made = await this.create(name);
      if (!made.ok) return say(made.status, { error: made.message });
      this.#log(`projects: ${name} was made by ${actor ?? 'admin'}`);
      return say(201, { name, key: made.key, url: `${base}/p/${name}`, mcp: `${base}/p/${name}/mcp`, note: 'This key is shown once. Keep it as a secret. Only its hash is kept here.' });
    }
    if (parts.length === 3 && parts[2] === 'key' && request.method === 'POST') {
      const key = await this.rotate(parts[1] ?? '');
      if (key !== undefined) this.#log(`projects: ${parts[1] ?? ''} was given a new key by ${actor ?? 'admin'}`);
      return key === undefined ? say(404, { error: `There is no project called "${parts[1] ?? ''}".` }) : say(200, { name: parts[1], key, note: 'The old key no longer works. This one is shown once.' });
    }
    return say(405, { error: 'GET /projects lists, POST /projects makes one, POST /projects/<name>/key gives it a new key, PUT /projects/<name>/owners names its owners.' });
  }

  /**
   * `GET /projects/<name>/owners` shows a project's owners to whoever may make projects. `PUT` sets the whole list, for a
   * signed-in maintainer of the registry only: never the write key, which is no one in particular (record 0058).
   */
  async #ownersRoute(request: IncomingMessage, name: string, say: (status: number, body: unknown) => true): Promise<true> {
    if (request.method === 'GET') {
      const actor = this.#options.maintainer === undefined ? 'admin' : this.#options.maintainer(request);
      if (actor === undefined) return say(403, { error: "Only a maintainer or the write key may see a project's owners." });
      const owners = this.ownersOf(name);
      return owners === undefined ? say(404, { error: `There is no project called "${name}".` }) : say(200, { name, owners });
    }
    if (request.method !== 'PUT') return say(405, { error: "GET /projects/<name>/owners shows a project's owners, PUT sets them." });
    const maintainer = this.#signedInMaintainer(request);
    if (maintainer === undefined) return say(403, { error: "Only a maintainer of this registry, signed in, may name a project's owners. The write key may not." });
    const body = await readLimited(request, 8192);
    let owners: unknown;
    try {
      owners = body === 'too-large' ? undefined : (JSON.parse(body.toString('utf8')) as { owners?: unknown }).owners;
    } catch {
      owners = undefined;
    }
    const lowered: unknown = Array.isArray(owners) ? owners.map((owner: unknown) => (typeof owner === 'string' ? owner.trim().toLowerCase() : owner)) : owners;
    if (!goodOwners(lowered)) return say(422, { error: 'The body must be JSON like { "owners": ["alice:12345"] }: at most 50 GitHub accounts, each its login and account number. [] takes every owner off.' });
    const set = await this.setOwners(name, lowered);
    if (set === undefined) return say(404, { error: `There is no project called "${name}".` });
    this.#log(`projects: ${name} was given ${set.length} owner(s) by ${maintainer.login}`);
    return say(200, { name, owners: set });
  }

  /** A new ticket for the live socket of one project. Old and spent ones are let go. */
  #ticket(name: string): string {
    const now = Date.now();
    let held = this.#tickets.get(name);
    if (held === undefined) this.#tickets.set(name, (held = new Map()));
    // They all live as long, so the oldest are first. Never more than a thousand at once for a project.
    for (const [ticket, until] of held) {
      if (until > now && held.size < 1000) break;
      held.delete(ticket);
    }
    const ticket = randomBytes(24).toString('hex');
    held.set(ticket, now + TICKET_SECONDS * 1000);
    return ticket;
  }

  /** Uses a ticket. It works once, for its own project, before it runs out. */
  #spend(ticket: string, name: string): boolean {
    const held = this.#tickets.get(name);
    const until = held?.get(ticket);
    if (held === undefined || until === undefined) return false;
    held.delete(ticket);
    return until > Date.now();
  }

  static #splitSafe(path: string): { name: string; rest: string } | undefined {
    try {
      return Projects.#split(path);
    } catch {
      return undefined;
    }
  }

  /** Takes a web socket upgrade for a project. True when it was one, whether or not it was let in. */
  beforeUpgrade(request: IncomingMessage, socket: Duplex, head: Buffer): boolean {
    const url = new URL(request.url ?? '/', 'http://localhost');
    const inside = url.pathname.startsWith('/p/') ? Projects.#splitSafe(url.pathname) : undefined;
    if (inside === undefined) return false;
    const project = this.#running.get(inside.name);
    // A browser cannot set a header on a web socket, so it brings a ticket from POST /p/<name>/live-ticket. The key never goes in an address.
    const ticket = url.searchParams.get('ticket') ?? '';
    request.url = inside.rest;
    if (project === undefined || project.live.upgrade === undefined || !this.#spend(ticket, inside.name)) {
      // A wrong ticket is counted like a wrong key.
      this.#failed.over(clientAddress(request, this.#options.behindProxy === true));
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return true;
    }
    project.live.upgrade(request, socket, head);
    return true;
  }
}
