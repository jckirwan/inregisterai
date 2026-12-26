import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import '../../../tools/browser/product-code.ts';
import { check } from '../../check/src/index.ts';
import { loadDefinition } from '../../definition/src/index.ts';
import { libraryFiles } from '../../release/src/library.ts';
import { writeBrandDraft } from '../src/capture/brand-draft.ts';
import { changes, routeSlug } from '../src/capture/browser.ts';
import { captureArgs } from '../src/capture/cli.ts';
import type { ButtonSeen, ControlSeen, StyleUse } from '../src/capture/page.ts';
import { classifyButtons } from '../src/capture/buttons.ts';
import { sectionMap } from '../src/capture/map.ts';
import type { Section } from '../src/capture/page.ts';
import { runCapture } from '../src/capture/run.ts';
import type { CaptureResult } from '../src/capture/run.ts';
import { clusterValues, planSteps } from '../src/capture/steps.ts';
import { SUMMARY_LINES } from '../src/capture/summary.ts';
import { sharedList } from '../../generate/src/web.ts';
import { addUp, buildStyles, colourScale, hex, isNeutral, spaceUnit, typeScale } from '../src/capture/styles.ts';
import type { Placed, StylesFile, Value } from '../src/capture/styles.ts';
import { tapSize } from '../src/capture/tap.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const SITE = join(import.meta.dir, 'fixtures', 'capture');
const FONT = join(ROOT, 'node_modules', '@fontsource-variable', 'figtree', 'files', 'figtree-latin-wght-normal.woff2');
/** Read once and sent from memory, so a test server never waits on the disk while the browser waits on the font. */
const FONT_BYTES = readFileSync(FONT);
/** One fixture site for every capture in this file, started when first asked for and stopped once at the end. */
let site: ReturnType<typeof Bun.serve> | undefined;
function siteAddress(): string {
  site ??= Bun.serve({
    port: 0,
    fetch(request) {
      const path = new URL(request.url).pathname;
      if (path === '/font.woff2') return new Response(FONT_BYTES, { headers: { 'content-type': 'font/woff2' } });
      if (path === '/site.css') return new Response(Bun.file(join(SITE, 'site.css')), { headers: { 'content-type': 'text/css' } });
      if (path === '/') return new Response(Bun.file(join(SITE, 'index.html')), { headers: { 'content-type': 'text/html' } });
      if (path === '/about') return new Response(Bun.file(join(SITE, 'about.html')), { headers: { 'content-type': 'text/html' } });
      if (path === '/buttons') return new Response(Bun.file(join(SITE, 'buttons.html')), { headers: { 'content-type': 'text/html' } });
      if (path === '/pills') return new Response(Bun.file(join(SITE, 'pills.html')), { headers: { 'content-type': 'text/html' } });
      return new Response('Not here', { status: 404 });
    },
  });
  return `http://localhost:${site.port}`;
}
/**
 * One capture of the fixture site for the whole file: every route at once, in one browser. Two browser launches in one
 * test process stalled now and then, so the file launches one.
 */
let once: Promise<{ result: CaptureResult; out: string }> | undefined;
function captureFixture(): Promise<{ result: CaptureResult; out: string }> {
  once ??= (async () => {
    const out = join(temp(), 'capture');
    return { result: await runCapture({ url: siteAddress(), routes: ['/', '/about', '/buttons'], widths: [1024], out }), out };
  })();
  return once;
}
const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
  site?.stop();
});
function temp(): string {
  const folder = mkdtempSync(join(tmpdir(), 'capture-'));
  made.push(folder);
  return folder;
}

