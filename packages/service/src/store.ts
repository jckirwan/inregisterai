/**
 * Keeping a registry's accepted changes somewhere that outlasts the machine it runs on.
 *
 * The definition's files stay the source of truth for what the service reads. A store holds a copy of every file an
 * accepted change wrote or removed. When the service starts, those copies are laid back over the files it was started
 * with, and then the registry reads them as usual. So a host that wipes its disk loses nothing.
 *
 * Each copy remembers what the file looked like in the repository when it was first changed. If the repository's own
 * file has changed since, the owner has shipped a newer one on purpose: the repository's wins and the copy is dropped.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { MongoClient } from 'mongodb';
import { failures, held, newErrors } from './guard.ts';
import type { SealedStore } from './sealed.ts';
import { placeIn } from './place.ts';
import type { Held } from './guard.ts';
import type { Registry } from './registry.ts';

/** One file an accepted change wrote or removed. */
export interface StoredFile {
  /** Where it sits, relative to the definition folder, always with forward slashes. */
  readonly path: string;
  /** What it holds. `null` for a file that was removed. */
  readonly content: string | null;
  /** A fingerprint of the file as the repository had it when it was first changed. Empty for a file the repository did not have. */
  readonly base: string;
  /** The registry's version when it was last written. */
  readonly version: number;
  /** Who made the change that last wrote it, when that was known. */
  readonly by?: string;
  /** When it was last written. */
  readonly at: string;
}

export interface Store {
  load(): Promise<StoredFile[]>;
  /**
   * Saves these files, each taking the place of an earlier copy with the same path. If a path repeats, the last one wins.
   * One call is one accepted change, so it should land whole or not at all. See STORES.md for what each store can promise.
   */
  save(files: readonly StoredFile[]): Promise<void>;
  /** Forgets these paths. */
  drop(paths: readonly string[]): Promise<void>;
  close(): Promise<void>;
}

/** A store that lasts as long as the process. For tests, and for running with nowhere to save. */
export class MemoryStore implements Store {
  readonly files = new Map<string, StoredFile>();

  async load(): Promise<StoredFile[]> {
    return [...this.files.values()];
  }

  async save(files: readonly StoredFile[]): Promise<void> {
    // Copy every file first, so a file that cannot be read fails the save before any of them lands.
    const copies = files.map(file => ({ ...file }));
    for (const file of copies) this.files.set(file.path, file);
  }

  async drop(paths: readonly string[]): Promise<void> {
    for (const path of paths) this.files.delete(path);
  }

  async close(): Promise<void> {
    return undefined;
  }
}

interface FileDocument extends Omit<StoredFile, 'path'> {
  readonly _id: string;
}

/**
 * A store in MongoDB. One save is an ordered bulk write, not a transaction, so it works without a replica set. If it
 * fails part way, the files before the failure stay saved. The registry saves the whole change again with the next
 * save, and `restore` drops a version that came back only in part. `uri` is the usual connection string. The database is the one the string names,
 * and the files are kept in one collection, one document per file, with the file's path as its id.
 */
export async function mongoStore(uri: string, collectionName = 'definition_files'): Promise<Store> {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
  await client.connect();
  const collection = client.db().collection<FileDocument>(collectionName);
  return {
    async load() {
      return (await collection.find().toArray()).map(({ _id, ...rest }) => ({ path: _id, ...rest }));
    },
    async save(files) {
      if (files.length === 0) return;
      await collection.bulkWrite(files.map(({ path, ...rest }) => ({ replaceOne: { filter: { _id: path }, replacement: rest, upsert: true } })));
    },
    async drop(paths) {
      if (paths.length > 0) await collection.deleteMany({ _id: { $in: [...paths] } });
    },
    async close() {
      await client.close();
    },
  };
}

const fingerprint = (text: string): string => createHash('sha256').update(text).digest('hex');
/**
 * A font file is bytes, not text. It is kept as a stored file at this path, its content the bytes in base64, so every
 * store keeps working as it is. Only a path of exactly this shape is read back as bytes.
 */
