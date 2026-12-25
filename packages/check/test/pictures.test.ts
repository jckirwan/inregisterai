import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { applyOverlay, check } from '../src/index.ts';
import type { Overlay } from '../src/index.ts';
import { pictureAddressProblem } from '../src/pictures.ts';
import { SAMPLE, addPage, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const LANGUAGES = ['en', 'es', 'fr'] as const;

/** A picture in content. The image block needs alt text, so a shape that leaves it out is refused where it is bound (IR105). */
const PICTURE_SHAPE = { type: 'object', properties: { src: { type: 'string' }, alt: { type: 'string' } }, required: ['src', 'alt'] };
const PHOTO_SHAPE = { type: 'object', properties: { photo: PICTURE_SHAPE }, required: ['photo'] };

/** A page that draws content pictures: one at the top, and one for each person in a list. */
function pageWith(image: Readonly<Record<string, unknown>>, content: (language: string) => unknown, extra: Partial<Overlay> = {}): string[] {
  const overlay: Overlay = {
    entries: [
      {
        name: 'gallery-page',
        level: 'page',
        kind: 'composition',
        route: '/gallery',
        purpose: 'Shows pictures from the content system.',
        content: { key: 'gallery', shape: PHOTO_SHAPE },
        composition: [{ use: 'page-shell', slots: { main: [{ use: 'image', props: image }] } }],
      } as never,
    ],
    content: { gallery: Object.fromEntries(LANGUAGES.map(language => [language, content(language)])) },
    ...extra,
  };
  return codes(check(applyOverlay(SAMPLE, overlay, 'test')));
}

const photo = (language: string, src = 'https://pictures.example.com/a.jpg', alt: string | undefined = `A photo (${language})`) => ({ photo: { src, ...(alt === undefined ? {} : { alt }) } });

describe('pictures from content (0031)', () => {
  test('a picture bound from content, on a listed host, with alt text, passes', () => {
    expect(pageWith({ picture: { $bind: 'content.photo' } }, language => photo(language))).toEqual([]);
  });

  test('IR825: both name and picture, or neither', () => {
    expect(pageWith({ name: 'logo', picture: { $bind: 'content.photo' } }, language => photo(language))).toEqual(['IR825']);
    expect(pageWith({ fit: 'cover' }, language => photo(language))).toEqual(['IR825']);
  });

  test('IR826: a picture typed into the page', () => {
    expect(pageWith({ picture: { src: 'https://pictures.example.com/a.jpg', alt: 'A photo' } }, language => photo(language))).toEqual(['IR826']);
  });

  test('IR826: a picture through a helper, or from shared state', () => {
    expect(pageWith({ picture: { $bind: 'content.photo', via: 'equals', args: { to: 1 } } }, language => photo(language))).toContain('IR826');
    expect(pageWith({ picture: { $bind: 'state.photo' } }, language => photo(language))).toContain('IR826');
  });

  test('IR827: an address on a host that is not listed, or not https', () => {
    expect(pageWith({ picture: { $bind: 'content.photo' } }, language => photo(language, 'https://elsewhere.example.org/a.jpg'))).toEqual(['IR827', 'IR827', 'IR827']);
    expect(pageWith({ picture: { $bind: 'content.photo' } }, language => photo(language, 'http://pictures.example.com/a.jpg'))).toEqual(['IR827', 'IR827', 'IR827']);
  });

  test('a path on this site passes, listed hosts or none (0101)', () => {
    for (const extra of [{}, { pictureHosts: null }]) {
      expect(pageWith({ picture: { $bind: 'content.photo' } }, language => photo(language, '/assets/product-1.webp'), extra)).toEqual([]);
    }
  });

  test('IR827: a path that could be read as another place', () => {
    for (const src of ['//elsewhere.example.org/a.jpg', 'assets/a.jpg', '/\\elsewhere.example.org/a.jpg', '/a b.jpg', 'data:image/png;base64,AA']) {
      expect(pageWith({ picture: { $bind: 'content.photo' } }, language => photo(language, src))).toEqual(['IR827', 'IR827', 'IR827']);
    }
  });

  test('IR827: with no hosts listed, no content picture from elsewhere may be drawn', () => {
    expect(pageWith({ picture: { $bind: 'content.photo' } }, language => photo(language), { pictureHosts: null })).toEqual(['IR827', 'IR827', 'IR827']);
  });

  test('IR828: a content picture whose alt text is blank', () => {
    expect(pageWith({ picture: { $bind: 'content.photo' } }, language => photo(language, undefined, language === 'fr' ? '  ' : ''))).toEqual(['IR828', 'IR828', 'IR828']);
  });

  test('IR105: content whose shape leaves out the alt text cannot be bound to a picture', () => {
    const overlay: Overlay = {
      entries: [
        {
          name: 'gallery-page',
          level: 'page',
          kind: 'composition',
          route: '/gallery',
          purpose: 'Shows pictures from the content system.',
          content: { key: 'gallery', shape: { type: 'object', properties: { photo: { type: 'object', properties: { src: { type: 'string' } }, required: ['src'] } }, required: ['photo'] } },
          composition: [{ use: 'page-shell', slots: { main: [{ use: 'image', props: { picture: { $bind: 'content.photo' } } }] } }],
        } as never,
      ],
      content: { gallery: Object.fromEntries(LANGUAGES.map(language => [language, { photo: { src: 'https://pictures.example.com/a.jpg' } }])) },
    };
    expect(codes(check(applyOverlay(SAMPLE, overlay, 'test')))).toContain('IR105');
  });

  test('the check follows a loop into the content list', () => {
    const overlay: Overlay = {
      entries: [
        {
          name: 'people-page',
          level: 'page',
          kind: 'composition',
          route: '/people',
          purpose: 'Shows a photo of each person.',
          content: { key: 'people', shape: { type: 'object', properties: { people: { type: 'array', items: PHOTO_SHAPE } }, required: ['people'] } },
          composition: [{ use: 'page-shell', slots: { main: [{ use: 'stack', each: { $bind: 'content.people' }, as: 'person', key: { $bind: 'person.photo.src' }, slots: { items: [{ use: 'image', props: { picture: { $bind: 'person.photo' } } }] } }] } }],
        } as never,
      ],
      content: { people: Object.fromEntries(LANGUAGES.map(language => [language, { people: [{ photo: { src: 'https://pictures.example.com/1.jpg', alt: 'One' } }, { photo: { src: 'https://other.example.net/2.jpg', alt: 'Two' } }] }])) },
    };
    const problems = check(applyOverlay(SAMPLE, overlay, 'test'));
    expect(codes(problems)).toEqual(['IR827', 'IR827', 'IR827']);
    expect(problems[0]?.where).toContain('people[1].photo.src');
  });

  test('IR829: a picture host that is not a plain host name', () => {
    for (const bad of ['https://pictures.example.com', '*.example.com', 'pictures.example.com/path', 'Pictures.Example.com', 'localhost']) {
      expect(codes(check(applyOverlay(SAMPLE, { pictureHosts: [bad] }, 'test')))).toEqual(['IR829']);
    }
  });

  test('the address rule', () => {
    const hosts = ['pictures.example.com'];
    expect(pictureAddressProblem('https://pictures.example.com/a.jpg', hosts)).toBeUndefined();
    expect(pictureAddressProblem('https://PICTURES.example.com/a.jpg?w=200', hosts)).toBeUndefined();
    for (const bad of ['http://pictures.example.com/a.jpg', 'https://pictures.example.com:8443/a.jpg', 'https://user:pass@pictures.example.com/a.jpg', 'https://pictures.example.com.evil.example/a.jpg', '//pictures.example.com/a.jpg', '/a.jpg', 'data:image/png;base64,AAAA', 'javascript:alert(1)']) {
      expect(pictureAddressProblem(bad, hosts)).toBeString();
    }
  });
});

describe("pictures from a call's answer (0048)", () => {
  /** A content service, a call for the team that returns each person's photo, and a page that draws them. */
  const teamPage = (props: Readonly<Record<string, unknown>>, photo: unknown = { src: 'string', alt: 'string' }, extra: Partial<Overlay> = {}): string[] =>
    codes(
      check(
        applyOverlay(
          SAMPLE,
          {
            contract: {
              apis: { cms: { purpose: 'The content service.', base: { $setting: 'cms.url' } } as never },
              calls: { 'cms.people': { purpose: 'The people, each with a photo.', backend: { method: 'GET', path: '/people', api: 'cms' }, returns: [{ name: 'string', photo }] } as never },
            },
            entries: [
              {
                name: 'people-page',
                level: 'page',
                kind: 'composition',
                route: '/people',
                purpose: 'Shows a photo of each person.',
                data: { people: { call: 'cms.people' } },
                composition: [{ use: 'page-shell', slots: { main: [{ use: 'stack', each: { $bind: 'data.people' }, as: 'person', key: { $bind: 'person.name' }, slots: { items: [{ use: 'image', props }] } }] } }],
              } as never,
            ],
            ...extra,
          },
          'test',
        ),
      ),
    );

  test("a picture bound to a call's answer, with alt text in its shape and a host listed, passes", () => {
    expect(teamPage({ picture: { $bind: 'person.photo' } })).toEqual([]);
  });

  test("IR105: an answer whose shape leaves out the alt text cannot be bound to a picture", () => {
    expect(teamPage({ picture: { $bind: 'person.photo' } }, { src: 'string' })).toContain('IR105');
  });

  test("IR826: a picture from a call's answer through a helper is still refused", () => {
    expect(teamPage({ picture: { $bind: 'person.photo', via: 'equals', args: { to: 1 } } })).toContain('IR826');
  });

  test("with no hosts listed, a picture from a call's answer may still be this site's own (0101)", () => {
    expect(teamPage({ picture: { $bind: 'person.photo' } }, undefined, { pictureHosts: null })).toEqual([]);
  });
});

describe('nothing inside a setting is filled in (issue 375)', () => {
  test('a picture whose fields are bound one by one is refused, saying how to hand it on', () => {
    const problems = checkWith(definition => addPage(definition, [{ use: 'image', props: { picture: { src: { $bind: 'content.a' }, alt: { $bind: 'content.b' } } } }]));
    const inside = problems.find(problem => problem.code === 'IR105');
    expect(inside?.message).toContain('"picture.src"');
    expect(inside?.fix).toContain('@props.');
  });

  test('the same in a setting whose shape takes anything, which would otherwise pass and draw nothing', () => {
    const problems = checkWith(definition => {
      definition.entries['holds-anything'] = {
        name: 'holds-anything',
        level: 'block',
        kind: 'composition',
        purpose: 'A block made by a test.',
        props: { type: 'object', properties: { photo: {} }, required: ['photo'] },
        composition: [{ use: 'divider' }],
        file: 'compositions/holds-anything.json',
      } as never;
      addPage(definition, [{ use: 'holds-anything', props: { photo: { list: [{ $word: 'a.b' }] } } }]);
    });
    expect(codes(problems)).toEqual(['IR105']);
    expect(problems[0]?.message).toContain('"photo.list[0]"');
  });
});
