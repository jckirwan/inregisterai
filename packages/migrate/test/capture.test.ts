import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { check } from '../../check/src/index.ts';
import { loadDefinition } from '../../definition/src/index.ts';
import { libraryFiles } from '../../release/src/library.ts';
import { unmatchedValues, writeBrandDraft } from '../src/capture/brand-draft.ts';
import { changes, routeSlug } from '../src/capture/browser.ts';
import { captureArgs } from '../src/capture/cli.ts';
import type { StyleUse } from '../src/capture/page.ts';
import { runCapture } from '../src/capture/run.ts';
import type { CaptureResult } from '../src/capture/run.ts';
import { addUp, buildStyles, colourScale, hex, isNeutral, spaceUnit, typeScale } from '../src/capture/styles.ts';
import type { StylesFile } from '../src/capture/styles.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const SITE = join(import.meta.dir, 'fixtures', 'capture');
const FONT = join(ROOT, 'node_modules', '@fontsource-variable', 'figtree', 'files', 'figtree-latin-wght-normal.woff2');
const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});
function temp(): string {
  const folder = mkdtempSync(join(tmpdir(), 'capture-'));
  made.push(folder);
  return folder;
}

/** One style value as the page reports it. */
const use = (property: string, value: string, kind: string, count = 1, chars?: number): StyleUse => ({
  property,
  value,
  count,
  in: { [kind]: count },
  ...(chars === undefined ? {} : { chars: { [kind]: chars } }),
  examples: [`${kind}.example`],
});

/** A small site's styles, as a capture would read them. */
function siteStyles(extra: StyleUse[] = []): StylesFile {
  const page: StyleUse[] = [
    use('background', 'rgb(255, 255, 255)', 'page'),
    use('text', 'rgb(17, 17, 17)', 'text', 40, 4000),
    use('text', 'rgb(17, 17, 17)', 'h2', 4, 80),
    use('text', 'rgb(102, 102, 102)', 'text', 10, 600),
    use('text', 'rgb(0, 80, 200)', 'link', 12, 200),
    use('background', 'rgb(0, 80, 200)', 'button', 3),
    use('text', 'rgb(255, 255, 255)', 'button', 3, 30),
    use('border', 'rgb(221, 221, 221)', 'text', 8),
    use('font-family', 'Body Face, system-ui, sans-serif', 'text', 50, 4600),
    use('font-family', 'Body Face, system-ui, sans-serif', 'h2', 4, 80),
    use('font-size', '16px', 'text', 40, 4000),
    use('font-size', '14px', 'text', 10, 600),
    use('font-size', '32px', 'h2', 4, 80),
    use('font-size', '48px', 'h1', 1, 20),
    use('font-weight', '400', 'text', 50, 4600),
    use('font-weight', '700', 'h2', 4, 80),
    use('line-height', '1.5', 'text', 50, 4600),
    use('line-height', '1.2', 'h2', 4, 80),
    use('letter-spacing', '0em', 'text', 50, 4600),
    use('text-transform', 'none', 'text', 50, 4600),
    use('padding', '8px', 'button', 6),
    use('padding', '16px', 'text', 20),
    use('padding', '24px', 'text', 10),
    use('gap', '32px', 'text', 4),
    use('margin', '13px', 'text', 1),
    use('radius', '4px', 'button', 3),
    use('max-width', '960px', 'text', 2),
    ...extra,
  ];
  return buildStyles({ url: 'http://localhost/', routes: ['/'], widths: [1024], pages: [page], states: [] });
}

