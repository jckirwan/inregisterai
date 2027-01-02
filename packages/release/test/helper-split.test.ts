/**
 * The release's core holds the helpers most pages use (0284). The others are in files of their own: a site's `web/blocks.js`
 * imports the ones its pages use, and one it did not import is loaded when a page first uses it, which then shows its answer.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { HELPER_FILES, loadDefinition } from '@inregister/definition';
import { usedHelperFiles } from '../../generate/src/web.ts';
import { chromium } from '../../../tools/browser/playwright.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));
const out = mkdtempSync(join(tmpdir(), 'inregister-helper-split-'));
const release = join(out, 'release');
const web = join(release, 'web');

const PAGE = {
  name: 'split-page',
  level: 'page',
  kind: 'composition',
  route: '/split',
  purpose: 'Words that say which way they run.',
  composition: [{ use: 'text', text: { text: { $bind: 'state.name', via: 'text-direction' } } }],
};

beforeAll(() => {
  const built = Bun.spawnSync([process.execPath, 'packages/release/src/cli.ts', release], { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' });
  if (!built.success) throw new Error(`${built.stdout.toString()}${built.stderr.toString()}`);
}, 180_000);
afterAll(() => rmSync(out, { recursive: true, force: true }));

async function drawn(imports: string[]): Promise<{ atOnce: string; later: string; asked: string[] }> {
  const definition = JSON.parse(readFileSync(join(ROOT, 'generated', 'web', 'definition.json'), 'utf8')) as { entries: Record<string, unknown> };
  definition.entries['split-page'] = PAGE;
  const asked: string[] = [];
  const server = Bun.serve({
    port: 0,
    fetch(request) {
      const path = new URL(request.url).pathname;
      if (path === '/') return new Response('<!doctype html><html lang="en"><body><div id="t"></div></body></html>', { headers: { 'content-type': 'text/html' } });
      if (path === '/definition.json') return Response.json(definition);
      asked.push(path);
      return new Response(Bun.file(join(web, path)), { headers: { 'content-type': 'text/javascript' } });
    },
  });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`http://localhost:${server.port}/`);
    const said = await page.evaluate(async imports => {
      const ir = await import('/core.js' as string);
      for (const path of imports) await import(path);
      const definition = await (await fetch('/definition.json')).json();
      const target = document.getElementById('t')!;
      ir.drawPage(target, { definition, page: 'split-page', state: { name: 'ar' } });
      const words = (): string => target.textContent!.trim();
      const atOnce = words();
      for (let turn = 0; turn < 100 && words() === ''; turn += 1) await new Promise(next => setTimeout(next, 20));
      return { atOnce, later: words() };
    }, imports);
    expect(errors).toEqual([]);
    return { ...said, asked };
  } finally {
    await browser.close();
    await server.stop(true);
  }
}

describe("the release's helpers (0284)", () => {
  test('each file has the helpers the definition says, and the package names them', async () => {
    for (const [file, names] of Object.entries(HELPER_FILES)) {
      const { HELPERS } = (await import(join(ROOT, 'packages', 'web', 'src', 'helpers', `${file}.ts`))) as { HELPERS: object };
      expect(Object.keys(HELPERS).sort()).toEqual([...names].sort());
      expect(await Bun.file(join(web, 'helpers', `${file}.js`)).exists()).toBe(true);
    }
    const { exports } = JSON.parse(readFileSync(join(release, 'package.json'), 'utf8')) as { exports: Record<string, unknown> };
    expect(exports['./helpers/*']).toBe('./web/helpers/*.js');
  });

  test('a page that imports the file it uses has the answer as it is drawn, and loads no other', async () => {
    const said = await drawn(['/blocks/text.js', '/helpers/words.js']);
    expect(said).toMatchObject({ atOnce: 'rtl', later: 'rtl' });
    expect(said.asked.filter(path => path.startsWith('/helpers/'))).toEqual(['/helpers/words.js']);
  }, 60_000);

  test('one the page did not import is loaded when it is first used, and the page then shows its answer', async () => {
    const said = await drawn(['/blocks/text.js']);
    expect(said).toMatchObject({ atOnce: '', later: 'rtl' });
    expect(said.asked.filter(path => path.startsWith('/helpers/'))).toEqual(['/helpers/words.js']);
  }, 60_000);

  test("generate names the files a definition's pages use", () => {
    expect(usedHelperFiles({ ...SAMPLE, helpers: {}, entries: { 'split-page': PAGE as never } })).toEqual(['words']);
    expect(usedHelperFiles({ ...SAMPLE, helpers: {}, entries: { 'split-page': { ...PAGE, composition: [] } as never } })).toEqual([]);
  });
});
