import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { addPage, checkPage, checkWith, codes, entry, nodeAt, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

describe('text and words', () => {
  test('IR201 a literal string as text', () => {
    const problems = checkPage([{ use: 'heading', text: { text: 'Welcome back' } } as unknown as CompositionNode]);
    expect(codes(problems)).toEqual(['IR201']);
    expect(problems[0]?.message).toContain('"Welcome back"');
  });

  test('IR201 anything that is not a binding or a word', () => {
    expect(codes(checkPage([{ use: 'heading', text: { text: { en: 'Hi' } } } as unknown as CompositionNode]))).toEqual(['IR201']);
  });

  test('IR202 text for a slot the block does not have', () => {
    const node: CompositionNode = { use: 'heading', text: { text: { $word: 'plans.choose' }, subtitle: { $word: 'plans.choose' } } };
    expect(codes(checkPage([node]))).toEqual(['IR202']);
  });

  test('IR203 a required text slot is not filled', () => {
    expect(codes(checkPage([{ use: 'button' }]))).toEqual(['IR203']);
  });

  // No product card needs a word only for one event now that the tag's remove button is a recipe (#268). A company's card may,
  // so the rule is proved on a tag given such a word and event here.
  const withRemoveWord = (nodes: readonly CompositionNode[]) =>
    checkWith(definition => {
      const tag = entry(definition, 'tag');
      tag.text = { ...tag.text, removelabel: { shape: 'plain', required: false, requiredFor: 'remove', purpose: 'Says the remove button.' } };
      tag.events = { ...tag.events, remove: { type: 'object', properties: {}, required: [] } };
      addPage(definition, nodes, { activates: ['signup.start'] });
    });

  test('IR216 a block tied to an event without the words the control that raises it needs', () => {
    const label = { $word: 'plans.choose' };
    const problems = withRemoveWord([{ use: 'tag', text: { label }, on: { remove: { action: 'signup.start' } } }]);
    expect(codes(problems)).toEqual(['IR216']);
    expect(problems[0]?.message).toContain('"removelabel"');
  });

  test('IR216 does not fire without the event, or with the words', () => {
    const label = { $word: 'plans.choose' };
    expect(codes(withRemoveWord([{ use: 'tag', text: { label } }]))).toEqual([]);
    expect(codes(withRemoveWord([{ use: 'tag', text: { label, removelabel: label }, on: { remove: { action: 'signup.start' } } }]))).toEqual([]);
  });

  test('IR204 a word that does not exist in the default language', () => {
    const problems = checkPage([{ use: 'heading', text: { text: { $word: 'plans.chose' } } }]);
    expect(codes(problems)).toEqual(['IR204']);
    expect(problems[0]?.fix).toContain('"plans.choose"');
  });

  test('IR205 select needs a word for every value the data can have', () => {
    const problems = checkWith(d => {
      for (const language of ['en', 'es', 'fr']) delete d.words[language]?.['role.viewer'];
    });
    expect(codes(problems)).toEqual(['IR205']);
    expect(problems[0]?.message).toContain('"role.viewer"');
  });

  test('IR205 select must pick from a fixed set of values', () => {
    const problems = checkWith(d => {
      nodeAt(entry(d, 'person-row'), 'items', 1).text = { label: { $word: 'role', select: { $bind: 'props.person.name' } } };
    });
    expect(codes(problems)).toEqual(['IR205']);
  });

  test('IR206 values must fill exactly the blanks the word has', () => {
    const count = (values: Record<string, { $bind: string }> | undefined): string[] =>
      codes(
        checkWith(d => {
          nodeAt(entry(d, 'team-list'), 'body', 0, 'items', 1).text = {
            text: values === undefined ? { $word: 'team.count' } : { $word: 'team.count', values },
          };
        }),
      );
    expect(count(undefined)).toEqual(['IR206']);
    expect(count({ count: { $bind: 'props.people.length' }, team: { $bind: 'text.title' } })).toEqual(['IR206']);
    expect(count({ count: { $bind: 'props.people.length' } })).toEqual([]);
  });

  test('a shared word keeps the blanks its block fills itself, and no others', () => {
    const said = (word: string): string[] =>
      codes(
        checkWith(d => {
          for (const language of d.manifest.languages) (d.words[language] as Record<string, string>)['said'] = word;
          addPage(d, [{ use: 'field-label', props: { for: 'v' }, text: { text: { $word: 'plans.choose' } } }, { use: 'slider', props: { name: 'v', field: 'v', value: 2 }, text: { valuewords: { $word: 'said' } } }]);
        }),
      );
    expect(said('{value} degrees')).toEqual([]);
    expect(said('{value} of {most}')).toEqual(['IR206']);
  });

  test('a button may hold a colour chip as its picture, and no other shape of colour-area (IR219)', () => {
    const button = (shape: string) => codes(checkPage([{ use: 'button', text: { label: { $word: 'plans.choose' } }, slots: { picture: [{ use: 'colour-area', props: { shape, value: '#336699' }, text: { label: { $word: 'plans.choose' } } }] } }]));
    expect(button('chip')).toEqual([]);
    expect(button('strip')).toContain('IR219');
  });

  test('IR207 text bound to something that is not text', () => {
    const problems = checkPage([{ use: 'heading', text: { text: { $bind: 'data.plans' } } }], { data: { plans: { call: 'plans.list' } } });
    expect(codes(problems)).toEqual(['IR207']);
  });

  test('IR210 a language is missing a word', () => {
    const problems = checkWith(d => {
      delete d.words['es']?.['signup.submit'];
    });
    expect(problems.map(p => [p.code, p.where])).toEqual([['IR210', 'words/es.json: signup.submit']]);
  });

  test('IR211 a language has a word the default language does not', () => {
    const problems = checkWith(d => {
      const spanish = d.words['es'];
      if (spanish !== undefined) spanish['signup.later'] = 'Luego';
    });
    expect(codes(problems)).toEqual(['IR211']);
  });

  test('IR212 a word with number forms is missing a form its language needs', () => {
    const problems = checkWith(d => {
      const forms = d.words['es']?.['team.count'];
      if (typeof forms === 'object') delete forms.many;
    });
    expect(codes(problems)).toEqual(['IR212']);
    expect(problems[0]?.message).toContain('"many"');
  });

  test('IR212 a language with more number forms than the sample languages needs every one of them', () => {
    // The sample has no such language, so this test adds Polish, which needs "one", "few", "many" and "other".
    const problems = checkWith(d => {
      d.manifest.languages.push('pl');
      d.words['pl'] = { ...structuredClone(d.words['en']), 'team.count': { one: '{count} osoba', many: '{count} osób', other: '{count} osoby' } };
    }).filter(problem => problem.code === 'IR212');
    // Each word that counts is copied from English, so each lacks "few".
    expect(problems.map(p => p.where)).toEqual(['words/pl.json: team.count', 'words/pl.json: team.seats', 'words/pl.json: constraint.max-length', 'words/pl.json: constraint.min-length']);
    expect(problems[0]?.message).toContain('"few"');
    expect(problems[0]?.fix).toContain('"one", "few", "many" and "other"');
  });

  test('IR212 a word with number forms in one language and a plain word in another', () => {
    const problems = checkWith(d => {
      const spanish = d.words['es'];
      if (spanish !== undefined) spanish['team.count'] = '{count} personas';
    });
    expect(codes(problems)).toEqual(['IR212']);
  });

  test('IR213 a translation with a blank the default language does not have', () => {
    const problems = checkWith(d => {
      const spanish = d.words['es'];
      if (spanish !== undefined) spanish['signup.submit'] = 'Registrarse, {name}';
    });
    expect(codes(problems)).toEqual(['IR213']);
  });

  test('IR220 page content is missing for a language', () => {
    const problems = checkWith(d => {
      delete d.content['pricing']?.['es'];
    });
    expect(problems.map(p => [p.code, p.where])).toEqual([['IR220', 'content/pricing.es.json']]);
  });

  test('IR221 page content does not fit the shape the page expects', () => {
    const problems = checkWith(d => {
      const pricing = d.content['pricing'];
      if (pricing !== undefined) pricing['fr'] = { title: 'Les offres' };
    });
    expect(codes(problems)).toEqual(['IR221']);
  });
});

describe('words the app reads (app-words.json, #105)', () => {
  const withAppWord = (listed: readonly string[] | undefined) =>
    checkWith(definition => {
      for (const language of definition.manifest.languages) {
        const words = definition.words[language];
        if (words !== undefined) Object.assign(words, { 'app.greeting': 'Hi', 'footer.legal': 'Legal', 'footer.contact': 'Contact' });
      }
      if (listed !== undefined) definition.appWords = [...listed];
    });

  test('IR214 warns for words only the app reads, when no list says so', () => {
    expect(codes(withAppWord(undefined))).toEqual(['IR214', 'IR214', 'IR214']);
  });

  test('a listed key, or a listed family, counts as used', () => {
    expect(codes(withAppWord(['app.greeting', 'footer.*']))).toEqual([]);
  });

  test('IR217 a listed key or family that names no word', () => {
    const problems = withAppWord(['app.greeting', 'footer.*', 'app.gone', 'nowhere.*']);
    expect(codes(problems)).toEqual(['IR217', 'IR217']);
    expect(problems[0]?.where).toBe('app-words.json: app.gone');
    expect(problems[1]?.message).toContain('starts with that family');
  });
});