describe('adding up the styles and grouping them into scales', () => {
  test('one colour read on two pages, written two ways, is one value with both counts', () => {
    const all = addUp([[use('text', 'rgb(255, 0, 0)', 'text', 2)], [use('text', 'rgba(255, 0, 0, 1)', 'link', 3)]]);
    expect(all.get('text')).toEqual([{ value: '#ff0000', count: 5, in: { text: 2, link: 3 }, examples: ['text.example', 'link.example'] }]);
  });
  test('a see-through colour keeps its alpha', () => {
    expect(hex('rgba(0, 0, 0, 0.5)')).toBe('#00000080');
  });
  test('colours the browser reports as lab(), lch() or color(srgb) are read, so a mixed grey is a grey', () => {
    expect(hex('lch(54.29 106.84 40.85)')).toBe('#ff0000');
    expect(hex('lab(100 0 0)')).toBe('#ffffff');
    expect(hex('color(srgb 0 0 1 / 0.5)')).toBe('#0000ff80');
    expect(isNeutral('lab(48.496 0 0)')).toBe(true);
  });
  test('space is grouped on the unit most of it is a whole number of, and the rest is off the scale', () => {
    expect(spaceUnit([{ px: 8, count: 6 }, { px: 16, count: 20 }, { px: 24, count: 10 }, { px: 13, count: 1 }])).toBe(8);
    expect(spaceUnit([{ px: 5, count: 6 }, { px: 7, count: 6 }])).toBeNull();
    const styles = siteStyles();
    expect(styles.space.scale.unit).toBe(8);
    expect(styles.space.scale.steps.map(s => s.px)).toEqual([8, 16, 24, 32]);
    expect(styles.space.scale.offScale).toEqual([{ px: 13, count: 1 }]);
  });
  test('the type scale is based on the size most running text is read in', () => {
    const scale = typeScale(addUp([[use('font-size', '14px', 'text', 30, 300), use('font-size', '16px', 'text', 10, 3000), use('font-size', '32px', 'h2', 2, 40)]]).get('font-size') ?? []);
    expect(scale.base).toBe(16);
    expect(scale.steps.map(s => [s.px, s.ratio])).toEqual([
      [14, 0.875],
      [16, 1],
      [32, 2],
    ]);
  });
  test('colours are grouped into neutrals from dark to light, and hues', () => {
    const scale = colourScale(addUp([[use('text', '#111111', 'text'), use('background', '#ffffff', 'page'), use('text', '#0050c8', 'link'), use('background', '#d03030', 'button')]]).get('text') ?? []);
    expect(scale.neutrals.map(n => n.value)).toEqual(['#111111']);
    expect(scale.hues.map(h => h.hue)).toEqual(['blue']);
    const all = siteStyles().colours.scale;
    expect(all.neutrals.map(n => n.value)).toEqual(['#111111', '#666666', '#dddddd', '#ffffff']);
    expect(all.hues).toEqual([{ hue: 'blue', steps: [{ value: '#0050c8', count: 15, lightness: 39 }] }]);
  });
});

