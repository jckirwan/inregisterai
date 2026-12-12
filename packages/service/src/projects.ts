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
 */
import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join, relative } from 'node:path';
import type { Duplex } from 'node:stream';
import { readLimited } from './body.ts';
import { sameKey } from './live.ts';
import type { Live } from './live.ts';
import { RateWindow, clientAddress } from './rate.ts';
import { Registry } from './registry.ts';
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

interface Meta {
  readonly name: string;
  readonly keyHash: string;
  readonly created: string;
}

export interface ProjectsOptions {
  /** A folder to keep the projects' working copies in. It is made again from the store at every start. */
  readonly root: string;
  /** The release's library folder. A project's definition is built on it. */
  readonly library: string;
  /** What a new project starts from: one brand, copied from the shared registry. */
  readonly brand: { readonly id: string; readonly name: string; readonly css: string };
  readonly store?: Store;
  readonly hosts: readonly string[];
  /** The most projects. */
  readonly max?: number;
  /** The most bytes, and the most files, a project may hold. Defaults 8 MB and 1000. */
  readonly maxBytes?: number;
  readonly maxFiles?: number;
  /** Is this service behind a proxy that adds the caller's address? Only then is the last X-Forwarded-For entry trusted. */
  readonly behindProxy?: boolean;
  /** Starts the live side of one project's registry, attached to this service. */
  readonly start: (registry: Registry, project: { readonly name: string; readonly keyHash: string }) => Promise<Live>;
  /** Is this request from someone who may write the shared registry? */
  readonly isAdmin: (request: IncomingMessage) => boolean;
  /**
   * Who may make a project or give one a new key, as the name to log: "write-key", or the login of a maintainer.
   * `undefined` means this caller may not. When this is not given, anyone `isAdmin` accepts may, and is logged as "admin".
   */
  readonly maintainer?: (request: IncomingMessage) => string | undefined;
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
function writeStarter(folder: string, library: string, name: string, brand: ProjectsOptions['brand']): void {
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
  /** Tickets for the live socket: single use, short lived, in memory only. */
  readonly #tickets = new Map<string, { name: string; until: number }>();
  /** Names that are stored but could not be started. They still count toward the most. */
  readonly #broken = new Set<string>();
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
    const folder = join(this.#options.root, meta.name, 'definition');
    writeStarter(folder, this.#options.library, meta.name, this.#options.brand);
    const store = this.#options.store === undefined ? undefined : scopedStore(this.#options.store, `${PROJECT_PREFIX}${meta.name}/files/`);
    const kept = store === undefined ? undefined : await restore(folder, store, this.#log);
    const inner = randomBytes(32).toString('hex');
    const registry = new Registry(folder, { room: added => this.#room(folder, meta.name, added), log: this.#log });
    const live = await this.#options.start(registry, { name: meta.name, keyHash: SHA(inner) });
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
    const meta: Meta = { name, keyHash: SHA(key), created: new Date().toISOString() };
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
      for (const [ticket, held] of this.#tickets) if (held.name === name) this.#tickets.delete(ticket);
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

  /** Who is asking for a project: the key they show is the project's, or it is not. Counts a wrong try. */
  #opens(request: IncomingMessage, project: Running | undefined): boolean {
    const shown = /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1];
    const open = project !== undefined && shown !== undefined && sameKey(SHA(shown), project.meta.keyHash);
    if (!open && this.#failed.over(clientAddress(request, this.#options.behindProxy === true))) return false;
    return open;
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
    const unauthorized = (): true => say(401, { error: 'unauthorized', error_description: 'Show the project key as Authorization: Bearer <key>.' }, { 'www-authenticate': 'Bearer' });

    const inside = url.pathname.startsWith('/p/') ? Projects.#splitSafe(url.pathname) : undefined;
    if (inside !== undefined) {
      const project = this.#running.get(inside.name);
      // An unknown project and a wrong key look the same, so names cannot be found out.
      if (!this.#opens(request, project) || project === undefined || project.live.handle === undefined) return unauthorized();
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
    return say(405, { error: 'GET /projects lists, POST /projects makes one, POST /projects/<name>/key gives it a new key.' });
  }

  /** A new ticket for the live socket of one project. Old and spent ones are let go. */
  #ticket(name: string): string {
    const now = Date.now();
    for (const [ticket, held] of this.#tickets) if (held.until <= now) this.#tickets.delete(ticket);
    // Never more than a thousand at once: the oldest goes first.
    while (this.#tickets.size >= 1000) this.#tickets.delete(this.#tickets.keys().next().value as string);
    const ticket = randomBytes(24).toString('hex');
    this.#tickets.set(ticket, { name, until: now + TICKET_SECONDS * 1000 });
    return ticket;
  }

  /** Uses a ticket. It works once, for its own project, before it runs out. */
  #spend(ticket: string, name: string): boolean {
    const held = this.#tickets.get(ticket);
    if (held === undefined) return false;
    this.#tickets.delete(ticket);
    return held.name === name && held.until > Date.now();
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
