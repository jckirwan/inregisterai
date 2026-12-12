import { describe, expect, test } from 'bun:test';
import { fontHeadTags } from '../src/server/font-links.ts';

const A = ['/assets/files/' + 'a'.repeat(64) + '.woff2', '/assets/files/' + 'b'.repeat(64) + '.woff2'];
const C = ['/assets/files/' + 'c'.repeat(64) + '.woff2'];
const fonts = { base: '', preload: { a: A, c: C } };

describe('fontHeadTags', () => {
  test('brand A gets exactly its preload links, each with all four attributes', () => {
    const tags = fontHeadTags(fonts, 'a');
    const links = tags.match(/<link [^>]*>/g) ?? [];
    expect(links.length).toBe(2);
    for (const [index, link] of links.entries()) {
      expect(link).toBe(`<link rel="preload" href="${A[index]}" as="font" type="font/woff2" crossorigin>`);
    }
  });

  test('brand C gets one', () => {
    expect((fontHeadTags(fonts, 'c').match(/<link /g) ?? []).length).toBe(1);
  });

  test('a brand with no list gets none', () => {
    expect(fontHeadTags(fonts, 'zz')).toBe('');
  });

  test('an absolute base on another origin adds a preconnect before the preloads', () => {
    const base = 'https://fonts.example.com';
    const tags = fontHeadTags({ base, preload: { a: A.map(url => base + url) } }, 'a', 'https://site.example.org');
    expect(tags.startsWith(`<link rel="preconnect" href="${base}" crossorigin>`)).toBe(true);
    expect((tags.match(/rel="preload"/g) ?? []).length).toBe(2);
  });

  test("an absolute base on the page's own origin adds no preconnect", () => {
    const base = 'https://site.example.org';
    expect(fontHeadTags({ base, preload: { a: A.map(url => base + url) } }, 'a', base)).not.toContain('preconnect');
  });

  test('an empty base adds no preconnect', () => {
    expect(fontHeadTags(fonts, 'a')).not.toContain('preconnect');
  });

  test('a bundle with no fonts writes none and does not throw', () => {
    expect(fontHeadTags(undefined, 'a')).toBe('');
  });
});