/** A released library written to a temporary folder, as `bun run release` would write it. Returns the release folder. */
function releaseFolder(): string {
  const folder = temp();
  const styles = readFileSync(join(ROOT, 'packages', 'web', 'src', 'styles.css'), 'utf8');
  for (const file of libraryFiles(loadDefinition(join(ROOT, 'definition')), styles)) {
    mkdirSync(dirname(join(folder, 'release', file.path)), { recursive: true });
    writeFileSync(join(folder, 'release', file.path), String(file.content));
  }
  return join(folder, 'release');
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
    // Space steps keep the block defaults: the site's lengths are steps of their own.
    expect(draft.settings.filter(s => /^--space-\d+$/.test(s.name))).toEqual([]);
    expect(loadDefinition(draft.out).brands.draft?.['--space-4']).toBe(loadDefinition(join(ROOT, 'definition')).optionalSettings['--space-4']?.default);
    expect(value('--radius-control')).toBe('4px');
    expect(draft.settings.find(s => s.name === '--color-text')?.how).toBe('measured');
    // A setting the base brand drew in its action colour now follows the site's.
    expect(draft.settings.find(s => s.name === '--pick-line')).toMatchObject({ how: 'follows', value: 'var(--color-action)' });
    // A font the site loads is registered by family with no files.
    expect(JSON.parse(readFileSync(join(draft.out, 'assets', 'body-face.json'), 'utf8'))).toMatchObject({ family: 'Body Face', loaded: 'site', kind: 'font' });
    expect(readFileSync(join(draft.out, 'brands', 'draft.css'), 'utf8')).toContain('--color-action: #0050c8;');
  });

  test('a value that fits no scale is a gap with the nearest setting, never typed into the brand', () => {
    const draft = writeBrandDraft({ out: join(temp(), 'brand'), styles: siteStyles([use('background', '#ff00aa', 'text')]), fontsLoaded: new Set() });
    const css = readFileSync(join(draft.out, 'brands', 'draft.css'), 'utf8');
    expect(css).not.toContain('#ff00aa');
    expect(draft.gaps).toContainEqual(expect.objectContaining({ category: 'colour', value: '#ff00aa', count: 1, examples: ['text.example'] }));
    expect(draft.gaps).toContainEqual(expect.objectContaining({ category: 'max width', value: '960px', count: 2 }));
    // 13px falls between space steps 2 and 3, so it is a step of its own placed between them, not a gap.
    expect(draft.gaps.find(g => g.category === 'space')).toBeUndefined();
    expect(draft.added).toContainEqual(expect.objectContaining({ scale: 'space', step: '2-5-plus', value: '13px', after: '2-5' }));
    expect(draft.gaps.find(g => g.value === '#111111')).toBeUndefined();
  });

  test('a measured value the check refuses is taken back and listed with the reason', () => {
    // Body text of 11px is under the 14px floor.
    const styles = buildStyles({ url: 'http://localhost/', routes: ['/'], widths: [1024], pages: [[use('background', '#ffffff', 'page'), use('text', '#111111', 'text', 9, 900), use('font-size', '11px', 'text', 9, 900)]], states: [] });
    const draft = writeBrandDraft({ out: join(temp(), 'brand'), styles, fontsLoaded: new Set() });
    expect(draft.problems.filter(p => p.severity === 'error')).toEqual([]);
    expect(draft.reverted.map(r => [r.name, r.value])).toContainEqual(['--text-body', '11px']);
    expect(draft.settings.find(s => s.name === '--text-body')).toBeUndefined();
    expect(draft.gaps).toContainEqual(expect.objectContaining({ category: 'font size', value: '11px' }));
  });

  test('a tap size under the compact step moves the compact step, so the density scale still grows and the draft passes', () => {
    // Every control is 24px tall, so the tap size, and the regular density step that follows it, is 24px. The compact
    // step defaults to 32px, above it, which the check refuses.
    const controls = Array.from({ length: 6 }, (_, i): Placed<ControlSeen> => ({ selector: `button.c${i}`, kind: 'button', type: 'button', height: 24, route: '/', width: 1024 }));
    const styles: StylesFile = { ...siteStyles(), controls };
    for (const libraryRelease of [undefined, releaseFolder()]) {
      const draft = writeBrandDraft({ out: join(temp(), 'brand'), styles, fontsLoaded: new Set(), ...(libraryRelease === undefined ? {} : { libraryRelease }) });
      expect(draft.settings.find(s => s.name === '--tap-min')?.value).toBe('24px');
      expect(draft.problems.filter(p => p.severity === 'error')).toEqual([]);
      expect(check(loadDefinition(draft.out)).filter(p => p.severity === 'error')).toEqual([]);
      expect(draft.ordered).toEqual([expect.objectContaining({ name: '--control-height-compact', scale: 'density', now: 'var(--control-height)', how: 'moved' })]);
      expect(draft.ordered[0]?.why).toContain('must not shrink');
      // The tap size the site measured is kept: the step the site did not set moved instead.
      expect(draft.settings.find(s => s.name === '--control-height')?.value).toBe('var(--tap-min)');
      expect(draft.reverted.map(r => r.name)).not.toContain('--control-height');
    }
  });

  test('a dark site starts from a dark base brand', () => {
    const styles = buildStyles({ url: 'http://localhost/', routes: ['/'], widths: [1024], pages: [[use('background', '#101014', 'page'), use('text', '#f2f2f2', 'text', 9, 900)]], states: [] });
    const draft = writeBrandDraft({ out: join(temp(), 'brand'), styles, fontsLoaded: new Set() });
    expect(draft.baseBrand).toBe('c');
    expect(draft.settings.find(s => s.name === '--color-scheme')?.value).toBe('dark');
    expect(draft.problems.filter(p => p.severity === 'error')).toEqual([]);
  });

  test('built on a released library, it passes the check against the library\'s settings and floors', () => {
    const folder = dirname(releaseFolder());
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
    const plan = planSteps({ styles, resolved, scales: loadDefinition(join(ROOT, 'definition')).scales, slot: () => 'fixed', mode: 'final' });
    expect(plan.gaps.find(g => g.value === '#111111')).toBeUndefined();
    expect(plan.gaps.find(g => g.category === 'space' && g.value === '8px')).toBeUndefined();
    expect(plan.gaps.find(g => g.category === 'font family')).toBeUndefined();
  });
});

/** Space lengths past eight steps, with two that are a pixel apart. */
const MORE_SPACE: StyleUse[] = [
  use('padding', '40px', 'text', 3),
  use('padding', '48px', 'text', 3),
  use('padding', '56px', 'text', 2),
  use('padding', '64px', 'text', 2),
  use('padding', '72px', 'text', 5),
  use('padding', '71px', 'card', 2),
  use('padding', '96px', 'text', 1),
];

