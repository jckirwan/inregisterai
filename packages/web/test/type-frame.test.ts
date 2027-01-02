import { beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet, canvasRules, scaleRules } from '../../generate/src/web.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const STYLES = readFileSync(join(import.meta.dir, '..', 'src', 'styles.css'), 'utf8');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));

/** The text of one `@utility` in the stylesheet, from its name to the next `@utility`. */
function utility(name: string): string {
  const start = STYLES.indexOf(`@utility ${name} {`);
  expect(start).toBeGreaterThan(-1);
  const next = STYLES.indexOf('\n@utility ', start + 1);
  return STYLES.slice(start, next === -1 ? undefined : next);
}

type Classes = string[];
interface Seen {
  text: Record<'perScreen' | 'lede' | 'plain' | 'none', Classes>;
  heading: Record<'perScreen' | 'display' | 'none' | 'bad', Classes>;
  pages: Record<'full' | 'plain' | 'glows' | 'still', { classes: Classes; canvas: boolean }>;
}
let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'type-frame.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
}, 60_000);

describe('text size and line height per screen size (#145)', () => {
  test('a step per screen gives a class for the smallest screen and one from each size up, and takes the place of the default size', () => {
    for (const one of ['ir-size-small', 'ir:lg:ir-size-body', 'ir-leading-normal', 'ir:lg:ir-leading-snug']) expect(seen.text.perScreen).toContain(one);
    expect(seen.text.perScreen).not.toContain('ir:text-ir-size-body');
    expect(seen.text.lede).toEqual(expect.arrayContaining(['ir-size-lede', 'ir:lg:ir-size-title']));
  });

  test('a plain step and no step draw what they drew before', () => {
    expect(seen.text.plain).toEqual(expect.arrayContaining(['ir-size-lede', 'ir:leading-snug', 'ir:text-pretty']));
    expect(seen.text.none).toContain('ir:text-ir-size-body');
    expect(seen.heading.none).toEqual(expect.arrayContaining(['ir:text-ir-size-heading', 'ir:leading-tight']));
  });

  test('a heading takes a step per screen in place of its rank\'s size, and its leading in place of its own', () => {
    expect(seen.heading.perScreen).toEqual(expect.arrayContaining(['ir-size-title', 'ir:md:ir-size-heading', 'ir-leading-snug', 'ir:lg:ir-leading-tight']));
    expect(seen.heading.perScreen).not.toContain('ir:leading-tight');
    expect(seen.heading.perScreen.some(one => one.includes('heading-size'))).toBe(false);
  });

  test('a heading that reaches display at some screen size breaks its words there, so a narrow page never scrolls sideways', () => {
    expect(seen.heading.display).toEqual(expect.arrayContaining(['ir-size-heading', 'ir:lg:ir-size-display', 'ir:wrap-anywhere']));
  });

  test('a typed-in size per screen adds nothing, so the rank\'s size stays', () => {
    expect(seen.heading.bad).toContain('ir:text-ir-size-heading');
    expect(seen.heading.bad.some(one => one.includes('px'))).toBe(false);
  });

  // A dialog's and a drawer's title size and line height per screen reach their heading: composed-windows.test.ts.

  test('the brand stylesheet has a class for each size and leading step at each screen size, each reading the step\'s one brand setting', () => {
    const css = scaleRules(SAMPLE);
    expect(css).toContain('.ir\\:lg\\:ir-size-body{font-size:var(--text-body)}');
    expect(css).toContain('.ir\\:sm\\:ir-size-small{font-size:var(--text-small)}');
    expect(css).toContain('.ir\\:2xl\\:ir-size-display{font-size:var(--display-size)}');
    expect(css).toContain('.ir\\:md\\:ir-leading-snug{line-height:var(--leading-snug)}');
    // The floors hold at every screen: a step reads the same setting at every size, and the check holds that setting (IR512).
    for (const step of SAMPLE.scales['size']?.steps ?? []) {
      const plain = /\.ir-size-[^{]+\{([^}]*)\}/.exec(css.slice(css.indexOf(`.ir-size-${String(step)}{`)))?.[1];
      for (const size of ['sm', 'md', 'lg', 'xl', '2xl']) expect(css).toContain(`.ir\\:${size}\\:ir-size-${String(step)}{${plain}}`);
    }
  });
});

