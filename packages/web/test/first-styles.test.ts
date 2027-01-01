import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';
import { firstStyles, usedStyles } from '../src/server/first-styles.ts';

/** A page drawn on a server carries the styles of its first paint, and the whole sheets follow (record 0144). */

const used = (html: string, css: string, brand?: string): string => usedStyles(html, [css], brand);

describe('the rules a drawn page uses', () => {
  test('a rule goes when it needs a class no element has, and only then', () => {
    const html = '<p class="a ir:hover:b" data-x>x</p>';
    expect(used(html, '.a{top:0}.z{top:1px}.a.z{top:2px}.a,.z{top:3px}')).toBe('.a{top:0;}.a{top:3px;}');
    expect(used(html, '.ir\\:hover\\:b:hover{top:0}.ir\\:hover\\:c:hover{top:1px}')).toBe('.ir\\:hover\\:b:hover{top:0;}');
    // What is inside :is(), :not() and :has() may be one of several, so it is never a reason.
    expect(used(html, ':is(.z,.a){top:0}.a:not(.z){top:1px}p:has(.z){top:2px}[data-x="}.z{"]{top:3px}')).toBe(':is(.z,.a){top:0;}.a:not(.z){top:1px;}p:has(.z){top:2px;}[data-x="}.z{"]{top:3px;}');
  });

  test('a rule goes when it needs an element name or an attribute no element has, and not for what a press puts on', () => {
    const html = '<div class="a"><ir-card fit="cover">span data-no</ir-card></div>';
    expect(used(html, 'ir-card{top:0}ir-dial{top:0}.a>span{top:0}html .a{top:1px}[fit=other]{top:2px}[data-no]{top:0}div[open],[aria-selected=true]{top:3px}div:not(ir-dial,[data-no]){top:4px}')).toBe(
      'ir-card{top:0;}html .a{top:1px;}[fit=other]{top:2px;}div[open],[aria-selected=true]{top:3px;}div:not(ir-dial,[data-no]){top:4px;}',
    );
  });

  test('a class is read as the browser reads it, with its entities and its escapes', () => {
    expect(used('<p class="ir:[&amp;&gt;p]:x w-1/2">', '.ir\\:\\[\\&\\>p\\]\\:x{top:0}.w-1\\/2{top:1px}.\\31 0{top:2px}')).toBe('.ir\\:\\[\\&\\>p\\]\\:x{top:0;}.w-1\\/2{top:1px;}');
  });

  test('rules inside rules, layers and conditions are gone through, and what is left empty goes', () => {
    const css = '@layer l{:where([data-x]){.a{top:0}.z{top:1px}}@media (width>1px){.z{top:2px}}}@supports (top:0){.a{&:hover{top:3px}}}@media print{.a{top:4px}}@layer one,two;';
    expect(used('<p class="a">', css)).toBe('@layer l{:where([data-x]){.a{top:0;}}}@supports (top:0){.a{&:hover{top:3px;}}}@layer one,two;');
  });

  test('a string, a comment or an address with a brace or a semicolon in it breaks nothing', () => {
    const css = '/* .z{ */.a{content:"};/*";background:url(data:image/svg+xml;x={y})}/* } */.a{top:0}';
    expect(used('<p class="a">', css)).toBe('.a{content:"};/*";background:url(data:image/svg+xml;x={y});}.a{top:0;}');
  });

  test('settings, registered settings and animations nothing reads go, however they are reached', () => {
    const css = ':root{--one:var(--two);--two:1px;--three:2px;--drawn:3px;--go:spin 1s;--ir-release:"1"}@property --one{syntax:"*";inherits:false}@property --three{syntax:"*";inherits:false}@keyframes spin{to{rotate:1turn}}@keyframes other{to{top:0}}.a{top:var(--one);animation:var(--go)}';
    expect(used('<p class="a" style="left:var(--drawn)">', css)).toBe(':root{--one:var(--two);--two:1px;--drawn:3px;--go:spin 1s;}@property --one{syntax:"*";inherits:false;}@keyframes spin{to{rotate:1turn;}}.a{top:var(--one);animation:var(--go);}');
  });

  test('an animation named only in an element\'s own style stays', () => {
    expect(used('<p style="animation-name: go">', '@keyframes go{to{top:0}}@keyframes stop{to{top:0}}')).toBe('@keyframes go{to{top:0;}}');
  });

  test('with a brand named, the others go, unless a part of the page is in one', () => {
    const css = ':root,[data-brand="a"]{--x:1}[data-brand="b"]{--x:2}[data-brand="c"]{--x:3}:host([data-brand="a"]){--x:4}.a{top:var(--x)}';
    expect(used('<p class="a"><i data-brand="c">', css, 'a')).toBe(':root,[data-brand="a"]{--x:1;}[data-brand="c"]{--x:3;}.a{top:var(--x);}');
    expect(used('<p class="a">', css)).toContain('[data-brand="b"]');
  });

  test('attributes are read however the HTML writes them, and settings wherever the page reads them', () => {
    for (const html of ['<p class=a>', '<p class = "a">', '<P CLASS="a">', '<p id="x"class="a">']) expect(used(html, '.a{top:0}.z{top:1px}')).toBe('.a{top:0;}');
    for (const html of ['<path fill="var(--x)">', '<style>p{color:var(--x)}</style>', '<p style="color:var( --x)">']) expect(used(html, ':root{--x:red;--y:red}')).toBe(':root{--x:red;}');
  });

  test('a layer keeps its place when its first rules go', () => {
    expect(used('<p class="x">', '@layer base{.z{top:0}}@layer over{.x{top:1px}}@layer base{p{top:2px}}')).toBe('@layer base;@layer over{.x{top:1px;}}@layer base{p{top:2px;}}');
  });

  test('taking a comment out joins no two values, and one inside an address is part of it', () => {
    expect(used('<p class="a">', '.a{margin:1px/**/2px;top:0/* x */}.a/**/.b{top:0}.a{background:url(https://x.y/a/*b.png)}.a{left:0}')).toBe('.a{margin:1px/**/2px;top:0;}.a{background:url(https://x.y/a/*b.png);}.a{left:0;}');
  });

  test('an address still points where the sheet meant', () => {
    const css = '@import "more.css";.a{background:url(img/x.png),url("../y.png"),url(\'/z.png\');mask:url(#m);cursor:url(data:image/png;base64,AA==);content:"url(k)"}';
    const at = (href: string): string => firstStyles({ html: '<p class="a">', sheets: [{ href, css }] }).css;
    expect(at('/s/one.css?v=1/2')).toBe('@import "/s/more.css";.a{background:url(/s/img/x.png),url("/s/../y.png"),url(\'/z.png\');mask:url(#m);cursor:url(data:image/png;base64,AA==);content:"url(k)";}');
    expect(at('https://cdn.example/s/one.css')).toContain("url(https://cdn.example/s/img/x.png),url(\"https://cdn.example/s/../y.png\"),url('https://cdn.example/z.png')");
  });

  test("a link's own attributes are kept, and its media holds for the first styles too", () => {
    const { css, tags } = firstStyles({ html: '<p class="a">', sheets: [{ href: '/a.css', css: '.a{top:0}', attributes: { media: '(width > 9px)', 'data-ir-stylesheet': '' } }] });
    expect(css).toBe('@media (width > 9px){.a{top:0;}}');
    expect(tags).toContain('<link rel="stylesheet" href="/a.css" media="&#40;'.replace('&#40;', '(') + 'width &#62; 9px)" data-ir-stylesheet="">');
  });

  test('neither the styles nor the addresses can end their own element, and a nonce is on both', () => {
    const { tags } = firstStyles({ html: '<p class="a">', sheets: [{ href: '/a.css?"</script>', css: '.a{content:"</style>"}' }], nonce: 'n1' });
    expect(tags.match(/<\/style>/g)).toHaveLength(1);
    expect(tags.match(/<\/script>/g)).toHaveLength(1);
    expect(tags.match(/ nonce="n1"/g)).toHaveLength(3);
  });
});