describe('values become steps, not a list', () => {
  const value = (v: string, count: number): Value => ({ value: v, count, in: { text: count }, examples: [`p.v${v}`] });
  test('near values fold into one step, the most used of them, within the stated tolerance', () => {
    const clusters = clusterValues([value('71px', 2), value('72px', 5), value('100px', 1), value('103px', 1)], 'length');
    expect(clusters.map(c => [c.value, c.count, c.members.map(m => m.value)])).toEqual([
      ['72px', 7, ['72px', '71px']],
      ['100px', 1, ['100px']],
      ['103px', 1, ['103px']],
    ]);
    // Line heights within 0.02 are one step; letter spacing within 0.005em.
    expect(clusterValues([value('1.5', 9), value('1.51', 1), value('1.6', 2)], 'number').map(c => c.value)).toEqual(['1.5', '1.6']);
    expect(clusterValues([value('0.05em', 3), value('0.052em', 1)], 'em').map(c => c.value)).toEqual(['0.05em']);
  });

  test('each step is named and placed by its size, following the scale\'s naming', () => {
    const scales = {
      space: { purpose: '', steps: [0, 1, 2], reads: '--space-{step}', ramp: true },
      radius: { purpose: '', steps: ['none', 'control', 'card'], reads: '--radius-{step}' },
      size: { purpose: '', steps: ['small', 'body', 'title'], reads: '--text-{step}', ramp: true },
      leading: { purpose: '', steps: ['tight', 'normal', 'loose'], reads: '--leading-{step}', ramp: true, unit: 'number' as const },
    };
    const resolved = new Map([
      ['--space-0', '0'],
      ['--space-1', '4px'],
      ['--space-2', '8px'],
      ['--radius-none', '0'],
      ['--radius-control', '4px'],
      ['--radius-card', '8px'],
      ['--text-small', '12px'],
      ['--text-body', '16px'],
      ['--text-title', '20px'],
      ['--leading-tight', '1.2'],
      ['--leading-normal', '1.5'],
      ['--leading-loose', '1.75'],
    ]);
    const styles = buildStyles({
      url: 'http://localhost/',
      routes: ['/'],
      widths: [1024],
      states: [],
      pages: [
        [
          use('padding', '8px', 'text', 9),
          use('padding', '40px', 'text', 2),
          use('padding', '24px', 'text', 3),
          use('radius', '12px', 'card', 2),
          use('radius', '13px', 'card', 1),
          use('font-size', '18px', 'text', 4, 400),
          use('font-size', '28px', 'h2', 2, 40),
          use('line-height', '1.6', 'text', 3, 300),
        ],
      ],
    });
    const plan = planSteps({ styles, resolved, scales, slot: name => (name === '--leading-loose' ? 'free' : name.endsWith('-0') || name.endsWith('-none') ? 'fixed' : 'mine'), mode: 'propose' });
    const steps = plan.added.map(a => [a.scale, a.step, a.setting, a.value, a.how]);
    // Space is named by number above its top: 24px and 40px go above step 2, smallest first.
    expect(steps).toContainEqual(['space', 3, '--space-3', '24px', 'added']);
    expect(steps).toContainEqual(['space', 4, '--space-4', '40px', 'added']);
    // Above a named step, the step's name and plus, numbered up with the size.
    expect(steps).toContainEqual(['radius', 'card-plus', '--radius-card-plus', '12px', 'added']);
    expect(steps).toContainEqual(['radius', 'card-plus-2', '--radius-card-plus-2', '13px', 'added']);
    // Size takes a step in the middle, placed after the step under it: 18px after body, 28px after title.
    expect(plan.added.filter(a => a.scale === 'size').map(a => [a.step, a.value, a.after])).toEqual([
      ['body-plus', '18px', 'body'],
      ['title-plus', '28px', 'title'],
    ]);
    expect(plan.gaps.filter(g => g.category === 'font size')).toEqual([]);
    // A step the site gave no value takes one that fits between its neighbours.
    expect(steps).toContainEqual(['leading', 'loose', '--leading-loose', '1.6', 'filled']);
  });

  test('a step filled in this pass bounds the next value, and a fully round corner is the round step however it is written', () => {
    const scales = {
      size: { purpose: '', steps: ['body', 'display', 'figure'], reads: '--text-{step}', ramp: true },
      radius: { purpose: '', steps: ['control', 'round'], reads: '--radius-{step}' },
    };
    const resolved = new Map([
      ['--text-body', '16px'],
      ['--text-display', '40px'],
      ['--text-figure', 'calc(var(--text-display) * 2)'],
      ['--radius-control', '4px'],
      ['--radius-round', '9999px'],
    ]);
    const styles = buildStyles({
      url: 'http://localhost/',
      routes: ['/'],
      widths: [1024],
      states: [],
      pages: [[use('font-size', '48px', 'h1', 9, 90), use('font-size', '44px', 'h1', 2, 20), use('radius', '3.35544e+07px', 'image', 4), use('radius', '999px', 'button', 1)]],
    });
    const plan = planSteps({ styles, resolved, scales, slot: name => (name === '--text-figure' ? 'free' : 'mine'), mode: 'propose' });
    // 48px fills figure; 44px then falls between display and figure, so it is placed after display.
    expect(plan.added.map(a => [a.step, a.value, a.after])).toEqual([
      ['figure', '48px', undefined],
      ['display-plus', '44px', 'display'],
    ]);
    expect(plan.gaps.filter(g => g.category === 'corner radius')).toEqual([]);
  });

  test('the draft writes its steps into its own scales and its brand, and passes the check with them', () => {
    const draft = writeBrandDraft({ out: join(temp(), 'brand'), styles: siteStyles(MORE_SPACE), fontsLoaded: new Set() });
    expect(draft.problems.filter(p => p.severity === 'error')).toEqual([]);
    expect(check(loadDefinition(draft.out)).filter(p => p.severity === 'error')).toEqual([]);
    // Steps 1 to 8 keep the block defaults (4, 8, 14, 20, 32, 48, 64, 96px). 8, 32, 48, 64 and 96px are held by them;
    // every other length is a step of its own, placed after the step under it, so step 4 stays a block's default.
    expect(draft.settings.filter(s => /^--space-\d+$/.test(s.name))).toEqual([]);
    expect(draft.added.map(a => [a.step, a.value, a.after, a.members.map(m => m.value)])).toEqual([
      ['2-5-plus', '13px', '2-5', ['13px']],
      ['3-plus', '16px', 3, ['16px']],
      ['4-plus', '24px', 4, ['24px']],
      ['5-plus', '40px', 5, ['40px']],
      ['6-plus', '56px', 6, ['56px']],
      ['7-plus', '72px', 7, ['72px', '71px']],
    ]);
    const order = [0, 1, '1-5', 2, '2-5', '2-5-plus', 3, '3-plus', '3-5', 4, '4-plus', '4-5', 5, '5-plus', 6, '6-plus', 7, '7-plus', 8];
    const scales = JSON.parse(readFileSync(join(draft.out, 'brands', 'scales.json'), 'utf8'));
    // The draft stands on the base (0132), so its own file holds only the steps it adds, each placed with after.
    expect(scales.scales.space.steps).toEqual(['2-5-plus', '3-plus', '4-plus', '5-plus', '6-plus', '7-plus']);
    expect(scales.scales.space.after).toEqual({ '2-5-plus': '2-5', '3-plus': 3, '4-plus': 4, '5-plus': 5, '6-plus': 6, '7-plus': 7 });
    expect(loadDefinition(draft.out).scales.space?.steps).toEqual(order);
    const css = readFileSync(join(draft.out, 'brands', 'draft.css'), 'utf8');
    expect(css).toContain('--space-7-plus: 72px;');
    expect(css).not.toMatch(/--space-\d+:/);
    // Every step drafted is one the site uses; no step is drafted only to fill the scale.
    expect(draft.added.every(a => a.count > 0)).toBe(true);
    // Folded and added values are not gaps.
    expect(draft.gaps.filter(g => g.category === 'space')).toEqual([]);
    expect(draft.near).toContainEqual(expect.objectContaining({ category: 'space', setting: '--space-7-plus', value: '72px' }));
  });

  test('built on a released library, its steps are placed with after, and the scale still reads in order of size', () => {
    const folder = dirname(releaseFolder());
    const draft = writeBrandDraft({ out: join(folder, 'brand'), styles: siteStyles(MORE_SPACE), fontsLoaded: new Set(), libraryRelease: join(folder, 'release') });
    expect(draft.problems.filter(p => p.severity === 'error')).toEqual([]);
    const own = JSON.parse(readFileSync(join(draft.out, 'brands', 'scales.json'), 'utf8')).scales.space;
    expect(own.steps).toEqual(['2-5-plus', '3-plus', '4-plus', '5-plus', '6-plus', '7-plus']);
    expect(own.after).toEqual({ '2-5-plus': '2-5', '3-plus': 3, '4-plus': 4, '5-plus': 5, '6-plus': 6, '7-plus': 7 });
    expect(loadDefinition(draft.out).scales.space?.steps).toEqual([0, 1, '1-5', 2, '2-5', '2-5-plus', 3, '3-plus', '3-5', 4, '4-plus', '4-5', 5, '5-plus', 6, '6-plus', 7, '7-plus', 8]);
  });

  test('radius steps are named in order of size, never after none, and a glow drawn as a hard line is not a step', () => {
    const scales = {
      radius: { purpose: '', steps: ['none', 'control', 'card', 'round'], reads: '--radius-{step}', settings: { round: '--radius-avatar' } },
      glow: { purpose: '', steps: ['none', 'soft', 'strong'], reads: '--glow-{step}' },
    };
    const resolved = new Map([
      ['--radius-none', '0px'],
      ['--radius-control', '9999px'],
      ['--radius-card', '16px'],
      ['--radius-avatar', '9999px'],
      ['--glow-none', '0 0 0 0 transparent'],
      ['--glow-soft', '0 0 16px 2px rgb(0 0 0 / 0.3)'],
      ['--glow-strong', '0 0 32px 8px rgb(0 0 0 / 0.45)'],
    ]);
    const styles = buildStyles({
      url: 'http://localhost/',
      routes: ['/'],
      widths: [1024],
      states: [],
      pages: [
        [
          // Met in this order on the page: 6px, 12px, 8px, and a corner rounded on the left only.
          use('radius', '6px', 'button', 5),
          use('radius', '12px', 'card', 4),
          use('radius', '8px', 'field', 3),
          use('radius', '8px 0px 0px 8px', 'field', 2),
          use('shadow', 'rgba(0, 0, 0, 0.1) 0px 0px 0px 1px', 'image', 4),
          use('shadow', 'rgba(0, 0, 0, 0.2) 0px 4px 24px 0px', 'image', 2),
        ],
      ],
    });
    const plan = planSteps({ styles, resolved, scales, slot: () => 'mine', mode: 'propose' });
    const radius = plan.added.filter(a => a.scale === 'radius').map(a => [a.step, a.value, a.after]);
    expect(radius).toEqual([
      ['card-minus', '6px', 'none'],
      ['card-minus-2', '8px', 'none'],
      ['card-minus-3', '12px', 'none'],
    ]);
    expect(radius.some(([step]) => String(step).startsWith('none'))).toBe(false);
    expect(plan.gaps).toContainEqual(expect.objectContaining({ category: 'corner radius', value: '8px 0px 0px 8px', why: expect.stringContaining('some corners') }));
    // The soft shadow reaches 24px, between soft (18) and strong (40); the hairline has no blur and is not a glow.
    expect(plan.added.filter(a => a.scale === 'glow').map(a => [a.step, a.after])).toEqual([['soft-plus', 'soft']]);
    expect(plan.gaps).toContainEqual(expect.objectContaining({ category: 'shadow', value: 'rgba(0, 0, 0, 0.1) 0px 0px 0px 1px', why: expect.stringContaining('no blur') }));
  });

  test('a step the check refuses is taken out of the scale, and its value is a gap', () => {
    // Body text of 11px is refused, so the 11px size never becomes a step either.
    const styles = buildStyles({ url: 'http://localhost/', routes: ['/'], widths: [1024], states: [], pages: [[use('background', '#ffffff', 'page'), use('text', '#111111', 'text', 9, 900), use('font-size', '11px', 'text', 9, 900), use('font-size', '200px', 'h1', 1, 10)]] });
    const draft = writeBrandDraft({ out: join(temp(), 'brand'), styles, fontsLoaded: new Set() });
    expect(draft.problems.filter(p => p.severity === 'error')).toEqual([]);
    expect(draft.added.some(a => a.value === '11px')).toBe(false);
    expect(draft.gaps.some(g => g.value === '11px')).toBe(true);
  });
});

