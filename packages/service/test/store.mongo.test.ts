import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MongoClient } from 'mongodb';
import { mongoAuthStore, mongoSealedStore, mongoStore } from '../src/store.ts';
import type { AuthStore, Store } from '../src/store.ts';
import { authStoreContract, sealedStoreContract, storeContract } from './store-contract.ts';

// The shared expectations every store meets are in store-contract.ts. Here they run against a real MongoDB (started
// here when mongod is installed), and then the cases only MongoDB has. Without mongod they pass and say so.
setDefaultTimeout(60_000);

const MONGOD = '/opt/homebrew/bin/mongod';

let child: ChildProcess | undefined;
let folder = '';
let uri = '';
let unavailable: string | undefined;
const folders: string[] = [];
const stores: Array<Store | AuthStore> = [];

const freePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address !== null ? address.port : 0;
      server.close(() => resolve(port));
    });
  });

beforeAll(async () => {
  if (!existsSync(MONGOD)) {
    unavailable = `${MONGOD} is not installed`;
    return;
  }
  folder = mkdtempSync(join(tmpdir(), 'inregister-mongo-'));
  folders.push(folder);
  const port = await freePort();
  child = spawn(MONGOD, ['--dbpath', folder, '--port', String(port), '--bind_ip', '127.0.0.1', '--nounixsocket'], { stdio: 'ignore' });
  child.on('error', problem => {
    unavailable = `mongod could not start: ${problem.message}`;
  });
  uri = `mongodb://127.0.0.1:${port}/inregister_test`;
  const end = Date.now() + 40_000;
  while (unavailable === undefined) {
    const probe = new MongoClient(uri, { serverSelectionTimeoutMS: 800 });
    try {
      await probe.connect();
      await probe.db().command({ ping: 1 });
      await probe.close();
      return;
    } catch {
      await probe.close().catch(() => undefined);
      if (child.exitCode !== null) unavailable = `mongod exited with code ${child.exitCode}`;
      else if (Date.now() > end) unavailable = 'mongod did not accept a connection in 40 seconds';
      else await Bun.sleep(300);
    }
  }
});

afterAll(async () => {
  for (const store of stores) await store.close().catch(() => undefined);
  child?.kill('SIGKILL');
  // Asked again and again: Bun 1.3.3 never sees this hook end when it waits for the child's `exit` event.
  while (child !== undefined && child.exitCode === null && child.signalCode === null) await Bun.sleep(20);
  for (const path of folders) rmSync(path, { recursive: true, force: true });
});

/** A test that needs the database. It says why it was skipped, and passes. */
const needs = (name: string, body: () => Promise<void>): void => {
  test(name, async () => {
    if (unavailable !== undefined) {
      console.warn(`SKIPPED "${name}": ${unavailable}`);
      return;
    }
    await body();
  });
};

const open = async (collection: string): Promise<Store> => {
  const store = await mongoStore(uri, collection);
  stores.push(store);
  return store;
};

storeContract('mongodb', {
  open: async key => {
    const store = await mongoStore(uri, key);
    stores.push(store);
    return store;
  },
  closeFails: true,
  unavailable: () => unavailable,
});

authStoreContract('mongodb', {
  open: async () => {
    const store = await mongoAuthStore(uri);
    stores.push(store);
    return store;
  },
  reset: async () => {
    if (unavailable !== undefined) return;
    const client = new MongoClient(uri);
    await client.connect();
    try {
      for (const name of ['auth_tokens', 'auth_clients', 'auth_logins']) await client.db('inregister_test').collection(name).deleteMany({});
    } finally {
      await client.close();
    }
  },
  unavailable: () => unavailable,
});

sealedStoreContract('mongodb', { open: key => mongoSealedStore(uri, `sealed_${key}`), unavailable: () => unavailable });

describe('mongoStore (a real MongoDB)', () => {
  needs('the files are kept in the database the URI names, one document per file keyed by path', async () => {
    const store = await open('inspect');
    await store.save([{ path: 'pages/home.json', content: 'x', base: '', version: 2, at: new Date().toISOString() }]);
    const client = new MongoClient(uri);
    await client.connect();
    try {
      const documents = await client.db('inregister_test').collection<{ _id: string }>('inspect').find().toArray();
      expect(documents.map(document => document._id)).toEqual(['pages/home.json']);
    } finally {
      await client.close();
    }
  });

  needs('the default collection is definition_files', async () => {
    const store = await mongoStore(uri);
    stores.push(store);
    await store.save([{ path: 'default.txt', content: 'x', base: '', version: 2, at: new Date().toISOString() }]);
    const client = new MongoClient(uri);
    await client.connect();
    try {
      expect(await client.db('inregister_test').collection('definition_files').countDocuments({ _id: 'default.txt' as never })).toBe(1);
    } finally {
      await client.close();
    }
    await store.drop(['default.txt']);
  });

  needs('a bad address fails to connect with an error', async () => {
    await expect(mongoStore('mongodb://127.0.0.1:1/x?serverSelectionTimeoutMS=500&connectTimeoutMS=500')).rejects.toThrow();
  });
});
