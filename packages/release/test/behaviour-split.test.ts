/**
 * The release's core holds no behaviour (0225). A site's `web/blocks.js` imports the ones its pages use, so they are on the
 * page the moment it is drawn. One that was not imported, as a live definition may first name, is loaded then.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { usedBehaviours } from '../../generate/src/web.ts';
import { chromium } from '../../../tools/browser/playwright.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));
const out = mkdtempSync(join(tmpdir(), 'inregister-behaviour-split-'));
const release = join(out, 'release');
const web = join(release, 'web');

const PART = {
  name: 'split-part',
  level: 'block',
  kind: 'composition',
  purpose: 'A button that shows one part.',
  local: { open: { shape: { type: 'boolean' }, start: false, purpose: 'Whether the part is shown.' } },
  composition: [
    { use: 'button', text: { label: 'More' }, on: { expand: [{ set: { 'local.open': { $bind: 'event.open' } } }] }, behaviours: [{ use: 'disclose', with: { open: { $bind: 'local.open' }, panel: { $bind: 'handle.part' } } }] },
    { use: 'text', handle: 'part', text: { text: 'Inside' } },
  ],
};
const PAGE = { name: 'split-page', level: 'page', kind: 'composition', route: '/split', purpose: 'A page with one part to open.', composition: [{ use: 'split-part' }] };

beforeAll(() => {
  const built = Bun.spawnSync([process.execPath, 'packages/release/src/cli.ts', release], { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' });
  if (!built.success) throw new Error(`${built.stdout.toString()}${built.stderr.toString()}`);
}, 180_000);
afterAll(() => rmSync(out, { recursive: true, force: true }));

/** Draws the page in Chromium with the release's files, and says what the button says of its part: at once, and once settled. */
async function drawn(imports: string[]): Promise<{ registered: string[]; atOnce: string | null; later: string | null; hidden: boolean; asked: string[] }> {
  const definition = JSON.parse(readFileSync(join(ROOT, 'generated', 'web', 'definition.json'), 'utf8')) as { entries: Record<string, unknown> };
  definition.entries['split-page'] = PAGE;
  definition.entries['split-part'] = PART;
  const asked: string[] = [];
  const server = Bun.serve({
    port: 0,
    fetch(request) {
      const path = new URL(request.url).pathname;
      if (path === '/') return new Response('<!doctype html><html lang="en"><body><div id="t"></div></body></html>', { headers: { 'content-type': 'text/html' } });
      if (path === '/definition.json') return Response.json(definition);
      asked.push(path);
      return new Response(Bun.file(join(web, path)), { headers: { 'content-type': path.endsWith('.css') ? 'text/css' : 'text/javascript' } });
    },
  });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`http://localhost:${server.port}/`);
    const said = await page.evaluate(
      async ({ imports }) => {
        const ir = await import('/core.js' as string);
        for (const path of imports) await import(path);
        const definition = await (await fetch('/definition.json')).json();
        ir.useDefinition(definition);
        const target = document.getElementById('t')!;
        ir.drawPage(target, { definition, page: 'split-page' });
        const button = (): string | null => target.querySelector('ir-button button')!.getAttribute('aria-expanded');
        const atOnce = button();
        for (let turn = 0; turn < 100 && button() === null; turn += 1) await new Promise(next => setTimeout(next, 20));
        return { registered: [...ir.registeredBehaviours().keys()] as string[], atOnce, later: button(), hidden: target.querySelector('ir-text')!.hasAttribute('hidden') };
      },
      { imports },
    );
    expect(errors).toEqual([]);
    return { ...said, asked };
  } finally {
    await browser.close();
    await server.stop(true);
  }
}

