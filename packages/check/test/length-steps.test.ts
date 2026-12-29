import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BASE_CONFIG, loadDefinition, offStep } from '../../definition/src/index.ts';
import type { Definition, KindRule } from '../../definition/src/index.ts';
import { applyOverlay, check, summarize } from '../src/index.ts';

// Without the sample's sides (0130), so a value tried on brand a is read once.
const { sides: _sides, ...definition } = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));
const set = (values: Record<string, string>) => check(applyOverlay(definition, { brands: { a: values } }, 'test.json'));
const rule = (step: string): KindRule => ({ kind: 'length', least: '0px', most: '160px', step });

describe('IR548: a typed length lands on a step (0138)', () => {
  test('one between two steps is a warning that names both, and the brand still passes', () => {
    const problems = set({ '--row-height': '2.3rem' });
    expect(problems).toMatchObject([{ code: 'IR548', severity: 'warning', where: 'brands/a.css: --row-height', fix: 'Write 2.25rem or 2.375rem, or point it at a setting, such as var(--space-2).' }]);
    expect(problems[0]?.message).toContain('steps of 2px');
    expect(summarize(problems).passed).toBe(true);
  });

  test.each([
    ['a step in rem', { '--row-height': '2.5rem' }],
    ['a pointer', { '--row-height': 'var(--space-5)' }],
    ['a sum with a step in it', { '--page-padding': 'calc(var(--space-5) + 6px)' }],
    ['a share of the screen', { '--sheet-max': '73dvh' }],
    ['half a pixel on a line', { '--rule-width': '1.5px' }],
  ])('%s says nothing', (_name, values) => {
    expect(set(values)).toEqual([]);
  });

  test('a length that is of the wrong kind too is said once', () => {
    expect(set({ '--button-min-width': '901px' }).map(problem => problem.code)).toEqual(['IR536']);
  });

  test('a step of the space scale is the brand\'s to size, so it is not held', () => {
    expect(set({ '--space-3': '13.6px' }).filter(problem => problem.code === 'IR548')).toEqual([]);
  });
});

describe('offStep', () => {
  test('reads each typed length, and never the number in a name', () => {
    expect(offStep(rule('2px'), 'calc(var(--gap-3px) + 5px)')).toEqual({ typed: '5px', near: ['4px', '6px'] });
    expect(offStep(rule('2px'), 'var(--gap-3px)')).toBeUndefined();
    expect(offStep(rule('2px'), 'var(--gap, 3px)')?.typed).toBe('3px');
    expect(offStep(rule('0.5pt'), '11pt')).toBeUndefined();
  });

  test('a length under zero is held too', () => {
    expect(offStep(rule('0.5px'), '-1.3px')?.typed).toBe('1.3px');
    expect(offStep(rule('0.5px'), '-1.5px')).toBeUndefined();
  });

  test('the default, and a rule with no step, hold nothing', () => {
    expect(offStep(rule('2px'), '5px', '5px')).toBeUndefined();
    expect(offStep({ kind: 'length', least: '0px', most: '160px' }, '5px')).toBeUndefined();
  });
});

describe('the step a setting says', () => {
  test('every length of the base says a step or a scale', () => {
    const read = (file: string): Record<string, KindRule> => JSON.parse(readFileSync(join(BASE_CONFIG, file), 'utf8')) as Record<string, KindRule>;
    const lengths = Object.entries({ ...read('optional.json'), ...read('kinds.json') }).filter(([, one]) => one.kind === 'length' || one.kind === 'length-or-share');
    expect(lengths.length).toBeGreaterThan(100);
    expect(lengths.filter(([, one]) => (one.step === undefined) === (one.scale === undefined)).map(([name]) => name)).toEqual([]);
  });

  test.each([
    ['on a colour', { kind: 'colour', step: '2px' }],
    ['beside a scale', { kind: 'length', scale: 'space', step: '2px' }],
    ['of nothing', { kind: 'length', least: '0px', most: '9px', step: '0px' }],
    ['in a unit that follows the words', { kind: 'length', least: '0px', most: '9px', step: '1em' }],
  ])('IR537: a step %s', (_name, one) => {
    const on = { ...definition, optionalSettings: { ...definition.optionalSettings, '--free-look': { purpose: 'A test.', default: '0px', ...one } } } as Definition;
    expect(check(on).filter(problem => problem.code === 'IR537').map(problem => problem.where)).toEqual(['brands/optional.json: --free-look']);
  });
});
