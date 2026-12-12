import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import Ajv from 'ajv';
import { RELEASE } from '../../release/src/library.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const read = (path: string): any => JSON.parse(readFileSync(path, 'utf8'));
// The schema is a copy of the one the official MCP registry publishes, kept here so the test needs no network.
const schema = read(join(import.meta.dir, 'server.schema.json'));
const manifest = read(join(ROOT, 'server.json'));
const validate = new Ajv({ strict: false, validateFormats: false, allErrors: true }).compile(schema);

describe('server.json, the listing for the official MCP registry', () => {
  test('is valid against the registry schema it names', () => {
    expect(manifest.$schema).toBe(schema.$id);
    const ok = validate(manifest);
    expect({ ok, errors: validate.errors }).toEqual({ ok: true, errors: null });
  });

  test('the schema copy rejects a broken manifest, so the test can fail', () => {
    expect(validate({ ...manifest, name: 'no-slash' })).toBe(false);
    expect(validate({ ...manifest, version: undefined })).toBe(false);
    expect(validate({ ...manifest, remotes: [{ type: 'streamable-http', url: 'ftp://x' }] })).toBe(false);
  });

  test('describes the hosted registry at its MCP address', () => {
    expect(manifest.remotes).toEqual([{ type: 'streamable-http', url: 'https://inregisterai.onrender.com/mcp' }]);
  });

  test('is published under the maintainer GitHub namespace', () => {
    expect(manifest.name.startsWith('io.github.jckirwan/')).toBe(true);
  });

  test('carries the product release', () => {
    expect(manifest.version).toBe(RELEASE.version);
  });
});
