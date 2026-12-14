import { afterAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Definition, ImageAsset } from '@inregister/definition';
import { SAMPLE, checkPage, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const folder = mkdtempSync(join(tmpdir(), 'inregister-images-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const CLEAN_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4"><rect width="4" height="4" fill="#123456"/></svg>';

/** Stores bytes under the hash of the bytes, with the extension the test says, and returns the hash. */
function store(d: Mutable<Definition>, bytes: Uint8Array | string, extension: string): string {
  const data = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes;
  const hash = createHash('sha256').update(data).digest('hex');
  const path = join(folder, `${hash}.${extension}`);
  writeFileSync(path, data);
  d.assetFiles[hash] = { path, bytes: data.length };
  return hash;
}

const SAMPLE_LOGO = SAMPLE.images['logo'] as ImageAsset;

/** The sample plus an image of the test's own, changed by the test. `extra` runs first and may store files. */
function withImage(change: (image: Mutable<ImageAsset>, hash: string) => void, bytes: Uint8Array | string = PNG, extension = 'png', extra?: (d: Mutable<Definition>) => void) {
  // The asset is added for the rule under test and nothing uses it, so the unused warnings (IR830, IR831) are left out.
  return checkWith(d => {
    extra?.(d);
    const hash = store(d, bytes, extension);
    const image = { name: 'photo', kind: 'image', alt: 'nav.brand', licence: 'Own work', variants: { default: { file: hash, width: 4, height: 4 } }, file: 'assets/photo.json' } as Mutable<ImageAsset>;
    change(image, hash);
    d.images['photo'] = image;
  }).filter(problem => problem.code !== 'IR830' && problem.code !== 'IR831');
}

const set = (target: object, key: string, value: unknown): void => {
  (target as Record<string, unknown>)[key] = value;
};

describe('images', () => {
  test('the sample raises nothing, and an image of any taken type is fine', () => {
    expect(checkWith(() => {})).toEqual([]);
    expect(withImage(() => {})).toEqual([]);
    expect(withImage(() => {}, CLEAN_SVG, 'svg')).toEqual([]);
    expect(withImage(() => {}, Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]), 'jpg')).toEqual([]);
    expect(
      withImage(image => {
        set(image, 'decorative', true);
        set(image, 'alt', undefined);
      }),
    ).toEqual([]);
  });

  // One test for each case, so each has the whole time limit to itself: a whole check runs for every case.
  const wrongShapes: ((image: Mutable<ImageAsset>) => void)[] = [
    image => set(image, 'kind', 'font'),
    image => set(image, 'licence', ''),
    image => set(image, 'name', 'Photo Of Me'),
    image => set(image, 'variants', {}),
    image => set(image, 'variants', { b: image.variants['default'] }),
    image => set(image.variants['default'] as object, 'file', 'nothex'),
    image => set(image.variants['default'] as object, 'width', 0),
    image => set(image.variants['default'] as object, 'height', 1.5),
    image => set(image.variants['default'] as object, 'width', '4'),
    image => set(image, 'decorative', 'yes'),
    image => set(image, 'alt', ''),
  ];
  test.each(wrongShapes.map(change => [String(change).replace(/^\w+ => /, ''), change] as const))('IR817 refuses each wrong part of the shape: %s', (_, change) => {
    expect(codes(withImage(change))).toContain('IR817');
  });

  test('IR818 refuses a variant whose file is not stored', () => {
    const problems = withImage(image => set(image.variants['default'] as object, 'file', 'a'.repeat(64)));
    expect(codes(problems)).toEqual(['IR818']);
    expect(problems[0]?.message).toContain('aaaaaaaaaaaa');
    expect(problems[0]?.fix).toContain('PUT /assets/files');
  });

  test('IR819 refuses a file that is not the image its name says, or not an image at all', () => {
    expect(codes(withImage(() => {}, '<html><body>hi</body></html>', 'png'))).toEqual(['IR819']);
    expect(codes(withImage(() => {}, PNG, 'svg'))).toEqual(['IR819']);
    expect(codes(withImage(() => {}, PNG, 'jpg'))).toEqual(['IR819']);
    expect(codes(withImage(() => {}, new Uint8Array(), 'png'))).toEqual(['IR819']);
    expect(codes(withImage(() => {}, 'wOF2 not an image', 'woff2'))).toEqual(['IR819']);
  });

  test('IR820 refuses an SVG that could run code or reach outside, and names the reason', () => {
    const bad: [string, RegExp][] = [
      ['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', /script/],
      ['<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>', /onload/],
      ['<svg xmlns="http://www.w3.org/2000/svg"><use href="https://example.com/a.svg#b"/></svg>', /outside the drawing/],
      ['<svg xmlns="http://www.w3.org/2000/svg"><rect fill="url(https://example.com/x)"/></svg>', /reach outside/],
      ['<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><p>hi</p></foreignObject></svg>', /foreignObject/],
    ];
    for (const [svg, reason] of bad) {
      const problems = withImage(() => {}, svg, 'svg');
      expect(codes(problems)).toEqual(['IR820']);
      expect(problems[0]?.message).toMatch(reason);
    }
  });

  test('IR821 refuses an image with no alt text and no decorative mark, or with both', () => {
    const neither = withImage(image => set(image, 'alt', undefined));
    expect(codes(neither)).toEqual(['IR821']);
    expect(neither[0]?.message).toContain('no alt text');
    expect(codes(withImage(image => set(image, 'decorative', true)))).toEqual(['IR821']);
    expect(codes(withImage(image => { set(image, 'decorative', false); set(image, 'alt', undefined); }))).toEqual(['IR821']);
  });

  test('an alt word only an image uses is not an unused word (IR214)', () => {
    const used = checkWith(d => {
      const hash = store(d, PNG, 'png');
      d.images['photo'] = { name: 'photo', kind: 'image', alt: 'only.photo', licence: 'x', variants: { default: { file: hash, width: 4, height: 4 } } } as Mutable<ImageAsset>;
      for (const language of ['en', 'es', 'fr']) (d.words[language] as Record<string, unknown>)['only.photo'] = 'A photo';
    });
    expect(codes(used)).toEqual([]);
  });

  test('IR822 refuses alt text that is missing in a language', () => {
    expect(codes(withImage(image => set(image, 'alt', 'images.nope')))).toEqual(['IR822']);
    const lacking = checkWith(d => {
      const hash = store(d, PNG, 'png');
      d.images['photo'] = { name: 'photo', kind: 'image', alt: 'only.english', licence: 'x', variants: { default: { file: hash, width: 4, height: 4 } } } as Mutable<ImageAsset>;
      (d.words['en'] as Record<string, unknown>)['only.english'] = 'Only here';
    });
    // The words rule also says a word is missing in two languages; the image's own rule names the image.
    const image = lacking.find(problem => problem.code === 'IR822');
    expect(image?.message).toContain('"es" and "fr"');
    expect(image?.message).toContain('"photo"');
  });

  test('IR823 refuses a variant for a brand that does not exist, and takes one that does', () => {
    expect(codes(withImage((image, hash) => set(image.variants, 'z', { file: hash, width: 4, height: 4 })))).toEqual(['IR823']);
    expect(withImage((image, hash) => set(image.variants, 'b', { file: hash, width: 4, height: 4 }))).toEqual([]);
  });

  test('IR824 refuses a page that asks for an image that is not registered', () => {
    const problems = checkPage([{ use: 'image', props: { name: 'logoo' } }]);
    expect(codes(problems)).toEqual(['IR824']);
    expect(problems[0]?.message).toContain('"logoo"');
    expect(problems[0]?.fix).toContain('"logo"');
    expect(problems[0]?.where).toBe('pages/test.json');
    expect(codes(checkPage([{ use: 'image', props: { name: 'logo' } }]))).toEqual([]);
  });

  test('the sample logo has a picture for each brand that has its own', () => {
    expect(Object.keys(SAMPLE_LOGO.variants).sort()).toEqual(['b', 'c', 'default']);
  });
});