const ASSET_FILE = /^assets\/files\/([0-9a-f]{64})\.(?:woff2|png|jpg|webp|avif|svg)$/;
const assetBytes = (file: StoredFile): Buffer | undefined => (file.content === null || !ASSET_FILE.test(file.path) ? undefined : Buffer.from(file.content, 'base64'));
/** The fingerprint of a file's content as the folder would hold it: of the bytes for a font file, of the text for any other. */
const contentFingerprint = (file: StoredFile & { content: string }): string => {
  const bytes = assetBytes(file);
  return bytes === undefined ? fingerprint(file.content) : createHash('sha256').update(bytes).digest('hex');
};
const slashes = (path: string): string => path.split('\\').join('/');

/** A fingerprint of every file in the definition folder, by path. Taken before any stored copy is laid over it. */
function fingerprints(root: string): Map<string, string> {
  const found = new Map<string, string>();
  if (!existsSync(root)) return found;
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    const name = slashes(relative(root, path));
    found.set(name, ASSET_FILE.test(name) ? createHash('sha256').update(readFileSync(path)).digest('hex') : fingerprint(readFileSync(path, 'utf8')));
  }
  return found;
}

export interface Kept {
  /** The files that were laid back over the folder. */
  readonly restored: readonly string[];
  /** Stored copies that were dropped because the repository's own file has changed since. */
  readonly dropped: readonly string[];
  /** Set when saved copies that fail the check were not laid over the folder, saying why. The store still has them. */
  readonly held?: Held;
  /** Call once the registry is running, so every change it accepts from then on is saved. Returns the way to stop. */
  follow(registry: Registry): () => void;
  /** Waits until everything accepted so far has been saved. */
  settled(): Promise<void>;
}

/**
 * Lays a store's files over a definition folder, before the registry reads it.
 * `follow` then saves what each accepted change writes. A save that fails is said in `log` and does not stop the service:
 * the change is still in the running registry. Its files are kept in memory and saved again with the next save, before
 * the new files. They are lost only if the machine restarts before a later save succeeds.
 * The files of one saved version stand or fall together: if one fails its check, the whole version is dropped.
 *
 * What is laid back must add no error to the files the service was started with (record 0126). A saved version that does
 * is held back: the repository's own files stay, the copies stay in the store, and `held` says why.
 */