describe('a brand draft built from the scales', () => {
  test('passes the check, with each setting saying where it came from', () => {
    const draft = writeBrandDraft({ out: join(temp(), 'brand'), styles: siteStyles(), fontsLoaded: new Set(['Body Face']) });
    expect(draft.problems.filter(p => p.severity === 'error')).toEqual([]);
    expect(check(loadDefinition(draft.out)).filter(p => p.severity === 'error')).toEqual([]);
    const value = (name: string): string | undefined => draft.settings.find(s => s.name === name)?.value;
    expect(value('--color-surface')).toBe('#ffffff');
    expect(value('--color-text')).toBe('#111111');
    expect(value('--color-muted')).toBe('#666666');
    expect(value('--color-action')).toBe('#0050c8');
    expect(value('--button-surface')).toBe('#0050c8');
    expect(value('--text-body')).toBe('16px');
    expect(value('--text-small')).toBe('14px');
    expect(value('--heading-size')).toBe('32px');
    expect(value('--display-size')).toBe('48px');
    expect(value('--space-1')).toBe('8px');
    expect(value('--space-2')).toBe('16px');
    expect(value('--radius-control')).toBe('4px');
    expect(draft.settings.find(s => s.name === '--color-text')?.how).toBe('measured');
    // A setting the base brand drew in its action colour now follows the site's.
    expect(draft.settings.find(s => s.name === '--pick-line')).toMatchObject({ how: 'follows', value: 'var(--color-action)' });
    // A font the site loads is registered by family with no files.
    expect(JSON.parse(readFileSync(join(draft.out, 'assets', 'body-face.json'), 'utf8'))).toMatchObject({ family: 'Body Face', loaded: 'site', kind: 'font' });
    expect(readFileSync(join(draft.out, 'brands', 'draft.css'), 'utf8')).toContain('--color-action: #0050c8;');
  });

  test('a value with no setting is listed, never typed into the brand', () => {
    const draft = writeBrandDraft({ out: join(temp(), 'brand'), styles: siteStyles([use('background', '#ff00aa', 'text')]), fontsLoaded: new Set() });
    const css = readFileSync(join(draft.out, 'brands', 'draft.css'), 'utf8');
    expect(css).not.toContain('#ff00aa');
    expect(draft.unmatched).toContainEqual({ category: 'colour', value: '#ff00aa', count: 1, examples: ['text.example'] });
    expect(draft.unmatched).toContainEqual({ category: 'max width', value: '960px', count: 2, examples: ['text.example'] });
    expect(draft.unmatched).toContainEqual({ category: 'space', value: '13px', count: 1, examples: ['text.example'] });
    expect(draft.unmatched.find(u => u.value === '#111111')).toBeUndefined();
  });

  test('a measured value the check refuses is taken back and listed with the reason', () => {
    // Body text of 11px is under the 14px floor.
    const styles = buildStyles({ url: 'http://localhost/', routes: ['/'], widths: [1024], pages: [[use('background', '#ffffff', 'page'), use('text', '#111111', 'text', 9, 900), use('font-size', '11px', 'text', 9, 900)]], states: [] });
    const draft = writeBrandDraft({ out: join(temp(), 'brand'), styles, fontsLoaded: new Set() });
    expect(draft.problems.filter(p => p.severity === 'error')).toEqual([]);
    expect(draft.reverted.map(r => [r.name, r.value])).toContainEqual(['--text-body', '11px']);
    expect(draft.settings.find(s => s.name === '--text-body')).toBeUndefined();
    expect(draft.unmatched).toContainEqual(expect.objectContaining({ category: 'font size', value: '11px' }));
  });

  test('a dark site starts from a dark base brand', () => {
    const styles = buildStyles({ url: 'http://localhost/', routes: ['/'], widths: [1024], pages: [[use('background', '#101014', 'page'), use('text', '#f2f2f2', 'text', 9, 900)]], states: [] });
    const draft = writeBrandDraft({ out: join(temp(), 'brand'), styles, fontsLoaded: new Set() });
    expect(draft.baseBrand).toBe('c');
    expect(draft.settings.find(s => s.name === '--color-scheme')?.value).toBe('dark');
    expect(draft.problems.filter(p => p.severity === 'error')).toEqual([]);
  });

  test('built on a released library, it passes the check against the library\'s settings and floors', () => {
    const folder = temp();
    const styles = readFileSync(join(ROOT, 'packages', 'web', 'src', 'styles.css'), 'utf8');
    for (const file of libraryFiles(loadDefinition(join(ROOT, 'definition')), styles)) {
      mkdirSync(dirname(join(folder, 'release', file.path)), { recursive: true });
      writeFileSync(join(folder, 'release', file.path), String(file.content));
    }
    const draft = writeBrandDraft({ out: join(folder, 'brand'), styles: siteStyles(), fontsLoaded: new Set(['Body Face']), libraryRelease: join(folder, 'release') });
    expect(draft.library).toBe(join(folder, 'release', 'library'));
    expect(existsSync(join(draft.out, 'brands', 'floors.json'))).toBe(false);
    expect(draft.problems.filter(p => p.severity === 'error')).toEqual([]);
    expect(JSON.parse(readFileSync(join(draft.out, 'inregister.json'), 'utf8')).library).toBe('../release/library');
  });

  test('values are matched to settings by what they are, not how they are written', () => {
    const styles = siteStyles();
    const resolved = new Map([
      ['--color-text', '#111'],
      ['--space-1', '0.5rem'],
      ['--font-body', '"Body Face", sans-serif'],
    ]);
    const left = unmatchedValues(styles, resolved);
    expect(left.find(u => u.value === '#111111')).toBeUndefined();
    expect(left.find(u => u.category === 'space' && u.value === '8px')).toBeUndefined();
    expect(left.find(u => u.category === 'font family')).toBeUndefined();
  });
});