describe("the release's behaviours (0225)", () => {
  const cards = readdirSync(join(ROOT, 'definition', 'behaviours')).map(file => file.replace(/\.json$/, '')).sort();

  test('each has a file of its own, and the package names them', () => {
    expect(cards.filter(name => !existsSync(join(web, 'behaviours', `${name}.js`)))).toEqual([]);
    const { exports } = JSON.parse(readFileSync(join(release, 'package.json'), 'utf8')) as { exports: Record<string, unknown> };
    expect(exports['./behaviours/*']).toBe('./web/behaviours/*.js');
  });

  test('a page that imports what it uses has it as soon as it is drawn, and loads no other', async () => {
    const said = await drawn(['/blocks/button.js', '/blocks/text.js', '/behaviours/disclose.js']);
    expect(said.registered).toEqual(['disclose']);
    expect(said).toMatchObject({ atOnce: 'false', later: 'false', hidden: true });
    expect(said.asked.filter(path => path.startsWith('/behaviours/'))).toEqual(['/behaviours/disclose.js']);
  }, 60_000);

  test('one the page did not import is loaded when it is first named', async () => {
    const said = await drawn(['/blocks/button.js', '/blocks/text.js']);
    expect(said).toMatchObject({ atOnce: null, later: 'false', hidden: true });
    expect(said.asked.filter(path => path.startsWith('/behaviours/'))).toEqual(['/behaviours/disclose.js']);
  }, 60_000);

  test('index.js holds the behaviours a typical page uses, and loads any other a page names (0282)', async () => {
    const common = (JSON.parse(readFileSync(join(ROOT, 'tools', 'size', 'page.json'), 'utf8')) as { behaviours: string[] }).behaviours;
    const said = await drawn(['/index.js']);
    expect(said.registered.sort()).toEqual([...common].sort());
    expect(said.atOnce).toBe('false');
  }, 60_000);

  test('a press made before its behaviour has arrived is made again once it has (0281)', async () => {
    const definition = JSON.parse(readFileSync(join(ROOT, 'generated', 'web', 'definition.json'), 'utf8')) as { entries: Record<string, unknown> };
    definition.entries['split-page'] = PAGE;
    definition.entries['split-part'] = PART;
    let arrive = (): void => {};
    const held = new Promise<void>(done => void (arrive = done));
    const server = Bun.serve({
      port: 0,
      async fetch(request) {
        const path = new URL(request.url).pathname;
        if (path === '/') return new Response('<!doctype html><html lang="en"><body><div id="t"></div></body></html>', { headers: { 'content-type': 'text/html' } });
        if (path === '/definition.json') return Response.json(definition);
        if (path.startsWith('/behaviours/')) await held;
        return new Response(Bun.file(join(web, path)), { headers: { 'content-type': 'text/javascript' } });
      },
    });
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      await page.goto(`http://localhost:${server.port}/`);
      await page.evaluate(async () => {
        const ir = await import('/core.js' as string);
        await import('/blocks/button.js' as string);
        await import('/blocks/text.js' as string);
        const definition = await (await fetch('/definition.json')).json();
        const target = document.getElementById('t')!;
        ir.drawPage(target, { definition, page: 'split-page' });
        Reflect.set(window, 'heard', 0);
        target.addEventListener('click', () => Reflect.set(window, 'heard', (Reflect.get(window, 'heard') as number) + 1));
      });
      const heard = (): Promise<number> => page.evaluate(() => Reflect.get(window, 'heard') as number);
      await page.getByRole('button', { name: 'More' }).click();
      expect(await heard()).toBe(0);
      arrive();
      await page.waitForFunction(() => Reflect.get(window, 'heard') === 1);
      // The behaviour heard it too: it opened the part.
      await page.waitForSelector('ir-button button[aria-expanded="true"]');
    } finally {
      await browser.close();
      await server.stop(true);
    }
  }, 60_000);

  test("generate imports the ones a definition's pages use", () => {
    const definition = { ...SAMPLE, locked: Object.keys(SAMPLE.behaviours ?? {}), entries: { 'split-page': PAGE as never, 'split-part': PART as never } };
    expect(usedBehaviours(definition)).toEqual(['disclose']);
  });
});
