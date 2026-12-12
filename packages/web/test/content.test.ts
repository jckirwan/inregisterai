import { describe, expect, test } from 'bun:test';
import { fromContentfulAsset, fromContentfulRichText } from '../src/adapters/contentful.ts';
import { isSafeAddress, pictureAddressProblem } from '../src/address.ts';
import type { WebPageCard } from '../src/definition.ts';
import { contentProblems } from '../src/render/render-page.ts';

const text = (value: string, marks: readonly string[] = []): unknown => ({ nodeType: 'text', value, marks: marks.map(type => ({ type })), data: {} });
const doc = (...content: unknown[]): unknown => ({ nodeType: 'document', data: {}, content });
const paragraph = (...content: unknown[]): unknown => ({ nodeType: 'paragraph', data: {}, content });

describe('the Contentful adapter', () => {
  test('keeps words, bold, italic, links and line breaks', () => {
    const warnings: string[] = [];
    const result = fromContentfulRichText(
      doc(paragraph(text('We are '), text('loud', ['bold']), text(' and '), text('small', ['italic', 'bold']), { nodeType: 'hyperlink', data: { uri: 'https://example.com' }, content: [text('here')] }, text('one\ntwo'))),
      message => warnings.push(message),
    );
    expect(result).toEqual([
      {
        parts: [
          { text: 'We are ' },
          { text: 'loud', bold: true },
          { text: ' and ' },
          { text: 'small', emphasis: true, bold: true },
          { text: 'here', link: 'https://example.com' },
          { text: 'one' },
          { break: true },
          { text: 'two' },
        ],
      },
    ]);
    expect(warnings).toEqual([]);
  });

  test('drops what rich-text does not draw, with one warning per kind', () => {
    const warnings: string[] = [];
    const result = fromContentfulRichText(
      doc(
        { nodeType: 'heading-2', data: {}, content: [text('Gone')] },
        paragraph(text('kept', ['underline']), text(' also', ['underline']), { nodeType: 'embedded-entry-inline', data: {}, content: [] }),
        { nodeType: 'heading-2', data: {}, content: [text('Gone too')] },
        paragraph(text('')),
      ),
      message => warnings.push(message),
    );
    expect(result).toEqual([{ parts: [{ text: 'kept' }, { text: ' also' }] }]);
    expect(warnings).toHaveLength(3);
    expect(warnings.join('\n')).toContain('"heading-2"');
    expect(warnings.join('\n')).toContain('"underline" mark');
    expect(warnings.join('\n')).toContain('"embedded-entry-inline"');
  });

  test('something that is not a document gives no paragraphs and a warning', () => {
    const warnings: string[] = [];
    expect(fromContentfulRichText('<p>markup</p>', message => warnings.push(message))).toEqual([]);
    expect(warnings).toHaveLength(1);
    expect(fromContentfulRichText(undefined, message => warnings.push(message))).toEqual([]);
    expect(warnings).toHaveLength(1);
  });
});

describe('addresses a link may go to', () => {
  test('web, mail, phone, this site and a place on the page are kept', () => {
    for (const address of ['https://example.com', 'http://example.com', 'mailto:a@example.com', 'tel:+6421000000', '/flames.jpg', '#bio']) expect({ address, safe: isSafeAddress(address) }).toEqual({ address, safe: true });
  });

  test('scripts, data and addresses that hide their scheme are refused', () => {
    for (const address of ['javascript:alert(1)', ' JavaScript:alert(1)', 'data:text/html,x', '//evil.example', 'vbscript:x', 'example.com']) expect({ address, safe: isSafeAddress(address) }).toEqual({ address, safe: false });
  });
});

describe('addresses a picture from content may come from (0031)', () => {
  const hosts = ['pictures.example.com'];

  test('https: on a listed host is drawn', () => {
    for (const address of ['https://pictures.example.com/a.jpg', 'https://PICTURES.example.com/a.jpg?w=200']) expect({ address, why: pictureAddressProblem(address, hosts) }).toEqual({ address, why: undefined });
  });

  test('anything else is refused', () => {
    for (const address of ['http://pictures.example.com/a.jpg', 'https://pictures.example.com:8443/a.jpg', 'https://user:pass@pictures.example.com/a.jpg', 'https://pictures.example.com.evil.example/a.jpg', '//pictures.example.com/a.jpg', '/a.jpg', 'data:image/png;base64,AAAA', 'javascript:alert(1)']) {
      expect(pictureAddressProblem(address, hosts)).toBeString();
    }
    expect(pictureAddressProblem('https://pictures.example.com/a.jpg', [])).toBeString();
  });
});

describe('the Contentful asset adapter', () => {
  const asset = (fields: unknown): unknown => ({ sys: { type: 'Asset' }, fields });

  test('gives a full address, the description as alt text, and the size', () => {
    expect(fromContentfulAsset(asset({ title: 'Team', description: 'The team at their desks', file: { url: '//pictures.example.com/team.jpg', details: { image: { width: 1200, height: 800 } } } }))).toEqual({ src: 'https://pictures.example.com/team.jpg', alt: 'The team at their desks', width: 1200, height: 800 });
  });

  test('falls back to the title for alt text, and leaves out a size it does not have', () => {
    expect(fromContentfulAsset(asset({ title: 'Team photo', file: { url: 'https://pictures.example.com/team.jpg' } }))).toEqual({ src: 'https://pictures.example.com/team.jpg', alt: 'Team photo' });
  });

  test('gives nothing, with a warning, for an asset with no file or no words for its alt text', () => {
    const warnings: string[] = [];
    expect(fromContentfulAsset(asset({ title: 'Team' }), message => warnings.push(message))).toBeUndefined();
    expect(fromContentfulAsset(asset({ title: ' ', file: { url: '//pictures.example.com/a.jpg' } }), message => warnings.push(message))).toBeUndefined();
    expect(fromContentfulAsset(undefined, message => warnings.push(message))).toBeUndefined();
    expect(warnings).toHaveLength(2);
  });
});

describe('content handed in while the app runs', () => {
  const page = {
    name: 'press-page',
    level: 'page',
    kind: 'composition',
    route: '/press',
    purpose: 'A test page.',
    content: {
      key: 'press',
      handedIn: true,
      shape: {
        type: 'object',
        properties: { title: { type: 'string' }, photos: { type: 'array', items: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] } } },
        required: ['title', 'photos'],
      },
    },
    composition: [],
  } as const satisfies WebPageCard;

  test('content that fits gives no problems', () => {
    expect(contentProblems(page, { title: 'Hi', photos: [{ url: '/a.jpg' }] })).toEqual([]);
  });

  test('content that does not fit names each field, in words a person can act on', () => {
    const problems = contentProblems(page, { title: 4, photos: [{}] });
    expect(problems).toHaveLength(2);
    for (const problem of problems) expect(problem).toStartWith('InRegisterAi: the content handed to "press-page" does not fit the shape on its card:');
    expect(problems.join('\n')).toContain('title');
    expect(problems.join('\n')).toContain('photos');
  });

  test('no content handed in is not a problem: the page reads its own content files', () => {
    expect(contentProblems(page, undefined)).toEqual([]);
  });
});
