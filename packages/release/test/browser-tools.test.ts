import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';

/**
 * The check and the generator in a browser (record 0190): the release's `web/tools.js`, run in Chromium, says what the
 * release's command line says under Node, and writes the same bytes.
 */
setDefaultTimeout(240_000);

const ROOT = join(import.meta.dir, '..', '..', '..');
const site = realpathSync(mkdtempSync(join(tmpdir(), 'inregister-tools-')));
const release = join(site, 'release');
const run = (command: string[]) => Bun.spawnSync(command, { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' });
/** The folders of the site a definition reads. Its release is its library, as a site's is. */
const FOLDERS = ['definition', 'library', 'recipes', 'registered'];

beforeAll(() => {
  const built = run(['bun', 'packages/release/src/cli.ts', release]);
  if (!built.success) throw new Error(`${built.stdout.toString()}${built.stderr.toString()}`);
  cpSync(join(release, 'library'), join(site, 'library'), { recursive: true });
  // The sample definition on the release: its own brands, words, pictures, fonts, pages and compositions.
  cpSync(join(ROOT, 'definition'), join(site, 'definition'), { recursive: true, filter: from => !/definition\/(atoms|behaviours)($|\/)/.test(from) });
  cpSync(join(ROOT, 'recipes'), join(site, 'recipes'), { recursive: true });
  cpSync(join(ROOT, 'registered'), join(site, 'registered'), { recursive: true });
  const manifest = join(site, 'definition', 'inregister.json');
  writeFileSync(manifest, JSON.stringify({ ...JSON.parse(readFileSync(manifest, 'utf8')), library: '../library', targets: ['web', 'swift', 'maui', 'laravel', 'wordpress'] }));
});
afterAll(() => rmSync(site, { recursive: true, force: true }));

const filesUnder = (folder: string): string[] => readdirSync(folder, { recursive: true, withFileTypes: true }).filter(entry => entry.isFile()).map(entry => join(entry.parentPath, entry.name).slice(folder.length + 1).split('\\').join('/'));

describe('the check and the generator in a browser', () => {
  test('say and write what Node does, on a machine of another language and time zone', async () => {
    const checked = run(['node', join(release, 'cli.mjs'), 'check', join(site, 'definition'), '--json']);
    const node = (JSON.parse(checked.stdout.toString()) as { problems: unknown[] }).problems;
    const generated = run(['node', join(release, 'cli.mjs'), 'generate', join(site, 'definition'), join(site, 'generated')]);
    if (!generated.success) throw new Error(`${generated.stdout.toString()}${generated.stderr.toString()}`);
    const written = filesUnder(join(site, 'generated')).sort();
    expect(written.length).toBeGreaterThan(150);
    expect(written).toContain('wordpress/blocks.json');
    expect(written).toContain('web/definition.json');

    const given = Object.fromEntries(FOLDERS.flatMap(folder => filesUnder(join(site, folder)).map(path => [`${folder}/${path}`, readFileSync(join(site, folder, path)).toString('base64')])));
    const server = Bun.serve({
      port: 0,
      hostname: '127.0.0.1',
      fetch: request => (new URL(request.url).pathname === '/tools.js' ? new Response(Bun.file(join(release, 'web', 'tools.js')), { headers: { 'content-type': 'text/javascript' } }) : new Response('<!doctype html><title>tools</title>', { headers: { 'content-type': 'text/html' } })),
    });
    const browser = await chromium.launch();
    try {
      const page = await (await browser.newContext({ locale: 'da-DK', timezoneId: 'Pacific/Chatham' })).newPage();
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(server.url.href);
      const inBrowser = await page.evaluate(async encoded => {
        const tools = (await import('/tools.js' as string)) as typeof import('../src/in-browser/tools.ts');
        const files = Object.fromEntries(Object.entries(encoded).map(([path, text]) => [path, Uint8Array.from(atob(text), one => one.charCodeAt(0))]));
        const folders = { definition: 'definition', out: 'generated' };
        const binary = (bytes: Uint8Array): string => bytes.reduce((text, byte) => text + String.fromCharCode(byte), '');
        return {
          problems: tools.checkFiles(files, folders),
          files: tools.generateFiles(files, folders).map(file => [file.path, btoa(binary(typeof file.content === 'string' ? new TextEncoder().encode(file.content) : file.content))] as const),
        };
      }, given);
      expect(errors).toEqual([]);
      expect(inBrowser.problems).toEqual(node as never);
      expect(inBrowser.files.map(([path]) => path).sort()).toEqual(written);
      const differ = inBrowser.files.filter(([path, content]) => readFileSync(join(site, 'generated', path)).toString('base64') !== content).map(([path]) => path);
      expect(differ).toEqual([]);
    } finally {
      await browser.close();
      server.stop(true);
    }
  });

  test('are one file, with no module of Node and no path of the machine that built it', () => {
    const code = readFileSync(join(release, 'web', 'tools.js'), 'utf8');
    expect(code).not.toMatch(/\b(from\s*|import\s*\(\s*|require\s*\(\s*)["']node:/);
    expect(code).not.toContain(ROOT);
  });
});
