# Storage

A hosted registry changes the files of its definition. Those files live on the machine's disk, and many hosts wipe the disk when they restart. So the registry keeps a copy of every change somewhere that lasts. That place is a **store**.

## What is kept, and why

Three things are kept.

- **Accepted definition changes.** Each time a change is accepted, the registry saves a copy of every file it wrote or removed. When the service starts, those copies are laid back over the files it was started with, and then the registry reads them as usual. Each copy remembers what the file looked like in the repository when it was first changed. If the repository's own file has changed since, the owner has shipped a newer one on purpose, so the repository wins and the copy is dropped. A folder that already holds the saved copy, as in a container restarted in place, is not a change by the owner, and the copy stays.
- **Sign-ins.** The tokens handed out, the tools that registered, and the GitHub id each login was first seen with. They are kept so a restart does not sign everyone out. Expired tokens are cleared out when the store loads.
- **The gateway's tokens**, only when `INREGISTER_TOKEN_KEY` is set. One sealed text for each registry. The store never sees a token or the key ([0136](../../docs/decisions/0136-the-registry-gateway-could-keep-tokens-sealed.md)).

With no store, changes live in memory only and are lost at the next restart. The registry says so at start-up.

## Choosing a store

Set `DATABASE_URL`. Its start picks the store.

| Address | Store |
| --- | --- |
| `postgres://...` or `postgresql://...` | PostgreSQL |
| `mongodb://...` or `mongodb+srv://...` | MongoDB |
| `sqlite:<path>`, `sqlite:///abs/path`, `sqlite::memory:` | One SQLite file (`:memory:` is lost at exit) |
| `file:<folder>`, `file:///abs/folder` | Plain JSON files in a folder |
| anything else | A start-up error, unless you name a store module (below) |

`MONGODB_URI` still picks MongoDB, as it always did. Setting both `DATABASE_URL` and `MONGODB_URI` is an error. Setting neither keeps changes in memory, with a warning.

### What one save promises

A change that writes several files, such as a page and its words, is one `save(files)` call. A store should make that call land whole or not at all. What each store can promise:

| Store | One save |
| --- | --- |
| Memory | All or nothing. Every file is read before any is kept. |
| SQLite | One transaction. All or nothing. |
| PostgreSQL | One insert statement, which is one transaction. All or nothing. |
| Files | Every file is written to a temporary file first, then all are renamed into place. A failure while writing leaves the folder as it was. A crash during the renames can leave some files new and some old, because a folder cannot rename many files at once. |
| MongoDB | An ordered bulk write. It is not a transaction, so it works without a replica set. If it fails part way, the files before the failure are saved and the rest are not. |
| A store module | Whatever it does. Use a transaction if your database has one. The contract tests check that a save which fails leaves none of its files behind. |

The registry covers the gaps that remain, so a partial save does not harm you:

- **A failed save is tried again.** The registry says the failure in its log and keeps the files of that save in memory. The next save writes them first, in order, ahead of its own files, and says so when they finally land. They are lost only if the machine restarts before any save succeeds.
- **A version comes back whole or not at all.** Each stored file records the registry version that wrote it. At start-up, if any file of one version fails its check against the repository, every stored file of that version is dropped, and the log says so. So a page never comes back without its words.

### Windows paths

All of these work, and a drive letter is never mistaken for a scheme:

```text
sqlite:C:/data/registry.db
sqlite:C:\data\registry.db
sqlite:///C:/data/registry.db
file:C:/data/store
file:///C:/data/store
```

Write the scheme first. A bare `C:\data\registry.db` is refused with a message that says to put `sqlite:` or `file:` in front. Percent escapes work in the `///` forms, so `sqlite:///C:/my%20data/r.db` is `C:\my data\r.db`. A relative path is resolved from the folder the process runs in.

### SQLite

The registry uses the SQLite that comes with the runtime, so there is nothing to install: `node:sqlite` on Node 22.5 and later, and `bun:sqlite` on Bun. On Node 22 before 22.13 the flag `--experimental-sqlite` is needed, and Node 22 prints an experimental warning. Node 24 needs neither, and the Docker image in `deploy/` uses Node 24. It makes the file and its folder if they are not there. The definition store and the sign-in store share the one file, in separate tables (`definition_files`, `auth_tokens`, `auth_clients`, `auth_logins`, `gateway_sealed`).

### Files

```text
<folder>/definition/<one JSON file per stored definition file>
<folder>/auth/tokens.json
<folder>/auth/clients.json
<folder>/auth/logins.json
<folder>/gateway/<one JSON file per registry, sealed>
```

A stored file's path is its name, with each slash written as `%2F`, so `pages/home.json` is `definition/pages%2Fhome.json.json`. Every write goes to a temporary file in the same folder and is then renamed over the real one, so a crash never leaves half a file. On Windows, if the rename is refused for a moment because something has the file open, it waits a short while and tries once more. Let one registry process own a folder. This store suits one small registry, and lets you see exactly what is kept.

## Any other database: a store module

Set `INREGISTER_STORE_MODULE` to the path of a module, or the name of a package. A relative path is resolved from the folder the process runs in, and a package name is looked up from there too. The module is loaded with a dynamic `import()`. It must export two functions. Each gets the value of `DATABASE_URL`, which may then use any scheme:

