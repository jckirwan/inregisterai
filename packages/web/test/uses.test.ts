import { describe, expect, test } from 'bun:test';
import type { WebCard, WebDefinition } from '../src/definition.ts';
import { cardsReached, pageFingerprint } from '../src/render/uses.ts';

const card = (name: string, level: string, composition: unknown[], extra: object = {}): WebCard => ({ name, level, kind: 'composition', purpose: 'x', composition, ...extra }) as unknown as WebCard;

function base(): WebDefinition {
  return {
    manifest: { defaultLanguage: 'en', languages: ['en', 'es'], rightToLeft: [], brands: ['a'], defaultBrand: 'a' },
    entries: {
      home: card('home', 'page', [{ use: 'hero', text: { title: { $word: 'home.title' } } }], { route: '/' }),
      other: card('other', 'page', [{ use: 'leaf', text: { t: { $word: 'other.title' } } }], { route: '/other' }),
      hero: card('hero', 'composite', [{ use: 'leaf', slots: { body: [{ use: 'deep' }] } }]),
      leaf: card('leaf', 'block', []),
      deep: card('deep', 'block', [], { purpose: 'deep' }),
      unused: card('unused', 'block', []),
    },
    words: { en: { 'home.title': 'Home', 'other.title': 'Other', 'noise.word': 'n' }, es: { 'home.title': 'Inicio' } },
    content: {},
    contract: { calls: {}, actions: {}, state: {} },
    helpers: {},
  } as unknown as WebDefinition;
}

const where = { route: '/', language: 'en' };

function entries(d: WebDefinition): Record<string, WebCard> {
  return d.entries as Record<string, WebCard>;
}
function words(d: WebDefinition): Record<string, Record<string, string>> {
  return d.words as Record<string, Record<string, string>>;
}

describe('what a page is drawn from', () => {
  test('the cards a page reaches are found through compositions and slots, once each', () => {
    const source = base();
    const names = cardsReached(source, entries(source)['home'] as WebCard).map(c => c.name);
    expect(names).toEqual(['home', 'hero', 'leaf', 'deep']);
  });

  test('a change to another page, an unused card or an unrelated word leaves the fingerprint the same', () => {
    const before = pageFingerprint(base(), where);
    const next = base();
    entries(next)['other'] = card('other', 'page', [], { route: '/other', purpose: 'changed' });
    entries(next)['unused'] = card('unused', 'block', [], { purpose: 'changed' });
    words(next)['en'] = { ...words(next)['en'], 'noise.word': 'changed', 'other.title': 'Changed' };
    words(next)['es'] = { 'home.title': 'Changed' };
    expect(pageFingerprint(next, where)).toBe(before as string);
  });

  test('a change to the page, a card it reaches, a word it asks for, or the brand list changes it', () => {
    const before = pageFingerprint(base(), where);
    const edits: ((d: WebDefinition) => void)[] = [
      d => void (entries(d)['home'] = card('home', 'page', [{ use: 'hero' }], { route: '/' })),
      d => void (entries(d)['deep'] = card('deep', 'block', [], { purpose: 'changed' })),
      d => void (words(d)['en'] = { ...words(d)['en'], 'home.title': 'Changed' }),
      d => void ((d.manifest as unknown as { brands: string[] }).brands = ['a', 'b']),
      d => void ((d.manifest as unknown as { defaultRegion: string }).defaultRegion = 'NZ'),
    ];
    for (const edit of edits) {
      const next = base();
      edit(next);
      expect(pageFingerprint(next, where)).not.toBe(before as string);
    }
  });

  test('a change to an icon, an alias or a flip list changes it, so open pages redraw', () => {
    const withIcons = (path: string, flip: string[] = []): WebDefinition => ({ ...base(), icons: { base: 'a', brands: {}, aliases: { close: 'x' }, sets: { a: { style: 'line', viewBox: '0 0 24 24', flip, icons: { x: [['path', { d: path }]] } } } } }) as unknown as WebDefinition;
    const before = pageFingerprint(withIcons('M1 1'), where);
    expect(pageFingerprint(withIcons('M1 1'), where)).toBe(before as string);
    expect(pageFingerprint(withIcons('M2 2'), where)).not.toBe(before as string);
    expect(pageFingerprint(withIcons('M1 1', ['x']), where)).not.toBe(before as string);
    expect(pageFingerprint(base(), where)).not.toBe(before as string);
  });

  test('a missing page has no fingerprint', () => {
    expect(pageFingerprint(base(), { route: '/nope' })).toBeUndefined();
  });
});
