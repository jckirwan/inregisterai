import { describe, expect, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { addPage, checkPage, checkWith, codes, entry } from './helpers.ts';

const outside = (props: Record<string, unknown>): CompositionNode => ({ use: 'outside-link', props: { href: 'https://example.com', ...props }, text: { label: { $word: 'nav.pricing' } } }) as CompositionNode;
const button = (props: Record<string, unknown>): CompositionNode => ({ use: 'button', props, text: { label: { $word: 'plans.choose' } } }) as CompositionNode;

describe('IR136: settings that go together on one use', () => {
  test('a use that keeps every rule passes', () => {
    expect(codes(checkPage([outside({ look: 'button', emphasis: 'secondary', icon: 'next', iconplace: 'end' })]))).toEqual([]);
    expect(codes(checkPage([outside({ icon: 'next', show: 'icon-only', cover: true, cardhover: 'nudge' })]))).toEqual([]);
    expect(codes(checkPage([button({ emphasis: 'text', size: 'small', face: 'code', density: 'compact', icon: 'next', cardhover: 'nudge' })]))).toEqual([]);
  });

  test('a setting without the one it needs is refused, saying why and what to add', () => {
    const problems = checkPage([outside({ emphasis: 'primary' })]);
    expect(codes(problems)).toEqual(['IR136']);
    expect(problems[0]?.message).toBe('"test-page" gives "outside-link" "emphasis" without "look: button". Emphasis is how loud a button is, so it is drawn only on the button look.');
    expect(problems[0]?.fix).toBe('Give "outside-link" "look: button" as well, or take "emphasis" off.');
    expect(problems[0]?.where).toContain('.props.emphasis');
  });

  test('a value the rule names is not met by another value, or by leaving the setting out', () => {
    expect(codes(checkPage([outside({ look: 'link', emphasis: 'primary' })]))).toEqual(['IR136']);
    expect(codes(checkPage([outside({ show: 'icon-only' })]))).toEqual(['IR136']);
    expect(codes(checkPage([outside({ show: 'words' })]))).toEqual([]);
    expect(codes(checkPage([button({ cardhover: 'nudge' })]))).toEqual(['IR136']);
    expect(codes(checkPage([button({ cardhover: 'none' })]))).toEqual([]);
    expect(codes(checkPage([button({ iconplace: 'end' })]))).toEqual(['IR136']);
  });

  test('two settings that fight are refused', () => {
    const problems = checkPage([outside({ look: 'button', cardhover: 'action' })]);
    expect(codes(problems)).toEqual(['IR136']);
    expect(problems[0]?.message).toContain('both "cardhover: action" and "look: button", which fight.');
  });

  test('a bound value the rule must know is passed over; a bound setting is still given', () => {
    const only136 = (nodes: CompositionNode[]): string[] => codes(checkPage(nodes)).filter(code => code === 'IR136');
    expect(only136([outside({ look: { $bind: 'content.look' }, emphasis: 'primary' })])).toEqual([]);
    expect(only136([button({ iconplace: { $bind: 'content.place' } })])).toEqual(['IR136']);
  });

  test('a yes or no setting given false is the same as leaving it out', () => {
    const page = (download: boolean) =>
      checkWith(d => {
        entry(d, 'outside-link').together = [{ if: 'download', needs: 'icon', why: 'A test rule.' }];
        addPage(d, [outside({ download })]);
      });
    expect(codes(page(false))).toEqual([]);
    expect(codes(page(true))).toEqual(['IR136']);
  });

  test('a card whose rule names a setting it does not have, or a value it does not take, is refused', () => {
    const problems = checkWith(d => {
      entry(d, 'outside-link').together = [
        { if: 'colour', needs: 'icon', why: 'A test rule.' },
        { if: { look: 'pill' }, needs: 'icon', why: 'A test rule.' },
        { if: 'icon', why: 'Holds nothing.' },
        { if: 'icon', needs: 'href', why: '' },
      ];
    });
    expect(codes(problems)).toEqual(['IR136', 'IR136', 'IR136', 'IR136']);
    expect(problems.map(problem => problem.where)).toEqual(['blocks/outside-link.json: together[0]', 'blocks/outside-link.json: together[1]', 'blocks/outside-link.json: together[2]', 'blocks/outside-link.json: together[3]']);
  });
});

describe('a button\'s size is the size of its words (#126)', () => {
  test('size small is a step of the size scale', () => {
    expect(codes(checkPage([button({ size: 'small' })]))).toEqual([]);
  });

  test('the old size regular, which is no size step, still warns that it is now the density', () => {
    const problems = checkPage([button({ size: 'regular' })]);
    expect(codes(problems)).toEqual(['IR131']);
    expect(problems[0]?.fix).toContain('Write density: regular instead.');
  });
});