export async function restore(root: string, store: Store, log: (line: string) => void = () => undefined): Promise<Kept> {
  const original = fingerprints(root);
  const bases = new Map<string, string>();
  const restored: string[] = [];
  const dropped: string[] = [];
  // The files of one saved version are one change. Judge each file on its own first, then keep a version only if
  // every file in it passed, so half of a change never comes back (a page without its words).
  const stored = await store.load();
  const failing = new Set<number>();
  const unusable = (file: StoredFile): boolean => {
    // A path that leads out of the folder is never written, whatever the store holds.
    if (file.path.split(/[\\/]/).includes('..')) return true;
    try {
      placeIn(root, file.path);
    } catch {
      return true;
    }
    // A font file is named for the hash of its bytes. A copy whose bytes do not match its name is damaged, and is never written.
    const bytes = assetBytes(file);
    if (bytes !== undefined && createHash('sha256').update(bytes).digest('hex') !== ASSET_FILE.exec(file.path)?.[1]) return true;
    const onDisk = original.get(file.path);
    // The folder may already hold the saved copy: a container restarted in place keeps what the registry wrote.
    // That is not a change to the repository's file, so the stored copy stays, with the base it was saved against.
    const alreadyThere = file.content === null ? onDisk === undefined : onDisk === contentFingerprint({ ...file, content: file.content });
    return !alreadyThere && (onDisk ?? '') !== file.base;
  };
  const failedFiles = new Map<number, string>();
  for (const file of stored) {
    if (unusable(file)) {
      failing.add(file.version);
      if (!failedFiles.has(file.version)) failedFiles.set(file.version, file.path);
    }
  }
  const wholeVersions: string[] = [];
  for (const [version, path] of failedFiles) {
    const others = stored.filter(file => file.version === version && !unusable(file)).length;
    if (others > 0) wholeVersions.push(`version ${version} (${path} could not be applied)`);
  }
  // Taken before anything is laid: what the folder had is what a held back version goes back to.
  const baseline = stored.length === 0 ? [] : failures(root);
  const laid = new Map<string, { readonly version: number; readonly was: Buffer | undefined }>();
  for (const file of stored) {
    if (failing.has(file.version)) {
      dropped.push(file.path);
      continue;
    }
    const target = placeIn(root, file.path);
    laid.set(file.path, { version: file.version, was: existsSync(target) ? readFileSync(target) : undefined });
    if (file.content === null) rmSync(target, { force: true });
    else {
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, assetBytes(file) ?? file.content);
    }
    bases.set(file.path, file.base);
    restored.push(file.path);
  }
  const back: string[] = [];
  let why: Held | undefined;
  for (let added = laid.size === 0 ? [] : newErrors(failures(root), baseline); added.length > 0 && laid.size > 0; added = newErrors(failures(root), baseline)) {
    why ??= held(added);
    // The versions of the files the problems name. When they name none of them, every version goes back.
    const named = new Set([...laid].filter(([path]) => added.some(one => `${one.where} ${one.message}`.includes(path))).map(([, file]) => file.version));
    for (const [path, file] of [...laid]) {
      if (named.size > 0 && !named.has(file.version)) continue;
      const target = placeIn(root, path);
      if (file.was === undefined) rmSync(target, { force: true });
      else writeFileSync(target, file.was);
      laid.delete(path);
      bases.delete(path);
      restored.splice(restored.indexOf(path), 1);
      back.push(path);
    }
  }
  if (why !== undefined) log(`store: held back ${back.length} saved file(s), which fail the check: ${back.join(', ')}. ${why.reason} They are still in the store.`);
  if (wholeVersions.length > 0) log(`store: dropped every saved file of ${wholeVersions.join(', ')}, because one change is kept whole or not at all`);
  if (dropped.length > 0) {
    await store.drop(dropped);
    log(`store: dropped ${dropped.length} saved file(s) because the repository's own copy has changed: ${dropped.join(', ')}`);
  }
  if (restored.length > 0) log(`store: laid ${restored.length} saved file(s) back over the definition: ${restored.join(', ')}`);

  let saving: Promise<void> = Promise.resolve();
  // Files of saves that failed. They go first in the next save, so a later success also saves the earlier change.
  let unsaved: StoredFile[] = [];
  return {
    restored,
    dropped,
    ...(why === undefined ? {} : { held: why }),
    settled: () => saving,
    follow(registry) {
      return registry.subscribe(event => {
        const at = new Date().toISOString();
        // A file outside the definition folder, such as a company's own block folder, is not kept here.
        const files = event.written.filter(written => !slashes(written).split('/').includes('..')).map(written => {
          const path = slashes(written);
          const target = join(registry.root, written);
          const base = bases.get(path) ?? original.get(path) ?? '';
          bases.set(path, base);
          const content = !existsSync(target) ? null : ASSET_FILE.test(path) ? readFileSync(target).toString('base64') : readFileSync(target, 'utf8');
          return { path, content, base, version: event.version, ...(event.who === undefined ? {} : { by: event.who }), at };
        });
        // One save at a time, in the order the changes were accepted. Files that failed earlier go first.
        saving = saving.then(async () => {
          const retrying = unsaved.length > 0;
          const batch = [...unsaved, ...files];
          if (batch.length === 0) return;
          try {
            await store.save(batch);
            unsaved = [];
            if (retrying) log(`store: saved version ${event.version}, and the earlier change(s) that had failed to save`);
          } catch (problem) {
            // Keep the last copy of each path, in order. The store takes the last one anyway.
            const last = new Map(batch.map((file, index) => [file.path, index]));
            unsaved = batch.filter((file, index) => last.get(file.path) === index);
            log(`store: version ${event.version} was NOT saved, and will be tried again with the next save: ${problem instanceof Error ? problem.message : String(problem)}`);
          }
        });
      });
    },
  };
}