const definition = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));
let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let pages: Record<string, string> = {};
let sheets: { href: string; css: string }[] = [];
/** How long each whole sheet is held back, and which are not there. */
const slow = { held: undefined as Promise<void> | undefined, missing: new Set<string>() };

beforeAll(async () => {
  const out = mkdtempSync(join(tmpdir(), 'first-styles-'));
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'first-styles.dom.ts'), join(out, 'pages.json')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  // The pictures are not on this server, and one that has failed is taller than one still waited for. A page's load waits for
  // every picture that is not lazy, so with none lazy both copies are compared at the same moment.
  const drawn = readFileSync(join(out, 'pages.json'), 'utf8');
  rmSync(out, { recursive: true, force: true });
  pages = JSON.parse(drawn.replaceAll(' loading=\\"lazy\\"', '')) as Record<string, string>;
  sheets = [
    { href: '/atoms.css', css: await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder))) },
    { href: '/brand.css', css: brandStylesheet(definition) },
  ];
  server = Bun.serve({
    port: 0,
    fetch: async request => {
      const { pathname, searchParams } = new URL(request.url);
      const sheet = sheets.find(one => one.href === pathname);
      if (sheet !== undefined) {
        await slow.held;
        return slow.missing.has(pathname) ? new Response('', { status: 404 }) : new Response(sheet.css, { headers: { 'content-type': 'text/css' } });
      }
      const html = pages[pathname.slice(1)];
      if (html === undefined) return new Response('', { status: 404 });
      const brand = searchParams.get('brand') ?? 'a';
      const nonce = searchParams.get('nonce') ?? undefined;
      const first = firstStyles({ html, sheets, brand, ...(nonce === undefined ? {} : { nonce }) });
      const how = searchParams.get('how');
      const head = how === 'whole' ? sheets.map(one => `<link rel="stylesheet" href="${one.href}">`).join('') : how === 'first' ? `<style data-ir-first>${first.css}</style>` : first.tags;
      return new Response(`<!doctype html><html lang="en" data-brand="${brand}"><head><meta charset="utf-8"><title>x</title>${head}</head><body>${html}</body></html>`, { headers: { 'content-type': 'text/html', ...(nonce === undefined ? {} : { 'content-security-policy': `style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'` }) } });
    },
  });
  browser = await chromium.launch();
}, 120_000);
afterAll(async () => {
  await browser?.close();
  server?.stop(true);
});

