import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadDefinition } from '../../../packages/definition/src/index.ts';
import { brandStylesheet, brandStylesheetParts } from '../../../packages/generate/src/web.ts';
import { htmlFileFor, pageRoutes } from '../../../packages/web/mock/routes.ts';
import { carriedByTheSite, nameOfBrands, withPictures } from '../src/own-address.ts';

const REGISTRY = 'https://registry.example';
const HERE = `${'a'.repeat(64)}.woff2`;
const LATER = `${'b'.repeat(64)}.woff2`;

describe('the address of a font or picture file (issue 420)', () => {
  test('a file the build carries is asked of the site itself', () => {
    const css = `src: url("${REGISTRY}/assets/files/${HERE}") format("woff2"); src: url(${REGISTRY}/assets/files/${HERE})`;
    expect(carriedByTheSite(css, REGISTRY, [HERE])).toBe(`src: url("/assets/files/${HERE}") format("woff2"); src: url(/assets/files/${HERE})`);
  });

  test('a file registered after the build keeps the registry address, so it still loads', () => {
    const css = `url("${REGISTRY}/assets/files/${LATER}") url("${REGISTRY}/assets/files/${HERE}")`;
    expect(carriedByTheSite(css, REGISTRY, [HERE])).toBe(`url("${REGISTRY}/assets/files/${LATER}") url("/assets/files/${HERE}")`);
  });

  test('other addresses, and a site with no registry, are left alone', () => {
    const css = `url("https://elsewhere.example/assets/files/${HERE}") url("${REGISTRY}/other")`;
    expect(carriedByTheSite(css, REGISTRY, [HERE])).toBe(css);
    expect(carriedByTheSite(css, '', [HERE])).toBe(css);
  });

  test('the pictures of a definition move and the rest of it is the same', () => {
    const definition = { index: { pieces: {} }, images: { items: { logo: { variants: { default: { url: `${REGISTRY}/assets/files/${HERE}` } } } } } } as unknown as Parameters<typeof withPictures>[0];
    const moved = withPictures(definition, text => carriedByTheSite(text, REGISTRY, [HERE]));
    expect(moved.images?.items['logo']?.variants['default']?.url).toBe(`/assets/files/${HERE}`);
    expect(moved.index).toBe(definition.index);
  });
});

describe('the name of a brand stylesheet (issue 445)', () => {
  const sheet = (colour: string, mark: string): string => `:root {\n  --color-surface: ${colour};\n}\n:where(:root, :host) {\n  --ir-brands: "Sample ${mark}";\n}\n`;

  test('is the same for the same looks, whatever the mark, and another for one changed character', () => {
    expect(nameOfBrands(sheet('#fff', 'aaaa'))).toBe(nameOfBrands(sheet('#fff', 'bbbbbb')));
    expect(nameOfBrands(sheet('#fff', 'aaaa'))).not.toBe(nameOfBrands(sheet('#ffe', 'aaaa')));
  });

  test('is the same for the sheet of the build and the parts a registry sends of the same brands', () => {
    const sample = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));
    const built = brandStylesheet(sample);
    const files = [...built.matchAll(/\/assets\/files\/([0-9a-f]{64}\.\w+)/g)].map(found => found[1] as string);
    expect(files.length).toBeGreaterThan(0);
    const sent = brandStylesheetParts(sample, { fontBase: REGISTRY }).map(part => part.text).join('\n');
    expect(nameOfBrands(carriedByTheSite(sent, REGISTRY, files))).toBe(nameOfBrands(built));
  });
});

describe('what the host keeps and what it answers with the page (vercel.json)', () => {
  const vercel = JSON.parse(readFileSync(new URL('../../../vercel.json', import.meta.url), 'utf8')) as { rewrites: { source: string; destination: string }[]; headers: { source: string; headers: { key: string; value: string }[] }[] };

  test('each page of the definition is answered with its own HTML, before the fallback', () => {
    const fallback = vercel.rewrites.findIndex(rule => rule.destination === '/index.html');
    for (const route of pageRoutes().filter(route => route !== '/')) {
      const at = vercel.rewrites.findIndex(rule => rule.source === route && rule.destination === `/${htmlFileFor(route)}`);
      expect({ route, first: at !== -1 && at < fallback }).toEqual({ route, first: true });
    }
  });

  test('files under /static/ are kept for good, and one that is gone is never answered with the page', () => {
    expect(vercel.headers.find(rule => rule.source === '/static/(.*)')?.headers).toEqual([{ key: 'cache-control', value: 'public, max-age=31536000, immutable' }]);
    const page = new RegExp(`^${vercel.rewrites.find(rule => rule.destination === '/index.html')?.source}$`);
    expect(page.test('/static/main.0123456789abcdef.js')).toBe(false);
    for (const route of ['/', '/atoms', '/demo/pricing', '/statics']) expect(page.test(route)).toBe(true);
  });
});