/** A token the registry handed out. Only the SHA-256 of the token is kept, never the token. */
export interface TokenRecord {
  /** The SHA-256 of the token, in hex. */
  readonly hash: string;
  /** A `spent` token is a refresh token that was swapped for a new pair. It is kept so that showing it again is noticed. */
  readonly kind: 'access' | 'refresh' | 'spent';
  /** The GitHub login the token was issued to. */
  readonly login: string;
  /** GitHub's numeric id of that account. A login can be renamed and reclaimed. The id cannot. */
  readonly githubId: number;
  readonly clientId: string;
  /** Every token that came from one sign-in, through its refreshes, shares a family. Revoked together. */
  readonly family: string;
  /** When it stops working, in milliseconds since 1970. */
  readonly expiresAt: number;
}

/** A tool that registered itself, so it can sign people in. */
export interface ClientRecord {
  readonly clientId: string;
  readonly redirectUris: readonly string[];
  readonly name: string;
  readonly at: number;
  /** When a tool that never signed anyone in is forgotten. Left out once a token has been issued to it. */
  readonly expiresAt?: number;
}

/** The GitHub id a login was first seen with. Later sign-ins with that login must carry the same id. */
export interface LoginBinding {
  /** Lower case. */
  readonly login: string;
  readonly githubId: number;
}

/** Where sign-in keeps what must outlast a restart: the tokens handed out, and the tools that registered. */
export interface AuthStore {
  load(): Promise<{ tokens: TokenRecord[]; clients: ClientRecord[]; bindings: LoginBinding[] }>;
  saveTokens(records: readonly TokenRecord[]): Promise<void>;
  dropTokens(hashes: readonly string[]): Promise<void>;
  saveClient(client: ClientRecord): Promise<void>;
  dropClients(ids: readonly string[]): Promise<void>;
  saveBinding(binding: LoginBinding): Promise<void>;
  close(): Promise<void>;
}

/**
 * What a store module exports. Point `INREGISTER_STORE_MODULE` at a module with the first two functions to keep the
 * registry's data in any database. Each gets the value of `DATABASE_URL`, which may use any scheme.
 * `openSealedStore` may be left out. Then the gateway's tokens are kept in memory only (record 0136).
 */
export interface StoreModule {
  openStore(url: string): Promise<Store>;
  openAuthStore(url: string): Promise<AuthStore>;
  openSealedStore?(url: string): Promise<SealedStore>;
}

/** A sign-in store that lasts as long as the process. For tests, and for running with nowhere to save. */
export class MemoryAuthStore implements AuthStore {
  readonly tokens = new Map<string, TokenRecord>();
  readonly clients = new Map<string, ClientRecord>();
  readonly bindings = new Map<string, LoginBinding>();

  async load(): Promise<{ tokens: TokenRecord[]; clients: ClientRecord[]; bindings: LoginBinding[] }> {
    return { tokens: [...this.tokens.values()], clients: [...this.clients.values()], bindings: [...this.bindings.values()] };
  }

  async saveTokens(records: readonly TokenRecord[]): Promise<void> {
    for (const record of records) this.tokens.set(record.hash, record);
  }

  async dropTokens(hashes: readonly string[]): Promise<void> {
    for (const hash of hashes) this.tokens.delete(hash);
  }

  async saveClient(client: ClientRecord): Promise<void> {
    this.clients.set(client.clientId, client);
  }

  async dropClients(ids: readonly string[]): Promise<void> {
    for (const id of ids) this.clients.delete(id);
  }