describe('the page backdrop apart from the frame, a grain, the canvas and selected words (#146)', () => {
  test('a full page has its frame, the brand\'s own page padding, its backdrop and the canvas', () => {
    expect(seen.pages.full.classes).toEqual(expect.arrayContaining(['ir:min-h-dvh', 'ir:bg-ir-surface', 'ir:ir-page-padding', 'ir:ir-backdrop', 'ir:ir-selection']));
    expect(seen.pages.full.classes).not.toContain('ir:p-ir-5');
    expect(seen.pages.full.canvas).toBe(true);
  });

  test('a plain page draws nothing of the frame, and paints no canvas', () => {
    for (const name of ['ir:min-h-dvh', 'ir:bg-ir-surface', 'ir:ir-page-padding', 'ir:ir-backdrop']) expect(seen.pages.plain.classes).not.toContain(name);
    expect(seen.pages.plain.canvas).toBe(false);
    expect(seen.pages.plain.classes).toContain('ir:ir-selection');
  });

  test('a plain page may have its glows with no padding and no least height', () => {
    expect(seen.pages.glows.classes).toEqual(expect.arrayContaining(['ir:bg-ir-surface', 'ir:ir-backdrop']));
    expect(seen.pages.glows.classes).not.toContain('ir:ir-page-padding');
    expect(seen.pages.glows.classes).not.toContain('ir:min-h-dvh');
    expect(seen.pages.glows.canvas).toBe(true);
  });

  test('a full page may leave its glows out and keep its frame', () => {
    expect(seen.pages.still.classes).toEqual(expect.arrayContaining(['ir:min-h-dvh', 'ir:ir-page-padding', 'ir:bg-ir-surface']));
    expect(seen.pages.still.classes).not.toContain('ir:ir-backdrop');
  });

  test('the padding and the grain read only brand settings, and the grain is off in print, forced colours and for less data', () => {
    expect(utility('ir-page-padding')).toContain('padding: var(--page-padding)');
    const backdrop = utility('ir-backdrop');
    for (const setting of ['--page-grain', '--page-grain-color', '--page-grain-size']) expect(backdrop).toContain(`var(${setting})`);
    for (const query of ['@media print', '@media (forced-colors: active)', '@media (prefers-reduced-data: reduce)']) {
      const at = backdrop.indexOf(query);
      expect(at).toBeGreaterThan(-1);
      expect(backdrop.slice(at, backdrop.indexOf('}', backdrop.indexOf('&::before', at)) + 1)).toContain('content: none');
    }
    // The grain is a picture written by the product: no script, no event, and nothing fetched from elsewhere.
    const picture = backdrop.slice(backdrop.indexOf('--ir--grain:'), backdrop.indexOf('\n', backdrop.indexOf('--ir--grain:')));
    expect(backdrop).toContain('mask-image: var(--ir--grain);');
    expect(picture).toContain('url("data:image/svg+xml,');
    expect(decodeURIComponent(picture)).not.toMatch(/script|\son[a-z]+=|href|https?:\/\/(?!www\.w3\.org\/2000\/svg')/i);
    // It sits under every word on the page.
    expect(backdrop).toContain('z-index: -1');
    expect(backdrop).toContain('pointer-events: none');
  });

  test('selected words take the brand\'s selection colours', () => {
    const selection = utility('ir-selection');
    expect(selection).toContain('::selection');
    expect(selection).toContain('var(--selection-surface)');
    expect(selection).toContain('var(--selection-text)');
  });

  test('the canvas is painted in the surface of the brand the page is drawn in, and a site\'s own rule still wins', () => {
    const css = canvasRules(SAMPLE);
    const [scripted = '', still = ''] = css.split('@media (scripting: none)');
    expect(scripted).toContain(':root[data-ir-behind]{background-color:var(--color-surface)}');
    // With scripts off, the stylesheet finds the page itself.
    expect(still).toContain(':root:has([data-ir-canvas]){background-color:var(--color-surface)}');
    for (const id of SAMPLE.manifest.brands) {
      expect(scripted).toContain(`:root[data-ir-behind="${id}"]{`);
      expect(still).toContain(`[data-ir-canvas]:is([data-brand="${id}"],[data-brand="${id}"] *)`);
    }
    expect(css).not.toContain('!important');
    expect(brandStylesheet(SAMPLE)).toContain(css);
  });
});
