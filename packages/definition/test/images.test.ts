import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ASSET_FILE, assetMime, loadDefinition, sniffImage, unsafeSvg } from '../src/index.ts';

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);
const svg = (inside: string, attributes = ''): Uint8Array => bytes(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"${attributes}>${inside}</svg>`);

describe('what an image is, from its bytes', () => {
  test('finds each type by its first bytes, whatever it is called', () => {
    expect(sniffImage(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]))).toBe('png');
    expect(sniffImage(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]))).toBe('jpg');
    expect(sniffImage(bytes('RIFF\u0000\u0000\u0000\u0000WEBPVP8 '))).toBe('webp');
    expect(sniffImage(bytes('\u0000\u0000\u0000\u001cftypavif\u0000\u0000\u0000\u0000'))).toBe('avif');
    expect(sniffImage(svg('<path d="M0 0h10v10z"/>'))).toBe('svg');
    expect(sniffImage(bytes('<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBe('svg');
  });

  test('finds nothing in a web page, a font, an empty file or plain text', () => {
    expect(sniffImage(bytes('<html><body>hi</body></html>'))).toBeUndefined();
    expect(sniffImage(bytes('wOF2....'))).toBeUndefined();
    expect(sniffImage(new Uint8Array())).toBeUndefined();
    expect(sniffImage(bytes('hello'))).toBeUndefined();
    expect(sniffImage(bytes('<!-- hi --><html></html>'))).toBeUndefined();
  });

  test('names a stored file by its hash and type, and serves each type as itself', () => {
    const hash = 'a'.repeat(64);
    for (const type of ['woff2', 'png', 'jpg', 'webp', 'avif', 'svg']) expect(ASSET_FILE.test(`${hash}.${type}`)).toBe(true);
    for (const name of [`${hash}.gif`, `${hash}.html`, `${hash}`, `../${hash}.png`, `${hash}.png/x`, `${'A'.repeat(64)}.png`]) expect(ASSET_FILE.test(name)).toBe(false);
    expect(assetMime('svg')).toBe('image/svg+xml');
    expect(assetMime('jpg')).toBe('image/jpeg');
    expect(assetMime('woff2')).toBe('font/woff2');
    expect(assetMime('html')).toBeUndefined();
    expect(assetMime('constructor')).toBeUndefined();
  });
});

describe('an SVG that is safe', () => {
  test('plain shapes, gradients and links to its own parts are taken', () => {
    expect(unsafeSvg(svg('<path d="M0 0h10v10z" fill="#112233"/><circle cx="5" cy="5" r="2" fill="url(#g)"/>'))).toBeUndefined();
    expect(unsafeSvg(svg('<defs><linearGradient id="g"><stop offset="0" stop-color="red"/></linearGradient></defs><rect width="3" height="3" fill="url(#g)"/>'))).toBeUndefined();
    expect(unsafeSvg(svg('<symbol id="s"><rect width="1" height="1"/></symbol><use href="#s"/>'))).toBeUndefined();
    expect(unsafeSvg(svg('<title>A mark</title><rect width="1" height="1"/>'))).toBeUndefined();
    expect(unsafeSvg(bytes('<?xml version="1.0"?>\n<!-- made by hand -->\n<svg xmlns="http://www.w3.org/2000/svg"><g/></svg>'))).toBeUndefined();
  });

  test('the sample logos and picture are safe', () => {
    const root = join(import.meta.dir, '..', '..', '..', 'definition');
    const sample = loadDefinition(root);
    // The recipe pictures on the atoms page (0062) are WebP screenshots, not SVG.
    for (const image of Object.values(sample.images).filter(one => !one.name.startsWith('recipe-'))) {
      for (const variant of Object.values(image.variants)) {
        const stored = sample.assetFiles[variant.file];
        expect(stored).toBeDefined();
        const file = new Uint8Array(readFileSync((stored as { path: string }).path));
        expect(sniffImage(file)).toBe('svg');
        expect(unsafeSvg(file)).toBeUndefined();
      }
    }
  });
});

