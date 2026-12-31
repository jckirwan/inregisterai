/**
 * The files of the `wordpress` target, served by the registry (record 0189). They are worked out from the definition in
 * memory, never read from disk, so an address can name nothing but one of them. Each is marked by the hash of its bytes:
 * in its `ETag`, in the list at `/wordpress/index.json`, and in the `wordpress` key a follower of `/live` is sent.
 */
import { createHash } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Definition } from '@inregister/definition';
import { wordpressFiles } from '../../generate/src/wordpress.ts';

/** The key that holds the list, and the folder the files are served under. */
export const WORDPRESS_KEY = 'wordpress';
/** The name of the list beside the files. No generated file has it. */
const LIST = 'index.json';

export interface ServedFiles {
  /** `{"files": {"<name>": "<hash>", ...}}`, the value of the `wordpress` key. */
  readonly list: string;
  readonly files: ReadonlyMap<string, { readonly body: string; readonly hash: string }>;
}

const hashOf = (body: string): string => createHash('sha256').update(body).digest('hex').slice(0, 16);

/** The files of a definition that names the `wordpress` target, or nothing. */
export function wordpressServed(definition: Definition): ServedFiles | undefined {
  if (definition.manifest.targets?.includes('wordpress') !== true) return undefined;
  const files = new Map(
    wordpressFiles(definition).map(file => {
      const body = String(file.content);
      return [file.path.slice(`${WORDPRESS_KEY}/`.length), { body, hash: hashOf(body) }] as const;
    }),
  );
  const list = JSON.stringify({ files: Object.fromEntries([...files].map(([name, file]) => [name, file.hash])) });
  return { list, files };
}

/** `If-None-Match` names these bytes, or anything. */
const held = (header: string | undefined, tag: string): boolean => header !== undefined && header.split(',').some(one => ['*', tag, `W/${tag}`].includes(one.trim()));

/**
 * Answers `GET` or `HEAD` for `/wordpress/<name>`. False when there is no such file. `open` lets a page on any site read
 * it, as for the other public answers of a hosted service.
 */
export function answerWordpress(request: IncomingMessage, response: ServerResponse, served: ServedFiles | undefined, name: string, open: boolean): boolean {
  if (served === undefined) return false;
  const file = name === LIST ? { body: served.list, hash: hashOf(served.list) } : served.files.get(name);
  if (file === undefined) return false;
  const tag = `"${file.hash}"`;
  const headers = {
    etag: tag,
    // Kept, and asked about each time: the tag says whether it is still the same.
    'cache-control': 'no-cache',
    'x-content-type-options': 'nosniff',
    ...(open ? { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'etag' } : {}),
  };
  if (held(request.headers['if-none-match'], tag)) {
    response.writeHead(304, headers);
    response.end();
  } else {
    response.writeHead(200, { 'content-type': 'application/json; charset=utf-8', ...headers });
    response.end(request.method === 'HEAD' ? undefined : file.body);
  }
  return true;
}