describe('the tap size comes from the common control', () => {
  const control = (height: number, kind: 'button' | 'field' = 'button', type = kind === 'button' ? 'button' : 'text', selector = `x${height}`): Placed<ControlSeen> => ({ selector, kind, type, height, route: '/', width: 1024 });
  test('from the height most controls share, with smaller controls listed as exceptions', () => {
    const controls = [...Array.from({ length: 6 }, (_, i) => control(40, i % 2 === 0 ? 'button' : 'field', undefined, `c${i}`)), control(48), control(48, 'button', 'button', 'big'), control(28, 'field', 'select', 'select.tiny'), control(13, 'field', 'checkbox', 'input.tick')];
    const tap = tapSize(controls, [48], 24);
    expect(tap?.value).toBe(40);
    expect(tap?.from).toContain('6 of 9');
    // The small select is listed; the tick box is drawn by its own block, so it is not.
    expect(tap?.exceptions).toEqual([{ route: '/', selector: 'select.tiny', kind: 'field', height: 28 }]);
  });
  test('from the primary button when no height is clearly the most shared', () => {
    const controls = [control(36, 'field', 'text', 'a'), control(36, 'field', 'text', 'b'), control(40, 'button', 'button', 'c'), control(40, 'button', 'button', 'd'), control(44, 'button', 'button', 'e')];
    expect(tapSize(controls, [44], 24)?.value).toBe(44);
  });
  test('never from the smallest control, and never under the floor', () => {
    expect(tapSize([control(20), control(20), control(20), control(18)], [], 24)).toMatchObject({ value: 24, notes: [expect.stringContaining('under the 24px')] });
  });
});

