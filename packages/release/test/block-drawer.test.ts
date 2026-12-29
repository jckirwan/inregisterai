import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { chromium } from '../../../tools/browser/playwright.ts';
import { wordpressFiles } from '../../generate/src/wordpress.ts';
import { filled } from '../../generate/test/form-values.ts';
import type { Field } from '../../generate/test/form-values.ts';
import type { BlockDrawer, BlockToDraw, DrawnBlock } from '../../web/src/block-drawer.ts';

/**
 * A block drawn to HTML in an editor's browser (0170), as a site gets it: from the release alone. The HTML must be, byte for byte, what
 * the release's `server.js` gives under Node, whatever the editor's page is like.
 */
setDefaultTimeout(60_000);
const ROOT = join(import.meta.dir, '..', '..', '..');
const out = mkdtempSync(join(tmpdir(), 'inregister-block-drawer-'));
const release = join(out, 'release');
/** The sample with one more composition: a link, whose look depends on the page it is on. */
const definitionFile = join(out, 'definition.json');
writeFileSync(definitionFile, JSON.stringify(((sample: { entries: object }) => ({ ...sample, entries: { ...sample.entries, 'post-link': { name: 'post-link', level: 'block', kind: 'composition', props: { type: 'object', properties: { to: { type: 'string', format: 'route' } } }, composition: [{ use: 'link', props: { to: { $bind: 'props.to' } }, text: { label: { $bind: 'props.to' } } }] } } }))(JSON.parse(readFileSync(join(ROOT, 'generated', 'web', 'definition.json'), 'utf8')))));

const plan = { id: 'solo', name: 'Solo', features: ['One seat', 'One page'] };
const card = { block: 'plan-card', props: { plan }, text: { chooseLabel: 'Choose Solo' } };
const odd = 'q"<b>&\' \u00a0é 😀 {"$bind":"props.plan.id"} </p><script>alert(1)</script>';
const link = { block: 'post-link', props: { to: '/blog/a-post' } };

/** Every composition offered to an editor, as little and as much as its form can say, and what a form's plain values leave out. */
const blocks = ((): BlockToDraw[] => {
  const files = new Map(wordpressFiles(loadDefinition(join(ROOT, 'definition'))).map(file => [file.path, String(file.content)]));
  const read = (path: string): never => JSON.parse(files.get(`wordpress/${path}`) ?? 'null') as never;
  const index = read('blocks.json') as { blocks: string[] };
  const made = index.blocks.flatMap((block, at) => {
    const form = read(`blocks/${block}/form.json`) as { props: Field[]; text: Field[]; slots: { name: string; words: boolean }[] };
    return [false, true].map((all): BlockToDraw => ({ id: `b-${at}${all ? '-all' : ''}`, block, props: filled(index, form.props, all), text: filled(index, form.text, all) as Record<string, string>, slots: Object.fromEntries(form.slots.filter(slot => slot.words).map(slot => [slot.name, [{ place: `words-${slot.name.toLowerCase()}` }]])) }));
  });
  return [
    ...made,
    { id: 'odd', ...card, props: { plan: { id: odd, name: odd, features: [odd, ''] } }, text: { chooseLabel: odd } },
    { id: 'fr', ...card, language: 'fr' },
    { id: 'nz', ...card, language: 'en', region: 'NZ' },
    { id: 'tabs', block: 'tab-set', props: { tabs: [{ key: 'a', label: 'First' }, { key: 'b', label: 'Second' }] }, text: { title: 'Choices' }, slots: { panels: [{ ...card, key: 'a' }, { place: 'words', key: 'b' }].slice(0, 1) as never } },
  ];
})();

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
const inNode = (asked: readonly BlockToDraw[]): string[] => {
  const script = join(out, 'node.mjs');
  writeFileSync(join(out, 'asked.json'), JSON.stringify(asked));
  writeFileSync(script, `import { readFileSync, writeFileSync } from 'node:fs';\nimport { renderBlockToHtml } from ${JSON.stringify(join(release, 'web', 'server.js'))};\nconst read = file => JSON.parse(readFileSync(file, 'utf8'));\nconst definition = read(${JSON.stringify(definitionFile)});\nwriteFileSync(${JSON.stringify(join(out, 'drawn.json'))}, JSON.stringify(read(${JSON.stringify(join(out, 'asked.json'))}).map(one => renderBlockToHtml({ definition, ...one }))));\n`);
  const ran = Bun.spawnSync(['node', script], { stdout: 'pipe', stderr: 'pipe' });
  if (!ran.success) throw new Error(ran.stderr.toString());
  return JSON.parse(readFileSync(join(out, 'drawn.json'), 'utf8')) as string[];
};