describe('the command line and small parts', () => {
  test('routes and widths take every value up to the next flag, and widths may be split by commas', () => {
    expect(captureArgs(['http://localhost:3000', '--routes', '/', 'about', '--widths', '390,1440', '768', '--out', 'here'])).toEqual({
      url: 'http://localhost:3000',
      routes: ['/', '/about'],
      widths: [390, 1440, 768],
      one: new Map([['--out', 'here']]),
    });
    expect(captureArgs(['http://x', '--widths', 'wide']).bad).toContain('whole number');
    expect(captureArgs(['http://x', '--routes', '--out', 'y']).bad).toBe('--routes needs at least one value.');
  });
  test('screenshots are named by route and width, the same on every run', () => {
    expect(routeSlug('/')).toBe('home');
    expect(routeSlug('/about/team/')).toBe('about--team');
    expect(routeSlug('/search?q=1')).toBe('search');
  });
  test('a hover change nobody can see is left out', () => {
    const rest = { color: 'red', 'outline-style': 'none', 'outline-color': 'red', 'border-top-width': '0px', 'border-top-color': 'red', 'text-decoration-line': 'none', 'text-decoration-color': 'red' };
    const over = { ...rest, color: 'blue', 'outline-color': 'blue', 'border-top-color': 'blue', 'text-decoration-color': 'blue' };
    expect(changes(rest, over)).toEqual({ color: ['red', 'blue'] });
  });
});

