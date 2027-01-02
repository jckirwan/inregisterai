import { afterEach, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { generate } from '../src/index.ts';
import { ownerChunkAddress, ownerCode } from '../src/web.ts';
import { plainScript } from '../src/plain-script.ts';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));
const files = generate(SAMPLE);
const find = (path: string): string => String(files.find(file => file.path === path)?.content ?? '');

describe("each owner's code is its own chunk at a stable address", () => {
  test('the sample owner with code is written alone, as plain JavaScript, at /owners/<name>.js', () => {
    expect(ownerChunkAddress('signup')).toBe('/owners/signup.js');
    const code = find('web/owners/signup.js');
    expect(code).toContain('export function activate');
    expect(code).not.toContain('): void');
    expect(code).toBe(ownerCode(SAMPLE, 'signup') ?? '');
  });

  test('an owner with data only has no chunk', () => {
    expect(files.some(file => file.path === 'web/owners/team.js')).toBe(false);
    expect(ownerCode(SAMPLE, 'team')).toBeUndefined();
  });

  test('owners.ts names the address in chunks, and loads the very same address when the owner activates', () => {
    const text = find('web/owners.ts');
    expect(text).toContain('"signup": "/owners/signup.js"');
    expect(text).toContain('import(/* webpackIgnore: true */');
    expect(text).toContain('chunks["signup"]');
  });
});

describe('an owner code path cannot reach outside the definition', () => {
  const made: string[] = [];
  afterEach(() => {
    for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  /** The sample with the signup owner's code pointed at `path`. */
  const pointedAt = (path: string): typeof SAMPLE => {
    const owner = SAMPLE.owners['signup'];
    if (owner === undefined) throw new Error('the sample has no signup owner');
    return { ...SAMPLE, owners: { ...SAMPLE.owners, signup: { ...owner, code: { web: path } } } };
  };

  test('a path that climbs out, an absolute path and a file that is not a script give nothing', () => {
    expect(ownerCode(pointedAt('../../../../../../etc/hosts'), 'signup')).toBeUndefined();
    expect(ownerCode(pointedAt('/etc/hosts'), 'signup')).toBeUndefined();
    expect(ownerCode(pointedAt('signup.json'), 'signup')).toBeUndefined();
  });

  test('a link inside the definition that leads outside gives nothing', () => {
    const outside = mkdtempSync(join(tmpdir(), 'ir-outside-'));
    const inside = mkdtempSync(join(tmpdir(), 'ir-inside-'));
    made.push(outside, inside);
    writeFileSync(join(outside, 'secret.ts'), 'export const secret = 1;');
    mkdirSync(join(inside, 'state'));
    symlinkSync(join(outside, 'secret.ts'), join(inside, 'state', 'link.ts'));
    const owner = SAMPLE.owners['signup'];
    if (owner === undefined) throw new Error('the sample has no signup owner');
    const trapped = { ...SAMPLE, root: inside, owners: { ...SAMPLE.owners, signup: { ...owner, file: 'state/signup.json', code: { web: 'link.ts' } } } };
    expect(ownerCode(trapped, 'signup')).toBeUndefined();
  });

  test('code that does not parse gives nothing instead of stopping generate', () => {
    const inside = mkdtempSync(join(tmpdir(), 'ir-broken-'));
    made.push(inside);
    mkdirSync(join(inside, 'state'));
    writeFileSync(join(inside, 'state', 'broken.ts'), 'export function (((');
    const owner = SAMPLE.owners['signup'];
    if (owner === undefined) throw new Error('the sample has no signup owner');
    expect(ownerCode({ ...SAMPLE, root: inside, owners: { ...SAMPLE.owners, signup: { ...owner, file: 'state/signup.json', code: { web: 'broken.ts' } } } }, 'signup')).toBeUndefined();
  });

  test('a .tsx owner file with JSX is turned into plain JavaScript', () => {
    const inside = mkdtempSync(join(tmpdir(), 'ir-tsx-'));
    made.push(inside);
    mkdirSync(join(inside, 'state'));
    writeFileSync(join(inside, 'state', 'view.tsx'), 'export function activate(): unknown {\n  return <div className="x">hello</div>;\n}\n');
    const owner = SAMPLE.owners['signup'];
    if (owner === undefined) throw new Error('the sample has no signup owner');
    const code = ownerCode({ ...SAMPLE, root: inside, owners: { ...SAMPLE.owners, signup: { ...owner, file: 'state/signup.json', code: { web: 'view.tsx' } } } }, 'signup');
    expect(code).toBeDefined();
    expect(code).toContain('export function activate');
    expect(code).not.toContain('): unknown');
    expect(code).not.toContain('<div');
  });
});

describe('an owner\'s TypeScript as the JavaScript a browser runs (#556)', () => {
  test('takes out types and comments, and leaves words, templates and patterns as they are', () => {
    const code = plainScript("// a note of ours\nimport type { A } from './a';\nexport const at = (x: string): string => `//${x} /* kept */  ${/\\/\\/ */.source}`; /* gone */\nexport const link = 'https://example.com'; // gone too\n", 'ts');
    expect(code).not.toContain('note of ours');
    expect(code).not.toContain('gone');
    expect(code).not.toContain('./a');
    expect(code).toContain("'https://example.com'");
    const made = new Function(`${code.replaceAll('export ', '')}return at('q');`) as () => string;
    expect(made()).toBe('//q /* kept */  \\/\\/ *');
  });

  test('keeps the line break a comment stood on, so a statement still ends there', () => {
    expect((new Function(`${plainScript('let a = 1 // one\nlet b = 2 /* two\n*/ let c = 3\n', 'ts')}return a + b + c;`) as () => number)()).toBe(6);
  });

  test('generate names an owner whose code could not be written', () => {
    const owner = SAMPLE.owners['signup'];
    if (owner === undefined) throw new Error('the sample has no signup owner');
    const said: string[] = [];
    generate({ ...SAMPLE, owners: { ...SAMPLE.owners, signup: { ...owner, code: { web: 'nowhere.ts' } } } }, undefined, { say: line => said.push(line) });
    expect(said.join('\n')).toContain('the owner "signup" was left out');
  });
});