describe('button kinds, from evidence', () => {
  const button = (over: Partial<ButtonSeen>): Placed<ButtonSeen> => ({
    selector: 'button.x',
    tag: 'button',
    type: 'button',
    inForm: false,
    marks: '',
    words: 'Go',
    disabled: false,
    fill: 'rgba(0, 0, 0, 0)',
    fillImage: false,
    ink: 'rgb(17, 17, 17)',
    edgeWidth: 0,
    edgeStyle: 'none',
    edgeColour: 'rgb(0, 0, 0)',
    weight: '500',
    size: '16px',
    paddingX: 16,
    radius: '4px',
    shadow: 'none',
    behind: 'rgb(255, 255, 255)',
    box: { x: 0, y: 0, width: 100, height: 40 },
    route: '/',
    width: 1024,
    ...over,
  });
  test('a word in a class counts only beside btn, button or variant, so a utility class does not', () => {
    const kinds = classifyButtons([button({ marks: 'text-size-button btn-danger', words: 'Go' })], undefined);
    const evidence = kinds.buttons[0]?.evidence.join(' ') ?? '';
    expect(evidence).toContain('"btn-danger"');
    expect(evidence).not.toContain('text-size-button');
  });
  test('the words of every button are set from the primary buttons, not the most frequent button', () => {
    // Six small uppercase text buttons, one in each card, and two primary buttons with plain words.
    const text = Array.from({ length: 6 }, (_, i) => button({ selector: `a.more${i}`, tag: 'a', words: 'More', ink: 'rgb(0, 80, 200)', paddingX: 0, size: '12px', case: 'uppercase', tracking: '0.1em', weight: '700', textOnly: true, box: { x: 0, y: 0, width: 40, height: 16 } }));
    const primary = [0, 1].map(i => button({ selector: `button.go${i}`, words: 'Start', fill: 'rgb(0, 80, 200)', ink: 'rgb(255, 255, 255)', size: '16px', case: 'none', tracking: '0em', weight: '600' }));
    const extra = [use('text-transform', 'uppercase', 'button', 6), use('font-size', '12px', 'button', 6), use('letter-spacing', '0.1em', 'button', 6), use('font-weight', '700', 'button', 6)];
    const styles: StylesFile = { ...siteStyles(extra), buttons: [...text, ...primary] };
    const draft = writeBrandDraft({ out: join(temp(), 'brand'), styles, fontsLoaded: new Set() });
    const value = (name: string): string | undefined => draft.settings.find(s => s.name === name)?.value;
    expect(value('--button-size')).toBe('16px');
    expect(value('--button-case')).toBe('none');
    expect(value('--button-tracking')).toBe('0');
    expect(value('--button-weight')).toBe('600');
    expect(draft.settings.find(s => s.name === '--button-size')?.from).toContain('primary buttons');
  });

  test('the same records give the same kinds, in the same order, every time', () => {
    const records = [button({ selector: 'a', fill: 'rgb(11, 95, 255)', ink: 'rgb(255, 255, 255)' }), button({ selector: 'b', edgeWidth: 1, edgeStyle: 'solid' }), button({ selector: 'c' })];
    expect(classifyButtons(records, '#0b5fff')).toEqual(classifyButtons([...records].reverse(), '#0b5fff'));
  });
});