beforeAll(async () => {
  const built = Bun.spawnSync(['bun', 'packages/release/src/cli.ts', release], { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' });
  if (!built.success) throw new Error(`${built.stdout.toString()}${built.stderr.toString()}`);
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const { pathname } = new URL(request.url);
      // An editor of another product: its own address, words, direction, size of letters and styles.
      if (pathname === '/admin/edit') return new Response('<!doctype html><html lang="ar" dir="rtl"><head><title>Editor</title><style>html{font-size:9px}*{--ir-reason-request:1;display:grid!important}</style></head><body><a href="/">Editor</a></body></html>', { headers: { 'content-type': 'text/html' } });
      if (pathname === '/definition.json') return new Response(Bun.file(definitionFile));
      if (pathname.startsWith('/release/')) return new Response(Bun.file(join(release, 'web', pathname.slice('/release/'.length))));
      return new Response('', { status: 404 });
    },
  });
  browser = await chromium.launch();
}, 240_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

declare const window: Window & typeof globalThis & { drawer: BlockDrawer; make(wait?: number): Promise<BlockDrawer> };

/** The editor's page, with a drawer in it, and every address asked for since. */
async function editor(): Promise<{ page: Page; asked: string[] }> {
  const page = await browser.newPage({ viewport: { width: 360, height: 640 }, locale: 'de-DE' });
  const asked: string[] = [];
  await page.goto(`http://localhost:${server.port}/admin/edit?post=7`);
  page.context().on('request', request => asked.push(new URL(request.url()).pathname));
  await page.evaluate(async () => {
    const definition = await (await fetch('/definition.json')).json();
    const { createBlockDrawer } = (await import('/release/editor.js' as string)) as typeof import('../../web/src/block-drawer.ts');
    window.make = async wait => createBlockDrawer({ definition, worker: '/release/draw-block-worker.js', ...(wait === undefined ? {} : { wait }) });
    window.drawer = await window.make();
  });
  return { page, asked };
}
const draw = (page: Page, asked: readonly BlockToDraw[]): Promise<(DrawnBlock | string)[]> => page.evaluate(all => Promise.all(all.map(one => window.drawer.draw(one).catch((problem: Error) => problem.message))), asked as BlockToDraw[]);

