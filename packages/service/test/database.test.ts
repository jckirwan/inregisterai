import { describe, expect, test } from 'bun:test';
import { chooseDatabase } from '../src/serve.ts';

describe('chooseDatabase', () => {
  test('neither set keeps changes in memory', () => {
    expect(chooseDatabase({})).toEqual({ kind: 'memory' });
    expect(chooseDatabase({ DATABASE_URL: '', MONGODB_URI: '  ' })).toEqual({ kind: 'memory' });
  });

  test('DATABASE_URL picks PostgreSQL', () => {
    expect(chooseDatabase({ DATABASE_URL: 'postgres://u:p@db:5432/x' })).toEqual({ kind: 'postgres', url: 'postgres://u:p@db:5432/x' });
    expect(chooseDatabase({ DATABASE_URL: 'postgresql://u@db/x' }).kind).toBe('postgres');
  });

  test('MONGODB_URI still picks MongoDB', () => {
    expect(chooseDatabase({ MONGODB_URI: 'mongodb://h/x' })).toEqual({ kind: 'mongodb', url: 'mongodb://h/x' });
  });

  test('both set is an error that names both', () => {
    expect(() => chooseDatabase({ DATABASE_URL: 'postgres://h/x', MONGODB_URI: 'mongodb://h/x' })).toThrow(/DATABASE_URL.*MONGODB_URI.*only one/);
    expect(() => chooseDatabase({ DATABASE_URL: 'sqlite:/x.db', MONGODB_URI: 'mongodb://h/x' })).toThrow(/only one/);
  });

  test('DATABASE_URL picks MongoDB, SQLite or files by its scheme', () => {
    expect(chooseDatabase({ DATABASE_URL: 'mongodb://h/x' })).toEqual({ kind: 'mongodb', url: 'mongodb://h/x' });
    expect(chooseDatabase({ DATABASE_URL: 'mongodb+srv://u:p@h/x' }).kind).toBe('mongodb');
    expect(chooseDatabase({ DATABASE_URL: 'sqlite:/data/r.db' })).toEqual({ kind: 'sqlite', url: 'sqlite:/data/r.db' });
    expect(chooseDatabase({ DATABASE_URL: 'sqlite:///data/r.db' }).kind).toBe('sqlite');
    expect(chooseDatabase({ DATABASE_URL: 'sqlite::memory:' }).kind).toBe('sqlite');
    expect(chooseDatabase({ DATABASE_URL: 'file:/data/store' })).toEqual({ kind: 'files', url: 'file:/data/store' });
    expect(chooseDatabase({ DATABASE_URL: 'file:///data/store' }).kind).toBe('files');
  });

  test('an unknown scheme is refused with the list of schemes and the way to add one, and hides a password', () => {
    expect(() => chooseDatabase({ DATABASE_URL: 'mysql://u:secret@h/x' })).toThrow(/postgres:\/\/.*mongodb:\/\/.*sqlite:.*file:.*INREGISTER_STORE_MODULE/s);
    expect(() => chooseDatabase({ DATABASE_URL: 'mysql://u:secret@h/x' })).not.toThrow(/secret/);
    expect(() => chooseDatabase({ DATABASE_URL: '/just/a/path' })).toThrow(/known scheme/);
  });

  test('a store module takes any address, and an empty one', () => {
    expect(chooseDatabase({ DATABASE_URL: 'mysql://h/x', INREGISTER_STORE_MODULE: './my-store.mjs' })).toEqual({ kind: 'module', url: 'mysql://h/x', module: './my-store.mjs' });
    expect(chooseDatabase({ INREGISTER_STORE_MODULE: 'my-package' })).toEqual({ kind: 'module', url: '', module: 'my-package' });
  });

  test('both addresses set is still an error with a store module', () => {
    expect(() => chooseDatabase({ DATABASE_URL: 'x://h', MONGODB_URI: 'mongodb://h/x', INREGISTER_STORE_MODULE: './m.mjs' })).toThrow(/only one/);
  });
});
