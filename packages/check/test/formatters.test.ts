import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Bind, Definition, Formatter } from '@inregister/definition';
import { SAMPLE, WHOLE_CHECK_LIMIT, checkWith, codes, entry } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** Every bind on the pagination recipe's page links that is shown by a formatter, so a test can change how it is shown. */
function shownBinds(definition: Mutable<Definition>): Mutable<Bind>[] {
  const found: Mutable<Bind>[] = [];
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) for (const item of value) walk(item);
    else if (typeof value === 'object' && value !== null) {
      const record = value as Record<string, unknown>;
      if (typeof record['$bind'] === 'string' && typeof record['as'] === 'string') found.push(record as unknown as Mutable<Bind>);
      for (const inner of Object.values(record)) walk(inner);
    }
  };
  walk(entry(definition, 'pagination-pages').composition);
  if (found.length === 0) throw new Error('the pagination recipe shows no value through a formatter');
  return found;
}

function withFormatter(name: string, card: Partial<Formatter> & Record<string, unknown>) {
  return checkWith(definition => {
    (definition.formatters as Record<string, unknown>)[name] = { purpose: 'A test formatter.', cases: [{ value: 1, language: 'en', gives: '1' }], ...card };
  });
}

describe('formatters (0067)', () => {
  test('the sample gives one formatter of each kind, under the kind\'s own name', () => {
    for (const kind of ['number', 'money', 'percent', 'duration', 'compact', 'ordinal', 'list', 'relative-time', 'date', 'unit']) expect(SAMPLE.formatters?.[kind]?.kind).toBe(kind as Formatter['kind']);
  });

  test('a value shown by a formatter that does not exist is refused, with the closest name (IR314)', () => {
    const problems = checkWith(definition => {
      for (const bind of shownBinds(definition)) bind.as = 'nmber';
    });
    expect(codes(problems)).toContain('IR314');
    expect(problems.find(problem => problem.code === 'IR314')?.fix).toContain('"number"');
  });

  test('a kind no platform codes, a setting the kind does not take, and no cases are refused (IR315)', () => {
    expect(codes(withFormatter('stars', { kind: 'stars' as Formatter['kind'] }))).toEqual(['IR315']);
    expect(codes(withFormatter('whole', { kind: 'number', currency: 'NZD' }))).toEqual(['IR315']);
    expect(codes(withFormatter('whole', { kind: 'number', precision: 1.5 }))).toEqual(['IR315']);
    expect(codes(withFormatter('price', { kind: 'money', currency: 'dollars' }))).toEqual(['IR315']);
    expect(codes(withFormatter('time', { kind: 'duration', unit: 'days' as NonNullable<Formatter['unit']> }))).toEqual(['IR315']);
    expect(codes(withFormatter('place', { kind: 'ordinal' }))).toContain('IR315');
    expect(codes(withFormatter('run', { kind: 'duration', clock: true, keephour: true }))).toEqual([]);
    expect(codes(withFormatter('run', { kind: 'duration', keephour: true }))).toEqual(['IR315']);
    expect(codes(withFormatter('whole', { kind: 'number', cases: [] }))).toEqual(['IR315']);
    expect(codes(withFormatter('whole', { kind: 'number', cases: [{ value: 1, language: 'not a language', gives: '1' }] }))).toEqual(['IR315']);
  });

  test('a date formatter takes what it shows from a closed list (0101)', () => {
    expect(codes(withFormatter('when', { kind: 'date', shows: 'day-month', display: 'long' }))).toEqual([]);
    expect(codes(withFormatter('when', { kind: 'date', shows: 'week' as NonNullable<Formatter['shows']> }))).toEqual(['IR315']);
  });

  test('a unit formatter names a unit the platform writes (IR315), or is handed one by the bind (IR316)', () => {
    expect(codes(withFormatter('distance', { kind: 'unit', unit: 'kilometer', precision: 1 }))).toEqual([]);
    expect(codes(withFormatter('speed', { kind: 'unit', unit: 'kilometer-per-hour', display: 'long' }))).toEqual([]);
    expect(codes(withFormatter('distance', { kind: 'unit', unit: 'kilometres' }))).toEqual(['IR315']);
    const change = (edit: (bind: Mutable<Bind>) => void) => codes(checkWith(definition => shownBinds(definition).slice(0, 1).forEach(edit)));
    expect(change(bind => Object.assign(bind, { as: 'unit' }))).toEqual(['IR316']);
    expect(change(bind => Object.assign(bind, { as: 'unit', args: { unit: 'kilometer' } }))).toEqual([]);
  });

  test('a company\'s own formatter of a coded kind passes', () => {
    expect(codes(withFormatter('price', { kind: 'money', currency: 'NZD', precision: 0 }))).toEqual([]);
  });

  test('a helper and a formatter on one bind, an arg the kind does not take, money with no currency and a value it cannot show are refused (IR316)', () => {
    const change = (edit: (bind: Mutable<Bind>) => void) => codes(checkWith(definition => shownBinds(definition).slice(0, 1).forEach(edit)));
    expect(change(bind => Object.assign(bind, { via: 'or', args: { else: 0 } }))).toContain('IR316');
    expect(change(bind => Object.assign(bind, { args: { currency: 'NZD' } }))).toEqual(['IR316']);
    expect(change(bind => Object.assign(bind, { as: 'money' }))).toEqual(['IR316']);
    expect(change(bind => Object.assign(bind, { as: 'money', args: { currency: 'NZD' } }))).toEqual([]);
  });

  test('a formatter\'s words must be in the default language: the missing word and an ordinal word with forms (IR208)', () => {
    const missing = checkWith(definition => {
      for (const words of Object.values(definition.words)) delete words['format.missing'];
    });
    expect(codes(missing)).toEqual(['IR208']);
    const ordinal = checkWith(definition => {
      for (const bind of shownBinds(definition)) bind.as = 'ordinal';
      for (const words of Object.values(definition.words)) words['format.ordinal'] = '{count}';
    });
    expect(codes(ordinal)).toEqual(['IR208']);
    // A formatter no bind uses needs nothing from the words: a site built on the release may leave the ordinal word out.
    const unused = checkWith(definition => {
      for (const words of Object.values(definition.words)) delete words['format.ordinal'];
    });
    expect(codes(unused)).toEqual([]);
  });

  test('an ordinal word follows its language\'s ordinal rules, not its counting rules (IR212)', () => {
    // French counting needs "one", "many" and "other"; its ordinals need only "one" and "other".
    expect(codes(checkWith(() => undefined))).toEqual([]);
    const short = checkWith(definition => {
      (definition.words['en'] as Record<string, unknown>)['format.ordinal'] = { one: '{count}st', other: '{count}th' };
    });
    expect(codes(short)).toEqual(['IR212']);
  });
});

