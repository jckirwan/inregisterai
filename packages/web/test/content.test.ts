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

  test('keeps headings, bulleted and numbered lists, nested lists and embedded pictures', () => {
    const warnings: string[] = [];
    const item = (...content: unknown[]): unknown => ({ nodeType: 'list-item', data: {}, content });
    const result = fromContentfulRichText(
      doc(
        { nodeType: 'heading-2', data: {}, content: [text('Our story')] },
        { nodeType: 'heading-1', data: {}, content: [text('Too big')] },
        {
          nodeType: 'unordered-list',
          data: {},
          content: [
            item(paragraph(text('Bread')), paragraph(text('warm'))),
            item(paragraph(text('Cheese')), { nodeType: 'ordered-list', data: {}, content: [item(paragraph(text('Soft'))), item(paragraph(text('Hard', ['bold'])))] }),
          ],
        },
        { nodeType: 'ordered-list', data: {}, content: [item(paragraph(text('First')))] },
        { nodeType: 'embedded-asset-block', data: { target: { sys: { id: 'asset-7', type: 'Link', linkType: 'Asset' } } }, content: [] },
      ),
      { warn: message => warnings.push(message), image: target => ((target as { sys?: { id?: string } }).sys?.id === 'asset-7' ? 'landscape' : undefined) },
    );
    expect(result).toEqual([
      { heading: 2, parts: [{ text: 'Our story' }] },
      { heading: 2, parts: [{ text: 'Too big' }] },
      { item: 'bullets', parts: [{ text: 'Bread' }, { break: true }, { text: 'warm' }] },
      { item: 'bullets', parts: [{ text: 'Cheese' }] },
      { item: 'numbered', depth: 2, parts: [{ text: 'Soft' }] },
      { item: 'numbered', depth: 2, parts: [{ text: 'Hard', bold: true }] },
      { item: 'numbered', parts: [{ text: 'First' }] },
      { image: 'landscape' },
    ]);
    // The only thing said is that a level 1 heading is drawn at level 2.
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('level 1');
  });

  test('never drops in silence: what rich-text does not draw is marked left out where it was, with one warning per kind', () => {
    const warnings: string[] = [];
    const result = fromContentfulRichText(
      doc(
        { nodeType: 'blockquote', data: {}, content: [paragraph(text('Quoted'))] },
        paragraph(text('kept', ['underline']), text(' also', ['underline']), { nodeType: 'embedded-entry-inline', data: {}, content: [] }),
        { nodeType: 'blockquote', data: {}, content: [paragraph(text('Quoted too'))] },
        { nodeType: 'embedded-asset-block', data: { target: { sys: { id: 'asset-9' } } }, content: [] },
        paragraph(text('')),
      ),
      message => warnings.push(message),
    );
    expect(result).toEqual([
      { leftOut: 'a "blockquote" block' },
      { parts: [{ text: 'kept', leftOut: 'the "underline" mark' }, { text: ' also', leftOut: 'the "underline" mark' }, { leftOut: '"embedded-entry-inline" in a line' }] },
      { leftOut: 'a "blockquote" block' },
      { leftOut: 'an embedded picture (asset "asset-9") with no registered image named for it' },
    ]);
    const said = warnings.join('\n');
    expect(said).toContain('"blockquote"');
    expect(said).toContain('"underline" mark');
    expect(said).toContain('"embedded-entry-inline"');
    expect(said).toContain('"image" option');
    expect(warnings).toHaveLength(5);
  });

  test('a resolved asset with no registered image is a content picture when its host is listed (0031), and left out otherwise', () => {
    const warnings: string[] = [];
    const resolved = (id: string, url: string, description?: string): unknown => ({
      nodeType: 'embedded-asset-block',
      data: { target: { sys: { id, type: 'Asset' }, fields: { ...(description === undefined ? {} : { description }), file: { url, details: { image: { width: 640, height: 480 } } } } } },
      content: [],
    });
    const result = fromContentfulRichText(
      doc(
        resolved('listed', '//pictures.example.com/a.jpg', 'A bowl of soup'),
        resolved('elsewhere', '//cdn.example.net/b.jpg', 'A loaf'),
        resolved('no-words', '//pictures.example.com/c.jpg'),
        resolved('named', '//pictures.example.com/d.jpg', 'A logo'),
      ),
      {
        warn: message => warnings.push(message),
        pictureHosts: ['pictures.example.com'],
        image: target => ((target as { sys?: { id?: string } }).sys?.id === 'named' ? 'logo' : undefined),
      },
    );
    expect(result).toEqual([
      { picture: { src: 'https://pictures.example.com/a.jpg', alt: 'A bowl of soup', width: 640, height: 480 } },
      { leftOut: 'an embedded picture (asset "elsewhere") whose address is on "cdn.example.net", which the definition does not list in pictureHosts' },
      { leftOut: expect.stringContaining('an embedded picture (asset "no-words") that cannot be drawn: the Contentful asset at //pictures.example.com/c.jpg has no description or title') },
      // A registered image named by the app is tried first.
      { image: 'logo' },
    ]);
    expect(warnings).toHaveLength(2);
    // With no hosts listed, a resolved asset is left out.
    expect(fromContentfulRichText(doc(resolved('listed', '//pictures.example.com/a.jpg', 'A bowl of soup')), { warn: () => {}, pictureHosts: [] })).toEqual([
      { leftOut: 'an embedded picture (asset "listed") whose address is on a host, and the definition lists no picture hosts' },
    ]);
  });

  test('a CMS document with lists, headings and a picture is drawn with nothing lost, and what is left out reaches contentProblems', () => {
    const page = {
      name: 'story-page',
      level: 'page',
      kind: 'composition',
      route: '/story',
      purpose: 'A test page.',
      content: { key: 'story', handedIn: true, shape: { type: 'object', properties: { body: { type: 'array', items: { type: 'object', values: {} } } }, required: ['body'] } },
      composition: [],
    } as const satisfies WebPageCard;
    const body = fromContentfulRichText(
      doc(
        { nodeType: 'heading-3', data: {}, content: [text('Menu')] },
        { nodeType: 'unordered-list', data: {}, content: [{ nodeType: 'list-item', data: {}, content: [paragraph(text('Soup'))] }] },
        { nodeType: 'table', data: {}, content: [] },
        paragraph(text('Call us', ['code'])),
        { nodeType: 'embedded-asset-block', data: { target: { sys: { id: 'menu-photo' } } }, content: [] },
      ),
      () => {},
    );
    const problems = contentProblems(page, { body });
    expect(problems).toEqual([
      'InRegisterAi: the content handed to "story-page" has rich text that rich-text does not draw: content.body[2] holds a "table" block. It is left out.',
      'InRegisterAi: the content handed to "story-page" has rich text that rich-text does not draw: content.body[3].parts[0] holds the "code" mark. It is left out.',
      'InRegisterAi: the content handed to "story-page" has rich text that rich-text does not draw: content.body[4] holds an embedded picture (asset "menu-photo") with no registered image named for it. It is left out.',
    ]);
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