```ts
import type { AuthStore, Store, StoreModule } from '@inregister/service';

export async function openStore(url: string): Promise<Store> { /* ... */ }
export async function openAuthStore(url: string): Promise<AuthStore> { /* ... */ }
```

A module that does not export both is a start-up error. It may export a third, `openSealedStore(url): Promise<SealedStore>`, for the gateway's tokens. Without it they are held in memory only. The types `Store`, `AuthStore`, `SealedStore`, `StoredFile`, `TokenRecord`, `ClientRecord`, `LoginBinding` and `StoreModule` are exported from the service's index. In a release build, which is plain Node, the module must be plain JavaScript (`.mjs`), or you must build it first.

### The interfaces

`Store` keeps definition files, keyed by `path`:

- `load()` gives every stored file.
- `save(files)` stores each file, replacing an earlier copy with the same path. If a path repeats in one call, the last one wins. One call is one accepted change, so write it whole or not at all where the database lets you. See "What one save promises" below.
- `drop(paths)` forgets those paths. A path that is not there is fine.
- `close()` lets go of the connection.

A `StoredFile` has `path`, `content` (a string, or `null` for a file that was removed; an empty string is different from `null`), `base`, `version`, an optional `by` and `at`. Keep `content` exactly as given. A font file is kept the same way, with no change to a store: its path is `assets/files/<sha256>.woff2` and its `content` is the file's bytes in base64. Only that path is decoded back to bytes when files are laid over the folder, and a copy whose bytes do not match the hash in its name is dropped.

`AuthStore` keeps sign-in records:

- `load()` gives `{ tokens, clients, bindings }`. It must leave out tokens and clients whose `expiresAt` has passed (the contract tests check this).
- `saveTokens(records)` and `dropTokens(hashes)`, keyed by `hash`.
- `saveClient(client)` and `dropClients(ids)`, keyed by `clientId`. A client saved again without `expiresAt` loses its expiry.
- `saveBinding(binding)`, keyed by `login`. Saving again replaces the id.
- `close()`.

`expiresAt` and `at` on a client are milliseconds since 1970.

`SealedStore`, which you may leave out, keeps one text for each name:

- `load(name)` gives the text exactly as it was saved, or `undefined`.
- `save(name, sealed)` replaces what was there.
- `drop(name)` forgets it. A name that is not there is fine. When it answers, the text must be gone.
- `close()`.

### A short example

A store in a key-value database, here an imaginary client with `get`, `put` and `del`:

```ts
import { createClient } from 'some-database';
import type { AuthStore, ClientRecord, LoginBinding, Store, StoredFile, TokenRecord } from '@inregister/service';

export async function openStore(url: string): Promise<Store> {
  const db = await createClient(url);
  return {
    async load() {
      return (await db.list('file:')).map(item => item.value as StoredFile);
    },
    async save(files) {
      for (const file of files) await db.put(`file:${file.path}`, file);
    },
    async drop(paths) {
      for (const path of paths) await db.del(`file:${path}`);
    },
    async close() {
      await db.close();
    },
  };
}

export async function openAuthStore(url: string): Promise<AuthStore> {
  const db = await createClient(url);
  return {
    async load() {
      const now = Date.now();
      const all = async <T>(prefix: string): Promise<T[]> => (await db.list(prefix)).map(item => item.value as T);
      const tokens = (await all<TokenRecord>('token:')).filter(token => token.expiresAt > now);
      const clients = (await all<ClientRecord>('client:')).filter(client => client.expiresAt === undefined || client.expiresAt > now);
      return { tokens, clients, bindings: await all<LoginBinding>('login:') };
    },
    async saveTokens(records) {
      for (const record of records) await db.put(`token:${record.hash}`, record);
    },
    async dropTokens(hashes) {
      for (const hash of hashes) await db.del(`token:${hash}`);
    },
    async saveClient(client) {
      await db.put(`client:${client.clientId}`, client);
    },
    async dropClients(ids) {
      for (const id of ids) await db.del(`client:${id}`);
    },
    async saveBinding(binding) {
      await db.put(`login:${binding.login}`, binding);
    },
    async close() {
      await db.close();
    },
  };
}
```

Then run the registry with `INREGISTER_STORE_MODULE=./my-store.mjs DATABASE_URL=mydb://host/registry`.

### Running the contract tests against your store

Every store in this repository passes one shared set of tests, in `packages/service/test/store-contract.ts`. Write a test file that opens your store and hands it to these functions (`sealedStoreContract` too, if it keeps the gateway's tokens):

```ts
import { authStoreContract, storeContract } from './store-contract.ts';
import { openAuthStore, openStore } from '../my-store.ts';

// The same key must reach the same data. A different key must be separate data.
storeContract('my database', { open: key => openStore(`mydb://localhost/${key}`) });
authStoreContract('my database', {
  open: key => openAuthStore(`mydb://localhost/${key}`),
  // reset: async () => { /* empty the sign-in data before each test, if the key cannot keep it apart */ },
});
```

Options: `closeFails: true` if a call after `close()` must fail, `clearsExpired: false` for a store that hands back expired sign-in records, and `unavailable: () => 'why'` to skip when the database is not there (the tests then pass and say so). Run it with `bun test path/to/your.test.ts`. The repository's own runs are in `packages/service/test/stores.test.ts` (memory, SQLite, files, a store module, and PostgreSQL when `TEST_DATABASE_URL` is set) and `packages/service/test/store.mongo.test.ts` (MongoDB, when `mongod` is installed).
