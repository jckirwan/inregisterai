import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Switches, ticks, sliders and colour controls as Chromium draws them, through `drawPage` with `ir-atoms.css`, as a site does. */

const ROOT = join(import.meta.dir, '..', '..', '..');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'choices-drawn-'));
  const built = Bun.spawnSync(['bun', 'build', join(ROOT, 'tools', 'keys', 'entry.ts'), '--target=browser', '--splitting', `--outdir=${out}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const atoms = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const sheets: Record<string, string> = { '/atoms.css': atoms, '/brand.css': brandStylesheet(definition) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const { pathname } = new URL(request.url);
      if (pathname.endsWith('.js')) return new Response(Bun.file(join(out, pathname)), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Choices</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brand.css"><style>*{transition:none!important;animation:none!important}</style></head><body><script type="module" src="/entry.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(composition: unknown[]): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 700, height: 600 } });
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
  await page.evaluate(one => (Reflect.get(window, 'mountPage') as (card: unknown) => void)(one), { name: 't', level: 'page', kind: 'composition', purpose: 't', route: '/t', composition });
  return page;
}

describe('words inside a switch track', () => {
  test('stand inside the track, beside the knob, off and on', async () => {
    const one = (name: string, checked: boolean) => ({ use: 'switch', props: { name, checked }, text: { label: 'Alerts', checkedwords: 'Enabled', uncheckedwords: 'Disabled' } });
    const page = await open([one('a', false), { use: 'row', slots: { items: [one('b', true)] } }]);
    const seen = await page.locator('ir-switch').evaluateAll(all =>
      all.map(each => {
        const track = each.querySelector('input')!.getBoundingClientRect();
        const words = [...each.querySelectorAll('[data-ir-trackwords]')].filter(word => getComputedStyle(word).display !== 'none');
        const box = words[0]!.getBoundingClientRect();
        return { said: words.map(word => word.textContent), inside: box.left >= track.left && box.right <= track.right && box.top >= track.top - 1 && box.bottom <= track.bottom + 1, tall: track.height };
      }),
    );
    expect(seen).toEqual([
      { said: ['Disabled'], inside: true, tall: expect.any(Number) },
      { said: ['Enabled'], inside: true, tall: expect.any(Number) },
    ]);
    await page.close();
  });
});