describe('button kinds, read from a page', () => {
  let result: CaptureResult;
  let out: string;
  beforeAll(async () => {
    ({ result, out } = await captureFixture());
  }, 120000);

  test('sorts primary, secondary, quiet and danger buttons from markup, styles and the screenshot', () => {
    const kindOf = (words: string): string | undefined => result.brand.buttons.buttons.find(b => b.words === words)?.kind;
    expect(kindOf('Save changes')).toBe('primary');
    expect(kindOf('Get started')).toBe('primary');
    expect(kindOf('Export')).toBe('secondary');
    expect(kindOf('Learn more')).toBe('quiet');
    expect(kindOf('Delete project')).toBe('danger');
    const onPage = result.brand.buttons.buttons.filter(b => b.route === '/buttons');
    expect(['primary', 'secondary', 'quiet', 'danger'].map(kind => [kind, onPage.filter(b => b.kind === kind).length])).toEqual([
      ['primary', 2],
      ['secondary', 1],
      ['quiet', 1],
      ['danger', 1],
    ]);
    // The home page's two action-coloured buttons are primary too.
    expect(result.brand.buttons.kinds.find(k => k.kind === 'primary')?.count).toBe(4);
    const save = result.brand.buttons.buttons.find(b => b.words === 'Save changes');
    expect(save?.evidence.some(e => e.startsWith('markup: "btn-primary"'))).toBe(true);
    expect(save?.evidence.some(e => e.startsWith('css: filled with the action colour'))).toBe(true);
    expect(save?.evidence.some(e => e.startsWith('screenshot: the most prominent button'))).toBe(true);
  });

  test('reports a button whose evidence disagrees, and does not guess', () => {
    expect(result.brand.buttons.unclassified.map(b => [b.words, b.best])).toEqual([['Preview', 'primary']]);
    const report = readFileSync(join(out, 'details.md'), 'utf8');
    expect(report).toContain('### Not classified (1)');
  });

  test('sets each kind\'s brand settings from its most frequent look', () => {
    const value = (name: string): string | undefined => result.brand.settings.find(s => s.name === name)?.value;
    expect(value('--button-surface')).toBe('#0b5fff');
    expect(value('--button-text')).toBe('#ffffff');
    expect(value('--button-secondary-border-color')).toBe('#1f2328');
    expect(value('--button-secondary-surface')).toBe('var(--color-surface)');
    expect(value('--button-quiet-text')).toBe('#0b5fff');
    expect(value('--button-danger-surface')).toBe('#c4161c');
    expect(result.brand.problems.filter(p => p.severity === 'error')).toEqual([]);
  });

  test('takes the tap size from the common control and lists the smaller one', () => {
    expect(result.brand.settings.find(s => s.name === '--tap-min')?.value).toBe('40px');
    expect(result.brand.tap?.exceptions.map(e => [e.selector, e.height])).toEqual([[expect.stringContaining('select.tiny'), 28]]);
    const report = readFileSync(join(out, 'details.md'), 'utf8');
    expect(report).toContain('per-use tap step');
    // details.md leads with the steps, then the gaps.
    expect(report.indexOf('## Steps added to the scales')).toBeLessThan(report.indexOf('## Gaps: values that fit no scale'));
    expect(report.indexOf('## Gaps: values that fit no scale')).toBeLessThan(report.indexOf('## Button kinds'));
  });
});