describe('a block drawn in an editor', () => {
  test('is byte for byte what Node draws, for every composition offered, and asks the network for nothing but the drawer', async () => {
    const { page, asked } = await editor();
    const drawn = await draw(page, blocks);
    const wanted = inNode(blocks);
    expect(blocks.length).toBeGreaterThan(100);
    expect(drawn.flatMap((one, at) => (typeof one !== 'string' && one.html === wanted[at] ? [] : [[blocks[at]?.id, typeof one === 'string' ? one : one.html, wanted[at]]]))).toEqual([]);
    expect(asked).toEqual(['/definition.json', '/release/editor.js', '/release/draw-block-worker.js']);
    // Nothing of the editor's page is touched: no element is defined there, and no node is put on it.
    expect(await page.evaluate(() => [customElements.get('ir-button'), document.body.innerHTML])).toEqual([undefined, '<a href="/">Editor</a>']);
    await page.close();
  });

  test('is drawn for the address its page will have, not for the editor\'s', async () => {
    const { page } = await editor();
    const at = (pageAddress?: string): BlockToDraw => ({ id: 'here', ...link, ...(pageAddress === undefined ? {} : { pageAddress }) });
    const asked = [at(), at('/blog/a-post'), at('https://site.example/blog/a-post?from=mail'), at('/admin/edit'), at('/')];
    const drawn = await draw(page, asked);
    const current = (html: DrawnBlock | string | undefined): boolean => typeof html === 'object' && /<a [^>]*aria-current="page"/.test(html.html);
    expect(drawn.map(current)).toEqual([false, true, true, false, false]);
    expect(drawn.map(one => (typeof one === 'string' ? one : one.html))).toEqual(inNode(asked));
    await page.close();
  });

  test('says what it was drawn from, and the hash of its values', async () => {
    const { page } = await editor();
    const [one] = await draw(page, [{ id: 'post-1', ...card, language: 'en' }]);
    const { index } = JSON.parse(readFileSync(definitionFile, 'utf8')) as { index: { pieces: Record<string, string> } };
    if (typeof one !== 'object') throw new Error(String(one));
    expect(Object.keys(one.pieces)).toEqual(['assets', 'atoms', 'block:plan-card', 'library', 'words:en']);
    for (const [name, hash] of Object.entries(one.pieces)) expect(hash).toBe(index.pieces[name] as string);
    expect(one.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(one.hash).toBe(await page.evaluate(async given => ((await import('/release/editor.js' as string)) as typeof import('../../web/src/values-hash.ts')).valuesHash(given), { id: 'post-1', ...card, language: 'en' }));
    expect(one.release).toBe((JSON.parse(readFileSync(join(release, 'package.json'), 'utf8')) as { version: string }).version);
    await page.close();
  });

  test('one that does not fit its card, or cannot be sent, says so, and the others are drawn', async () => {
    const { page } = await editor();
    const drawn = await draw(page, [{ id: 'a', block: 'plan-card', props: { plan: { id: 'a' } } }, { id: 'A', ...card }, { id: 'b', block: 'button' }, { id: 'c', ...card }]);
    expect(drawn.map(one => (typeof one === 'string' ? one : 'drawn'))).toEqual([
      'The block does not fit its card: props.plan does not fit the shape on its card, text.chooseLabel is missing.',
      'A block needs an id of its own on the page: a lower-case letter, then letters, digits and "-", at most 64.',
      'The block does not fit its card: it names no composition of the definition.',
      'drawn',
    ]);
    const unsent = await page.evaluate(given => Promise.allSettled([window.drawer.draw({ ...given, props: { plan: () => 1 } }), window.drawer.draw(given)]).then(all => all.map(one => one.status)), { id: 'd', ...card } as BlockToDraw);
    expect(unsent).toEqual(['rejected', 'fulfilled']);
    await page.close();
  });

  test('a drawing that takes too long is ended, and a closed drawer draws nothing', async () => {
    const { page } = await editor();
    const said = await page.evaluate(async given => {
      const quick = await window.make(1);
      const late = await quick.draw(given).then(() => 'drawn', (problem: Error) => problem.message);
      const left = window.drawer.draw(given).then(() => 'drawn', (problem: Error) => problem.message);
      window.drawer.close();
      return [late, await left, await window.drawer.draw(given).then(() => 'drawn', (problem: Error) => problem.message)];
    }, { id: 'a', ...card } as BlockToDraw);
    expect(said).toEqual(['The block took longer than 1 milliseconds to draw.', 'The block drawer is closed.', 'The block drawer is closed.']);
    await page.close();
  });

  test('draws from a newer definition once it is given one', async () => {
    const { page } = await editor();
    const drawn = await page.evaluate(async given => {
      const definition = await (await fetch('/definition.json')).json();
      const before = await window.drawer.draw(given);
      definition.entries['plan-card'].composition = [{ use: 'text', text: { value: { $bind: 'text.chooseLabel' } } }];
      window.drawer.use(definition);
      return [before.html, (await window.drawer.draw(given)).html];
    }, { id: 'a', ...card } as BlockToDraw);
    expect(drawn[0]).toContain('<button');
    expect(drawn[1]).not.toContain('<button');
    expect(drawn[1]).toContain('Choose Solo');
    await page.close();
  });
});