  async saveBinding(binding: LoginBinding): Promise<void> {
    this.bindings.set(binding.login, binding);
  }

  async close(): Promise<void> {
    return undefined;
  }
}

interface TokenDocument {
  readonly _id: string;
  readonly kind: 'access' | 'refresh' | 'spent';
  readonly login: string;
  readonly githubId: number;
  readonly clientId: string;
  readonly family: string;
  readonly expiresAt: Date;
}

interface ClientDocument {
  readonly _id: string;
  readonly redirectUris: string[];
  readonly name: string;
  readonly at: number;
  /** Present only until a token is issued to the tool. MongoDB removes the document itself at that time. */
  readonly expiresAt?: Date;
}

interface BindingDocument {
  readonly _id: string;
  readonly githubId: number;
}

/**
 * Sign-in's store in MongoDB, in three collections of their own: `auth_tokens` (one document per token hash, which
 * MongoDB removes itself once it has expired), `auth_clients` (a tool that has not signed anyone in is removed by
 * MongoDB after a day) and `auth_logins` (the GitHub id each login was first seen with). It makes its own connection.
 */
export async function mongoAuthStore(uri: string): Promise<AuthStore> {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
  await client.connect();
  const db = client.db();
  const tokens = db.collection<TokenDocument>('auth_tokens');
  const clients = db.collection<ClientDocument>('auth_clients');
  const logins = db.collection<BindingDocument>('auth_logins');
  await tokens.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await clients.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  return {
    async load() {
      const now = new Date();
      return {
        tokens: (await tokens.find({ expiresAt: { $gt: now } }).toArray()).map(({ _id, expiresAt, ...rest }) => ({ hash: _id, ...rest, expiresAt: expiresAt.getTime() })),
        clients: (await clients.find({ $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gt: now } }] }).toArray()).map(({ _id, expiresAt, ...rest }) => ({ clientId: _id, ...rest, ...(expiresAt === undefined ? {} : { expiresAt: expiresAt.getTime() }) })),
        bindings: (await logins.find().toArray()).map(({ _id, githubId }) => ({ login: _id, githubId })),
      };
    },
    async saveTokens(records) {
      if (records.length === 0) return;
      await tokens.bulkWrite(records.map(({ hash, expiresAt, ...rest }) => ({ replaceOne: { filter: { _id: hash }, replacement: { ...rest, expiresAt: new Date(expiresAt) }, upsert: true } })));
    },
    async dropTokens(hashes) {
      if (hashes.length > 0) await tokens.deleteMany({ _id: { $in: [...hashes] } });
    },
    async saveClient({ clientId, expiresAt, ...rest }) {
      await clients.replaceOne({ _id: clientId }, { ...rest, redirectUris: [...rest.redirectUris], ...(expiresAt === undefined ? {} : { expiresAt: new Date(expiresAt) }) }, { upsert: true });
    },
    async dropClients(ids) {
      if (ids.length > 0) await clients.deleteMany({ _id: { $in: [...ids] } });
    },
    async saveBinding({ login, githubId }) {
      await logins.replaceOne({ _id: login }, { githubId }, { upsert: true });
    },
    async close() {
      await client.close();
    },
  };
}

/**
 * The gateway's sealed records in MongoDB, one document for each registry, in a collection of their own (record 0136).
 * It makes its own connection.
 */
export async function mongoSealedStore(uri: string, collectionName = 'gateway_sealed'): Promise<SealedStore> {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
  await client.connect();
  const collection = client.db().collection<{ readonly _id: string; readonly sealed: string; readonly at: string }>(collectionName);
  return {
    async load(name) {
      return (await collection.findOne({ _id: name }))?.sealed;
    },
    async save(name, sealed) {
      await collection.replaceOne({ _id: name }, { sealed, at: new Date().toISOString() }, { upsert: true });
    },
    async drop(name) {
      await collection.deleteOne({ _id: name });
    },
    async close() {
      await client.close();
    },
  };
}