describe('pills and buttons drawn as words, read from a page', () => {
  // A page of its own, captured after the shared one, so its controls do not change the shared capture's tap size.
  let result: CaptureResult;
  let out: string;
  beforeAll(async () => {
    await captureFixture();
    out = join(temp(), 'pills');
    // In a process of its own: a second browser launched in this one stalls now and then. A stalled process is
    // stopped after 45 seconds and tried once more, so a stall fails in time with its reason, not at the hook's limit.
    const once = async (attempt: number): Promise<{ text: string; failed: string; code: number }> => {
      // Output goes to files, not pipes: a browser the capture started can keep a pipe open after its process is stopped.
      const said = join(out, `pills-${attempt}.json`);
      const complained = join(out, `pills-${attempt}.err`);
      mkdirSync(out, { recursive: true });
      const run = Bun.spawn(['bun', join(import.meta.dir, 'capture-in-own-process.ts'), siteAddress(), out, '/pills'], { stdout: Bun.file(said), stderr: Bun.file(complained) });
      const finished = await Promise.race([run.exited.then(() => true), Bun.sleep(45000).then(() => false)]);
      if (!finished) run.kill('SIGKILL');
      const code = await run.exited;
      const failed = existsSync(complained) ? readFileSync(complained, 'utf8') : '';
      return { text: existsSync(said) ? readFileSync(said, 'utf8') : '', failed: finished ? failed : `stopped after 45 seconds. ${failed}`, code: finished ? code : 1 };
    };
    let tried = await once(1);
    if (tried.code !== 0) tried = await once(2);
    if (tried.code !== 0) throw new Error(`The capture of /pills failed twice: ${tried.failed}`);
    result = JSON.parse(tried.text) as CaptureResult;
  }, 120000);

  test('buttons drawn as words alone are quiet, and do not set the tap size', () => {
    const more = result.brand.buttons.buttons.filter(b => b.words === 'More');
    expect(more.length).toBeGreaterThan(0);
    expect(more.every(b => b.kind === 'quiet')).toBe(true);
    expect(more[0]?.evidence).toContain('css: drawn as words alone, no taller than its line (quiet +2)');
    const tap = result.brand.tap;
    // Eight 16px words-only buttons clearly outnumber the five 40px pills, and still the tap size is the pills' height.
    expect(result.styles.controls.filter(c => c.textOnly === true)).toHaveLength(8);
    expect(tap?.value).toBe(40);
    expect(tap?.textOnly).toBe(8);
    expect(tap?.exceptions).toEqual([]);
    expect(readFileSync(join(out, 'details.md'), 'utf8')).toContain('8 buttons drawn as words alone were left out too');
  });

  test('links drawn as pills are buttons, also when the pill is the one child of the link', () => {
    const kindOf = (words: string): string | undefined => result.brand.buttons.buttons.find(b => b.words === words)?.kind;
    expect(kindOf('One')).toBe('secondary');
    expect(kindOf('Talk to us')).toBe('secondary');
    const talk = result.brand.buttons.buttons.find(b => b.words === 'Talk to us');
    expect(talk?.height).toBe(40);
    expect(result.styles.controls.filter(c => !c.textOnly).map(c => c.height)).toEqual([40, 40, 40, 40, 40]);
  });

  test('a custom element that wraps a button gives its attributes to the kind', () => {
    const book = result.brand.buttons.buttons.find(b => b.words === 'Book a slot');
    expect(book?.kind).toBe('primary');
    expect(book?.evidence).toContain('markup: "variant=primary" (primary +2)');
    expect(result.brand.buttons.kinds.find(k => k.kind === 'primary')?.count).toBe(1);
  });

  test('the draft passes the check', () => {
    expect(result.brand.problems.filter(p => p.severity === 'error')).toEqual([]);
  });
});