describe('a capture of a running site', () => {
  let server: ReturnType<typeof Bun.serve> | undefined;
  let result: CaptureResult;
  let out: string;
  beforeAll(async () => {
    server = Bun.serve({
      port: 0,
      fetch(request) {
        const path = new URL(request.url).pathname;
        if (path === '/font.woff2') return new Response(Bun.file(FONT), { headers: { 'content-type': 'font/woff2' } });
        if (path === '/site.css') return new Response(Bun.file(join(SITE, 'site.css')), { headers: { 'content-type': 'text/css' } });
        if (path === '/about') return new Response(Bun.file(join(SITE, 'about.html')), { headers: { 'content-type': 'text/html' } });
        if (path === '/') return new Response(Bun.file(join(SITE, 'index.html')), { headers: { 'content-type': 'text/html' } });
        return new Response('Not here', { status: 404 });
      },
    });
    out = join(temp(), 'capture');
    result = await runCapture({ url: `http://localhost:${server.port}`, routes: ['/', '/about'], widths: [1024], out });
  }, 120000);
  afterAll(() => {
    server?.stop(true);
  });

  test('finds the sections in order, with their landmarks', () => {
    const home = result.sections.routes[0]?.widths[0]?.sections ?? [];
    expect(home.map(s => [s.tag, s.role ?? 'band', s.inside ?? ''])).toEqual([
      ['header', 'banner', ''],
      ['section', 'band', 'main'],
      ['section', 'region', 'main'],
      ['section', 'band', 'main'],
      ['footer', 'contentinfo', ''],
    ]);
    expect(home[2]?.name).toBe('Features');
    expect(home[1]?.headings).toEqual([{ level: 1, text: 'A plain page for measuring' }]);
    expect(home[1]?.links).toEqual([{ text: 'Start here', href: '/start' }]);
    expect(home[3]?.controls).toEqual([
      { kind: 'input:text', label: 'Email' },
      { kind: 'button', label: 'Join' },
    ]);
    const ys = home.map(s => s.box.y);
    expect([...ys].sort((a, b) => a - b)).toEqual(ys);
    const about = result.sections.routes[1]?.widths[0]?.sections ?? [];
    expect(about.map(s => s.role)).toEqual(['banner', 'main', 'contentinfo']);
  });

  test('finds repeated items as one pattern with a count', () => {
    const home = result.sections.routes[0]?.widths[0]?.sections ?? [];
    expect(home[0]?.repeated.map(r => [r.shape, r.count])).toEqual([['li(a)', 4]]);
    expect(home[2]?.repeated.map(r => [r.shape, r.count])).toEqual([['article(h3,p,a)', 3]]);
    expect(home[2]?.repeated[0]?.sample).toStartWith('First');
  });

  test('collects every style value in use, with counts and examples', () => {
    const s = result.styles;
    expect(s.colours.text.find(v => v.value === '#1f2328')?.in.text).toBeGreaterThan(0);
    expect(s.colours.background.find(v => v.value === '#0b5fff')?.in.button).toBe(2);
    expect(s.colours.background.find(v => v.value === '#ff00aa')).toMatchObject({ count: 1, examples: ['main > section.quotes > div.wrap > p.odd'] });
    expect(s.type.scale.base).toBe(16);
    expect(s.space.scale.unit).toBe(8);
    expect(s.radius.values.map(v => v.value).sort()).toEqual(['6px', '8px']);
    expect(s.maxWidths.map(v => v.value)).toContain('1100px');
    expect(s.type.families[0]?.value).toBe('"Fixture Sans", system-ui, sans-serif');
  });

  test('records how links, buttons and cards change on hover and focus', () => {
    const button = result.styles.states.find(s => s.kind === 'button' && s.selector.endsWith('button.button'));
    expect(button?.hover['background-color']).toEqual(['rgb(11, 95, 255)', 'rgb(0, 71, 204)']);
    expect(button?.focus?.['outline-style']).toEqual(['none', 'solid']);
    const card = result.styles.states.find(s => s.kind === 'card');
    expect(card?.hover.transform).toEqual(['none', 'matrix(1, 0, 0, 1, 0, -4)']);
    expect(result.styles.states.some(s => s.kind === 'link' && s.hover.color !== undefined)).toBe(true);
  });

  test('writes a brand draft that passes the check, and lists what it could not fit', () => {
    expect(result.brand.problems.filter(p => p.severity === 'error')).toEqual([]);
    const value = (name: string): string | undefined => result.brand.settings.find(s => s.name === name)?.value;
    expect(value('--color-action')).toBe('#0b5fff');
    expect(value('--color-action-hover')).toBe('#0047cc');
    expect(value('--card-hover-lift')).toBe('4px');
    expect(value('--radius-card')).toBe('8px');
    expect(result.brand.fonts).toEqual([{ name: 'fixture-sans', family: 'Fixture Sans', fallback: 'sans', loadedBySite: true }]);
    // The field edge is too pale to see on the field, so the check refused it.
    expect(result.brand.reverted.map(r => r.name)).toContain('--field-line');
    const report = readFileSync(join(out, 'capture.md'), 'utf8');
    for (const listed of ['`#ff00aa`', '`#9ca3af`', '`1100px`', '`18px`']) expect(report).toContain(listed);
    expect(report).toContain('The check passes it: 0 errors');
  });

  test('writes the files and a full-page screenshot per route and width', () => {
    for (const file of ['sections.json', 'styles.json', 'capture.md', 'screens/home-1024.png', 'screens/about-1024.png', 'brand/inregister.json', 'brand/brands/draft.css']) expect(existsSync(join(out, file))).toBe(true);
    const png = readFileSync(join(out, 'screens', 'home-1024.png'));
    expect(png.readUInt32BE(16)).toBe(1024);
    expect(png.readUInt32BE(20)).toBe(result.sections.routes[0]?.widths[0]?.height ?? 0);
    expect(JSON.parse(readFileSync(join(out, 'sections.json'), 'utf8')).routes[0].widths[0].screenshot).toBe('screens/home-1024.png');
  });
});
