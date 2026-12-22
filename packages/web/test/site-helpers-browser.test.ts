/** A site's own helper (0084) gives the same answer in a real browser as on a server, under a policy that allows no made-up code. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Helper } from '@inregister/definition';
import type { Browser } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { runHelper } from '../src/helpers.ts';

const out = mkdtempSync(join(tmpdir(), 'ir-site-helpers-'));
let server: ReturnType<typeof Bun.serve>;
let browser: Browser;

beforeAll(async () => {
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'site-helpers-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  server = Bun.serve({
    port: 0,
    fetch: request =>
      new URL(request.url).pathname === '/app.js'
        ? new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } })
        : new Response('<!doctype html><html lang="en"><head><title>Helpers</title></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html', 'content-security-policy': "default-src 'self'" } }),
  });
  browser = await chromium.launch();
}, 60_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

test('compositions that each double what they are handed stop where the draw runs out of work, and the page still draws', () => {
  const draw = (levels: number) => {
    const ran = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'growth.dom.ts'), String(levels)], { stdout: 'pipe', stderr: 'pipe' });
    if (ran.exitCode !== 0) throw new Error(ran.stderr.toString());
    return JSON.parse(ran.stdout.toString().trim().split('\n').at(-1) ?? '{}') as { seen: Record<'join' | 'word', { letters: number; heading: boolean }>; said: string[] };
  };
  const few = draw(8);
  expect(few.said).toEqual([]);
  expect(few.seen.join.letters).toBeGreaterThan(256 * 8);
  expect(few.seen.word.letters).toBe(few.seen.join.letters);
  const many = draw(26);
  for (const way of ['join', 'word'] as const) {
    expect(many.seen[way].heading).toBe(true);
    expect(many.seen[way].letters).toBeLessThan(10_000);
  }
  expect(many.said).toHaveLength(1);
  expect(many.said[0]).not.toContain('private');
}, 60_000);

test('a server and a browser agree, on plain values, odd ones and a card over the limits', async () => {
  const step = (from: string, via: string, args: Record<string, unknown> = {}) => ({ $bind: from, via, args });
  const cards = {
    'list.top': { purpose: 'The first names in order.', returns: { type: 'array' }, steps: { some: step('value', 'where', { tests: [{ field: 'n', is: 'at-least', to: { $bind: 'args.than' } }] }), order: step('steps.some', 'sorted', { by: 'name', direction: 'ascending' }), top: step('steps.order', 'taken', { count: 3 }), names: step('steps.top', 'values', { field: 'name' }) }, gives: { $bind: 'steps.names' }, cases: [] },
    'word.number': { purpose: 'A typed number, or nothing.', returns: { type: 'number' }, steps: { read: step('value', 'read-number'), safe: step('steps.read', 'or', { else: 0 }) }, gives: { $bind: 'steps.safe' }, cases: [] },
    'word.double': { purpose: 'Too much.', returns: {}, steps: Object.fromEntries(Array.from({ length: 5 }, (_, at) => [`s${at}`, step(at === 0 ? 'value' : `steps.s${at - 1}`, 'join', { with: { $bind: at === 0 ? 'value' : `steps.s${at - 1}` } })])), gives: { $bind: 'steps.s4' }, cases: [] },
  } as unknown as Record<string, Helper>;
  const rows = ['Zoë', 'ana', 'Émile', 'eva', 'Ångström', 'zed'].map((name, n) => ({ key: `r${n}`, name, n }));
  const runs = ['en', 'fr', 'es', 'sv'].flatMap(language => ['list.top', 'word.number', 'word.double'].flatMap(name => [rows, [...rows, null, { n: '3' }, 7], '1 234,5', '1,234.5', '', null, 0.1, { toString: 1 }, { constructor: { n: 1 } }].map(value => ({ language, name, value }))));
  const page = await browser.newPage();
  await page.goto(`http://localhost:${server.port}/`);
  const seen = await page.evaluate(sent => {
    const { runs, cards } = JSON.parse(sent) as { runs: { language: string; name: string; value: unknown }[]; cards: Record<string, Helper> };
    return runs.map(run => (window as unknown as { runHelper: typeof runHelper }).runHelper(run.name, run.value, { than: 0 }, run.language, cards));
  }, JSON.stringify({ runs, cards }));
  const here = runs.map(run => runHelper(run.name, run.value, { than: 0 }, run.language, cards));
  expect(seen as unknown).toEqual(JSON.parse(JSON.stringify(here)));
  expect(here[0]).toEqual(['ana', 'Ångström', 'Émile']);
}, 60_000);