describe('the section map', () => {
  const section = (over: Partial<Section>): Section => ({
    selector: 'main > section',
    tag: 'section',
    kind: 'band',
    inside: 'main',
    box: { x: 0, y: 0, width: 1000, height: 400 },
    background: '#ffffff',
    headings: [],
    text: 'Some words',
    links: [],
    linkCount: 0,
    controls: [],
    images: [],
    repeated: [],
    ...over,
  });
  const list = sharedList(loadDefinition(join(ROOT, 'definition')));
  const plan = (sections: Section[]) =>
    sectionMap({ formatVersion: 1, url: 'http://localhost/', routes: [{ route: '/', title: '', widths: [{ width: 390, height: 1, screenshot: 'a.png', sections: [] }, { width: 1024, height: 1, screenshot: 'b.png', sections }] }] }, list)[0];

  test('plans each route at its widest width, and suggests a composition only when a word of the heading names it', () => {
    const route = plan([
      section({ headings: [{ level: 2, text: 'Pricing' }], repeated: [{ selector: 'div.plan', shape: 'div(h3,p,button)', count: 3, box: { x: 0, y: 0, width: 960, height: 300 }, sample: 'Free' }] }),
      section({ headings: [{ level: 1, text: 'A page about the home team' }] }),
      section({ role: 'dialog', kind: 'landmark', headings: [{ level: 2, text: 'Settings' }] }),
    ]);
    expect(route?.width).toBe(1024);
    expect(route?.screenshot).toBe('b.png');
    expect(route?.sections[0]?.blocks.map(b => [b.block, b.kind])).toEqual([
      ['pricing-table', 'composition'],
      ['heading', 'coded'],
      ['card', 'coded'],
      ['columns', 'coded'],
    ]);
    // "page" and "home" name pages, which are not sections; "team" names a composition.
    expect(route?.sections[1]?.blocks.map(b => b.block)).toEqual(['team-list', 'heading']);
    expect(route?.sections[2]?.blocks.map(b => b.block)).toEqual(['dialog', 'heading']);
  });

  test('a block the list does not hold is never suggested', () => {
    const small = { ...list, entries: list.entries.filter(e => e.name !== 'columns' && e.name !== 'card') };
    const route = sectionMap(
      { formatVersion: 1, url: 'http://localhost/', routes: [{ route: '/', title: '', widths: [{ width: 1024, height: 1, screenshot: 'b.png', sections: [section({ repeated: [{ selector: 'li', shape: 'li(h3,p)', count: 4, box: { x: 0, y: 0, width: 960, height: 200 }, sample: 'One' }] })] }] }] },
      small,
    )[0];
    expect(route?.sections[0]?.blocks.map(b => b.block)).toEqual([]);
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
  let result: CaptureResult;
  let out: string;
  beforeAll(async () => {
    ({ result, out } = await captureFixture());
  }, 120000);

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
    // Two on the home page, three on the buttons page.
    expect(s.colours.background.find(v => v.value === '#0b5fff')?.in.button).toBe(5);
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
    const report = readFileSync(join(out, 'details.md'), 'utf8');
    for (const listed of ['`#ff00aa`', '`#9ca3af`', '`1100px`', '`18px`']) expect(report).toContain(listed);
    expect(report).toContain('The check passes it: 0 errors');
  });

  test('capture.md is a short summary: what it fitted, what it could not, and how sure it is', () => {
    const summary = readFileSync(join(out, 'capture.md'), 'utf8');
    expect(summary.trimEnd().split('\n').length).toBeLessThanOrEqual(SUMMARY_LINES);
    expect(summary.indexOf('## Fitted')).toBeLessThan(summary.indexOf('## Not fitted'));
    expect(summary).toContain('| What | Result | How sure |');
    expect(summary).toContain('The check passes the draft');
    expect(summary).toContain('`section-map.md`');
    // The values it could not fit are counted here and listed in details.md.
    expect(summary).toMatch(/Gaps: values no step can hold \| colour \d+/);
    expect(summary).toContain('"Preview"');
  });

  test('section-map.md suggests blocks for each section, found on the list, and is short', () => {
    const blocksOf = (route: string, n: number): string[] => result.map.find(r => r.route === route)?.sections[n - 1]?.blocks.map(b => b.block) ?? [];
    expect(blocksOf('/', 1)).toEqual(['navbar']);
    expect(blocksOf('/', 3)).toEqual(['heading', 'card', 'columns']);
    expect(blocksOf('/', 4)).toEqual(['heading', 'form', 'text-field', 'button']);
    expect(blocksOf('/', 5)).toEqual(['region']);
    expect(blocksOf('/about', 2)).toEqual(['heading']);
    const map = readFileSync(join(out, 'section-map.md'), 'utf8');
    expect(map).toContain('Suggestions only.');
    expect(map).toContain('| 3 | region "Features" | h3 "First", 3 x `article(h3,p,a)`, 3 links |');
    // One line a section, so the map is about as long as the site has sections.
    const sections = result.map.reduce((n, r) => n + r.sections.length, 0);
    expect(map.trimEnd().split('\n').length).toBeLessThanOrEqual(4 + sections + 5 * result.map.length);
  });

  test('writes the files and a full-page screenshot per route and width', () => {
    for (const file of ['sections.json', 'styles.json', 'capture.md', 'details.md', 'section-map.md', 'screens/home-1024.png', 'screens/about-1024.png', 'brand/inregister.json', 'brand/brands/draft.css']) expect(existsSync(join(out, file))).toBe(true);
    const png = readFileSync(join(out, 'screens', 'home-1024.png'));
    expect(png.readUInt32BE(16)).toBe(1024);
    expect(png.readUInt32BE(20)).toBe(result.sections.routes[0]?.widths[0]?.height ?? 0);
    expect(JSON.parse(readFileSync(join(out, 'sections.json'), 'utf8')).routes[0].widths[0].screenshot).toBe('screens/home-1024.png');
  });
});