/** The word ref that fills the team count in the team list, so a test can fill it in another way. */
function teamCount(definition: Mutable<Definition>): Record<string, unknown> {
  let found: Record<string, unknown> | undefined;
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) for (const item of value) walk(item);
    else if (typeof value === 'object' && value !== null) {
      const record = value as Record<string, unknown>;
      if (record['$word'] === 'team.count') found = record;
      for (const inner of Object.values(record)) walk(inner);
    }
  };
  walk(entry(definition, 'team-list').composition);
  if (found === undefined) throw new Error('the team list shows no team count');
  return found;
}

describe('sentences built from parts (#293)', () => {
  test('a word with forms filled with two blanks names the one that picks its form "count" (IR209)', () => {
    const problems = checkWith(definition => {
      for (const words of Object.values(definition.words)) {
        const forms = words['team.count'] as Record<string, string>;
        for (const form of Object.keys(forms)) forms[form] = `{rank} ${forms[form]?.replace('{count}', '{total}') ?? ''}`;
      }
      teamCount(definition)['values'] = { rank: { $bind: 'props.people.length', as: 'ordinal' }, total: { $bind: 'props.people.length' } };
    });
    expect(codes(problems)).toContain('IR209');
  });

  test('with the total named count, "3rd of 12" passes', () => {
    const problems = checkWith(definition => {
      for (const words of Object.values(definition.words)) {
        const forms = words['team.count'] as Record<string, string>;
        for (const form of Object.keys(forms)) forms[form] = `{rank} ${forms[form] ?? ''}`;
      }
      teamCount(definition)['values'] = { rank: { $bind: 'props.people.length', as: 'ordinal' }, count: { $bind: 'props.people.length', as: 'number' } };
    });
    expect(codes(problems)).toEqual([]);
  });

  test('a word whose form a place picks follows the ordinal rules in every language (IR212)', () => {
    const problems = checkWith(definition => {
      teamCount(definition)['values'] = { count: { $bind: 'props.people.length', as: 'ordinal' } };
    });
    // English places need "one", "two", "few" and "other"; the count word has only "one" and "other". French and Spanish already fit.
    expect(codes(problems)).toEqual(['IR212']);
    expect(problems[0]?.message).toContain('a place in an order');
  });
});
