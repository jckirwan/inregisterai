import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { validate } from '@inregister/definition';
import type { CompositionNode, Schema } from '@inregister/definition';
import { SAMPLE, addComposite, checkPage, checkWith, codes, entry, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const label = { $word: 'nav.pricing' } as const;

function link(to: unknown): CompositionNode {
  return { use: 'link', props: { to }, text: { label } };
}

function section(brand: unknown): CompositionNode {
  return { use: 'brand-section', props: { brand }, slots: { body: [] } };
}

describe('formats', () => {
  test('a link to the route of a page is fine', () => {
    expect(checkPage([link('/'), link('/demo/pricing')])).toEqual([]);
  });

  test('IR114 a link to a route no page has, with the closest route', () => {
    const problems = checkPage([link('/demo/prices')]);
    expect(codes(problems)).toEqual(['IR114']);
    expect(problems[0]?.message).toBe('"test-page" gives "link" the route "/demo/prices" as "to", but no page has that route.');
    expect(problems[0]?.where).toBe('pages/test.json: composition[0].slots.main[0].props.to');
    expect(problems[0]?.fix).toContain('"/demo/pricing"');
  });

  test('IR114 says how to link to an address the site serves with no page here (#375)', () => {
    expect(checkPage([link('/terms')])[0]?.fix).toContain('If the site serves "/terms" itself, use "outside-link" with "href": "/terms"');
    expect(checkPage([link('nowhere')])[0]?.fix).not.toContain('outside-link');
  });

  test('IR114 when nothing is close, the fix lists the routes that exist', () => {
    const problems = checkPage([link('nowhere')]);
    expect(codes(problems)).toEqual(['IR114']);
    expect(problems[0]?.fix).toContain('The routes are "/atoms-more", "/atoms-screen", "/atoms", "/demo/signup", "/how-it-works", "/", "/demo/pricing", "/starting-from-a-scan", "/demo/team" and "/test".');
  });

  test('IR114 follows the pages: a link breaks when its page moves', () => {
    const problems = checkWith(d => {
      const team = entry(d, 'team-page');
      if ('route' in team) team.route = '/people';
    });
    // The demo app's own bar links to it.
    expect(codes(problems)).toEqual(['IR114']);
    expect(problems.map(problem => problem.where.split(':')[0])).toEqual(['compositions/demo-shell.json']);
  });

  test('IR114 a link inside a composite is checked too', () => {
    const problems = checkWith(d => addComposite(d, { name: 'back-link', level: 'block', composition: [link('/home')] }));
    expect(codes(problems)).toEqual(['IR114']);
  });

  test('IR105 comes first when the value is not a string at all', () => {
    expect(codes(checkPage([link(4)]))).toEqual(['IR105']);
  });

  test('a section in a brand that exists is fine', () => {
    expect(checkPage([section('b')])).toEqual([]);
  });

  test('IR115 a brand that does not exist', () => {
    const problems = checkPage([section('d')]);
    expect(codes(problems)).toEqual(['IR115']);
    expect(problems[0]?.message).toBe('"test-page" gives "brand-section" the brand "d" as "brand", but there is no brand with that name.');
    expect(problems[0]?.fix).toBe('Use one of "a", "b" and "c", or add the brand to inregister.json first.');
  });

  test('IR115 follows the list of brands in inregister.json', () => {
    const problems = checkWith(d => {
      d.manifest.brands = ['a', 'b'];
      delete d.brands['c'];
    });
    // The how-it-works page and the landing page both use brand "c", and the logo has a picture for it.
    expect(codes(problems)).toEqual(['IR115', 'IR115', 'IR823']);
    expect(problems.map(problem => problem.where).join(' ')).toContain('pages/how-it-works.json');
  });

  test('IR116 a format the check does not know', () => {
    const problems = checkWith(d => {
      const to = entry(d, 'link').props?.properties?.['to'];
      if (to !== undefined) (to as { format?: string }).format = 'rout';
    });
    expect(codes(problems)).toEqual(['IR116']);
    expect(problems[0]?.fix).toBe('Use one of "route", "brand", "field", "columns", "icon", "image", "path", "column-steps", "field-of-value", "changing", "address" and "json", or remove "format".');
  });

  test('IR116 a format on a setting that is not a string', () => {
    const problems = checkWith(d => {
      const rank = entry(d, 'heading').props?.properties?.['rank'];
      if (rank !== undefined) rank.format = 'route';
    });
    expect(codes(problems)).toEqual(['IR116']);
  });

  test('validate does not look at the format', () => {
    const schema: Schema = { type: 'string', format: 'route' };
    expect(validate('/no/such/page', schema)).toEqual([]);
  });

  test('the sample uses both formats', () => {
    expect(SAMPLE.entries['link']?.props?.properties?.['to']?.format).toBe('route');
    expect(SAMPLE.entries['brand-section']?.props?.properties?.['brand']?.format).toBe('brand');
  });
});

describe('the how-it-works content', () => {
  test('code samples are the same in every language', () => {
    const content = SAMPLE.content['how-it-works'] ?? {};
    const samples = (language: string): unknown[] => {
      const steps = (content[language] as { steps?: Readonly<Record<string, { code?: string }>> } | undefined)?.steps ?? {};
      return Object.values(steps).map(step => step.code);
    };
    const english = samples('en');
    expect(english.filter(code => code !== undefined).length).toBe(3);
    for (const language of SAMPLE.manifest.languages) expect(samples(language)).toEqual(english);
  });
});

describe('rules on a field need their words (0105)', () => {
  const field = (props: Record<string, unknown>, invalid?: typeof label): CompositionNode => ({ use: 'text-field', props: { name: 'code', ...props }, text: { label, ...(invalid === undefined ? {} : { invalid }) } });

  test('minlength or digits with no invalid words is refused', () => {
    expect(checkPage([field({ minlength: 7 })])[0]?.message).toContain('invalid');
    expect(checkPage([field({ digits: true })])[0]?.message).toContain('invalid');
    expect(checkPage([field({ digits: true, minlength: 6, maxlength: 6 }, label)])).toEqual([]);
  });
});