describe('an SVG that is refused, never cleaned', () => {
  const refused: [string, Uint8Array][] = [
    ['a script', svg('<script>alert(1)</script>')],
    ['a script in capitals', svg('<SCRIPT>alert(1)</SCRIPT>')],
    ['a script with a namespace', svg('<x:script xmlns:x="http://www.w3.org/2000/svg">alert(1)</x:script>')],
    ['an onload event', svg('<rect width="1" height="1"/>', ' onload="alert(1)"')],
    ['an onclick event in capitals', svg('<rect width="1" height="1" ONCLICK="alert(1)"/>')],
    ['an event with single quotes', svg("<rect onmouseover='x()' width=\"1\"/>")],
    ['a link to another address', svg('<use href="https://example.com/x.svg#a"/>')],
    ['an old style link to another address', svg('<use xlink:href="//example.com/x.svg#a" xmlns:xlink="http://www.w3.org/1999/xlink"/>')],
    ['a javascript link', svg('<a href="javascript:alert(1)"><rect width="1" height="1"/></a>')],
    ['a link element', svg('<a href="#x"><rect width="1" height="1"/></a>')],
    ['a picture from outside', svg('<image href="https://example.com/a.png" width="1" height="1"/>')],
    ['a picture in the file', svg('<image href="data:image/png;base64,AAAA" width="1" height="1"/>')],
    ['a foreignObject', svg('<foreignObject width="10" height="10"><div>hi</div></foreignObject>')],
    ['a style element', svg('<style>@import url(https://example.com/x.css);</style>')],
    ['a style that reaches outside', svg('<rect width="1" height="1" style="fill:url(https://example.com/x)"/>')],
    ['a fill that reaches outside', svg('<rect width="1" height="1" fill="url(https://example.com/x#p)"/>')],
    ['a fill with an escaped address', svg('<rect width="1" height="1" fill="url(&#104;ttp://example.com/x)"/>')],
    ['an animation that sets an event', svg('<set attributeName="onmouseover" to="alert(1)"/>')],
    ['an animation', svg('<animate attributeName="href" values="javascript:alert(1)"/>')],
    ['an entity in text', svg('<title>&lt;script&gt;</title>')],
    ['a DOCTYPE with an entity', bytes('<!DOCTYPE svg [<!ENTITY x "y">]><svg xmlns="http://www.w3.org/2000/svg"></svg>')],
    ['a CDATA section', svg('<title><![CDATA[<script>alert(1)</script>]]></title>')],
    ['a processing instruction', bytes('<svg xmlns="http://www.w3.org/2000/svg"><?xml-stylesheet href="x.css"?></svg>')],
    ['an unquoted attribute', svg('<rect width=1 height="1"/>')],
    ['a tag that is not finished', bytes('<svg xmlns="http://www.w3.org/2000/svg"><rect width="1"')],
    ['two roots', bytes('<svg xmlns="http://www.w3.org/2000/svg"></svg><svg xmlns="http://www.w3.org/2000/svg"></svg>')],
    ['elements that do not close in order', bytes('<svg xmlns="http://www.w3.org/2000/svg"><g><rect/></g></rect></svg>')],
    ['an element that is not closed', bytes('<svg xmlns="http://www.w3.org/2000/svg"><g>')],
    ['a foreign namespace', bytes('<svg xmlns="http://www.w3.org/2000/svg" xmlns:h="http://www.w3.org/1999/xhtml"></svg>')],
    ['a comment that never ends', bytes('<svg xmlns="http://www.w3.org/2000/svg"><!-- hi</svg>')],
    ['an attribute that hides markup in a comment', svg('<!--><script>alert(1)</script>-->')],
    ['a stylesheet instruction at the start', bytes('<?xml-stylesheet href="https://example.com/x.css"?><svg xmlns="http://www.w3.org/2000/svg"></svg>')],
    ['a stylesheet instruction after a comment', bytes('<!-- a --><?xml-stylesheet href="https://example.com/x.css"?><svg xmlns="http://www.w3.org/2000/svg"></svg>')],
    ['a declaration after a comment', bytes('<!-- a --><?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"></svg>')],
    ['a declaration with another encoding', bytes('<?xml version="1.0" encoding="UTF-7"?><svg xmlns="http://www.w3.org/2000/svg"></svg>')],
  ];
  test('a real declaration at the very start is taken', () => {
    expect(unsafeSvg(bytes('<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeUndefined();
    expect(unsafeSvg(bytes('<?xml version="1.0"?>\n<!-- made by hand --><svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeUndefined();
  });

  test('many comments are read in one pass, so a large file of them cannot stall the door', () => {
    const many = bytes(`<svg xmlns="http://www.w3.org/2000/svg">${'<!--x-->'.repeat(200_000)}</svg>`);
    const started = performance.now();
    expect(unsafeSvg(many)).toBeUndefined();
    expect(performance.now() - started).toBeLessThan(1000);
  });

  for (const [what, file] of refused) {
    test(what, () => {
      expect(typeof unsafeSvg(file)).toBe('string');
    });
  }
});

describe('images in the sample definition', () => {
  const sample = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));

  test('the loader reads image entries and every kind of stored file', () => {
    expect(Object.keys(sample.images).filter(name => !name.startsWith('recipe-')).sort()).toEqual(['landscape', 'logo']);
    // Each recipe's pictures are WebP files (0062).
    const shot = Object.values(sample.images['recipe-dialog-shadcn-dialog-reference']?.variants ?? {})[0];
    expect(sample.assetFiles[shot?.file ?? '']?.path.endsWith('.webp')).toBe(true);
    expect(sample.images['logo']?.variants['b']).toBeDefined();
    for (const variant of Object.values(sample.images['logo']?.variants ?? {})) expect(sample.assetFiles[variant.file]?.path.endsWith('.svg')).toBe(true);
  });
});