const at = (page: string, how: string, brand = 'a'): string => `http://localhost:${server.port}/${page}?how=${how}&brand=${brand}`;

/** Every element's whole look, and that of what it draws before and after itself. */
const looks = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const out: string[] = [];
    // Two pages are never at the same moment of an animation, so each is held at its start.
    for (const animation of document.getAnimations()) {
      animation.pause();
      if (animation.timeline instanceof DocumentTimeline) animation.currentTime = 0;
    }
    for (const element of document.querySelectorAll('body, body *')) {
      for (const part of [null, '::before', '::after'] as const) {
        const style = getComputedStyle(element, part);
        if (part !== null && style.content === 'none') continue;
        let look = `${element.localName}${part ?? ''} `;
        for (const name of Array.from(style)) if (!name.startsWith('--')) look += `${name}:${style.getPropertyValue(name)};`;
        out.push(look);
      }
    }
    return out;
  });

describe('in a browser', () => {
  test('every page of the sample looks the same with its first styles as with the whole sheets', async () => {
    const shown = await Promise.all(
      Object.keys(pages).map(async (name, index) => {
        // Each page at one phone or wide size, in one of the brands and one of the reader's schemes, so that all are met.
        const context = await browser.newContext({ viewport: index % 2 === 0 ? { width: 390, height: 844 } : { width: 1280, height: 900 }, colorScheme: index % 3 === 0 ? 'dark' : 'light', reducedMotion: 'reduce' });
        const brand = ['a', 'b', 'c'][index % 3];
        const [whole, first] = [await context.newPage(), await context.newPage()];
        await Promise.all([whole.goto(at(name, 'whole', brand)), first.goto(at(name, 'first', brand))]);
        const [expected, seen] = await Promise.all([looks(whole), looks(first)]);
        await context.close();
        return { name, elements: expected.length, differ: expected.filter((look, one) => look !== seen[one]).length + Math.abs(expected.length - seen.length) };
      }),
    );
    expect(shown.length).toBeGreaterThan(5);
    for (const { name, elements, differ } of shown) {
      expect(elements).toBeGreaterThan(20);
      expect(`${name}: ${differ}`).toBe(`${name}: 0`);
    }
  }, 60_000);

  test.each([
    ['atoms-page', 'light'],
    ['atoms-page', 'dark'],
    ['team-page', 'light'],
    ['team-page', 'dark'],
  ] as const)('the first paint of %s in the %s scheme is the same with its first styles', async (name, colorScheme) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme, reducedMotion: 'reduce' });
    const [whole, first] = [await context.newPage(), await context.newPage()];
    await Promise.all([whole.goto(at(name, 'whole')), first.goto(at(name, 'first'))]);
    const [expected, seen] = await Promise.all([looks(whole), looks(first)]);
    await context.close();
    expect(seen.length).toBe(expected.length);
    expect(expected.findIndex((look, one) => look !== seen[one])).toBe(-1);
  }, 60_000);

  test('the page is painted while the whole sheets are on the way, and they then take over in the same place', async () => {
    let send = (): void => undefined;
    slow.held = new Promise(done => (send = done));
    const page = await browser.newPage();
    await page.goto(at('home-page', 'tags'), { waitUntil: 'commit' });
    await page.waitForFunction(() => performance.getEntriesByName('first-contentful-paint').length > 0);
    const state = () => page.evaluate(() => ({ first: document.querySelectorAll('style[data-ir-first]').length, waiting: document.querySelectorAll('link[data-ir-whole]').length, media: Array.from(document.querySelectorAll('head > link'), link => `${new URL((link as HTMLLinkElement).href).pathname} ${(link as HTMLLinkElement).media}`) }));
    expect(await state()).toEqual({ first: 1, waiting: 2, media: ['/atoms.css print', '/brand.css print'] });
    send();
    slow.held = undefined;
    await page.waitForFunction(() => document.querySelector('style[data-ir-first]') === null);
    expect(await state()).toEqual({ first: 0, waiting: 0, media: ['/atoms.css all', '/brand.css all'] });
    await page.close();
  }, 30_000);

  test('a policy that allows styles by a nonce alone lets the whole sheets in', async () => {
    const page = await browser.newPage();
    await page.goto(`${at('home-page', 'tags')}&nonce=n1`);
    await page.waitForFunction(() => document.querySelector('style[data-ir-first]') === null);
    expect(await page.evaluate(() => document.styleSheets.length)).toBe(2);
    await page.close();
  }, 30_000);

  test('when a sheet does not come, the first styles stay and win', async () => {
    slow.missing.add('/brand.css');
    const page = await browser.newPage();
    await page.goto(at('home-page', 'tags'));
    await page.waitForFunction(() => document.querySelector('link[data-ir-whole]') === null);
    // After the sheets that did come, so what the missing one would have said still holds.
    expect(await page.evaluate(() => document.querySelector('style[data-ir-first]')?.previousElementSibling?.getAttribute('href'))).toBe('/brand.css');
    slow.missing.clear();
    await page.close();
  }, 30_000);

  test('without scripts, the whole sheets are linked as ever', async () => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    const asked: string[] = [];
    page.on('request', request => void asked.push(new URL(request.url()).pathname));
    await page.goto(at('home-page', 'tags'));
    expect(asked).toEqual(expect.arrayContaining(['/atoms.css', '/brand.css']));
    await context.close();
  }, 30_000);
});

test('the first styles of a page of the sample are a small part of the whole', () => {
  const size = (text: string): number => gzipSync(text).length;
  const whole = sheets.reduce((all, one) => all + size(one.css), 0);
  const first = size(firstStyles({ html: pages['pricing-page'] ?? '', sheets, brand: 'a' }).css);
  console.log(`first styles, gzipped bytes: ${whole} -> ${first}`);
  expect(first).toBeLessThan(18 * 1024);
});
