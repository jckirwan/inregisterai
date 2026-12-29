/**
 * Keeping the gateway's tokens past a restart, sealed (record 0136).
 *
 * The registry's gateway holds each site's token in memory. With a key of the owner's own, `INREGISTER_TOKEN_KEY`, it also
 * keeps one sealed record for each registry, in the store the registry already has: AES-256-GCM, a fresh nonce for every
 * write, and the record's own name bound in, so one project's record does not open in another's place. The store only
 * ever sees the sealed text. No key means no record: tokens then live in memory only, as before.
 *
 * Nothing here ever says a token, a setting's value or the key: not in a log, and not in an error.
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

/** Where sealed records are kept, beside `Store` and `AuthStore`. It is given sealed text and never the key. */
export interface SealedStore {
  /** The sealed text kept under this name, or `undefined` when there is none. */
  load(name: string): Promise<string | undefined>;
  /** Keeps this text under this name, in place of what was there. */
  save(name: string, sealed: string): Promise<void>;
  /** Forgets this name. One that is not there is fine. */
  drop(name: string): Promise<void>;
  close(): Promise<void>;
}

/** A sealed store that lasts as long as the process. For tests. */
export class MemorySealedStore implements SealedStore {
  readonly records = new Map<string, string>();

  async load(name: string): Promise<string | undefined> {
    return this.records.get(name);
  }

  async save(name: string, sealed: string): Promise<void> {
    this.records.set(name, sealed);
  }

  async drop(name: string): Promise<void> {
    this.records.delete(name);
  }

  async close(): Promise<void> {
    return undefined;
  }
}

const KEY_BYTES = 32;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
/** The first part of every sealed text, so a later way of sealing can tell the two apart. */
const FORM = 'v1';

/**
 * Reads the key from `INREGISTER_TOKEN_KEY`: 32 bytes in base64. Not set, or empty, is no key. Anything else that is not
 * that shape is a mistake that stops the start, and the message never repeats what was given.
 */
export function tokenKeyFrom(text: string | undefined): Buffer | undefined {
  const given = (text ?? '').trim();
  if (given === '') return undefined;
  const key = Buffer.from(given, 'base64');
  if (key.length !== KEY_BYTES || key.toString('base64') !== given) throw new Error('INREGISTER_TOKEN_KEY is not 32 bytes in base64. Make one with: openssl rand -base64 32');
  return key;
}

/** What is bound to a sealed text beside its content: what it is for, and its own name. */
const boundTo = (name: string): Buffer => Buffer.from(`inregister gateway tokens ${FORM}\0${name}`, 'utf8');

/** Seals a text for one name. The same text sealed twice never looks the same. */
export function seal(key: Buffer, name: string, text: string): string {
  const nonce = randomBytes(NONCE_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, nonce, { authTagLength: TAG_BYTES });
  cipher.setAAD(boundTo(name));
  const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return [FORM, nonce.toString('base64url'), cipher.getAuthTag().toString('base64url'), data.toString('base64url')].join('.');
}

/** Opens a sealed text. `undefined` when the key or the name is another one, or a byte of it was changed. */
export function unseal(key: Buffer, name: string, sealed: string): string | undefined {
  const [form, nonce, tag, data, ...more] = sealed.split('.');
  if (form !== FORM || nonce === undefined || tag === undefined || data === undefined || more.length > 0) return undefined;
  const nonceBytes = Buffer.from(nonce, 'base64url');
  const tagBytes = Buffer.from(tag, 'base64url');
  // A short tag is easier to forge, so only a whole one is looked at.
  if (nonceBytes.length !== NONCE_BYTES || tagBytes.length !== TAG_BYTES) return undefined;
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, nonceBytes, { authTagLength: TAG_BYTES });
    decipher.setAAD(boundTo(name));
    decipher.setAuthTag(tagBytes);
    return Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8');
  } catch {
    return undefined;
  }
}

/** One registry's record, opened and sealed as it is read and written. */
export interface SealedRecord {
  /** Its name, for the log. */
  readonly name: string;
  /** What it holds. `unreadable` is true when there is a record that this key does not open. */
  read(): Promise<{ readonly text?: string; readonly unreadable?: true }>;
  write(text: string): Promise<void>;
  drop(): Promise<void>;
}

export function sealedRecord(store: SealedStore, key: Buffer, name: string): SealedRecord {
  return {
    name,
    async read() {
      const sealed = await store.load(name);
      if (sealed === undefined) return {};
      const text = unseal(key, name, sealed);
      return text === undefined ? { unreadable: true } : { text };
    },
    write: text => store.save(name, seal(key, name, text)),
    drop: () => store.drop(name),
  };
}

/** The record of the shared registry. No project's name can be the same, since each of theirs starts with `project:`. */
export const REGISTRY_RECORD = 'registry';
export const projectRecord = (name: string): string => `project:${name}`;
