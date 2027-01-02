import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { LEAST_SETTINGS, leastPixels, rampPixels } from '../src/scales.ts';
import { SAMPLE, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

describe('the size the ramp reads', () => {
  test('a length, or a calc() that multiplies one length by a number', () => {
    expect(rampPixels('17px')).toBe(17);
    expect(rampPixels('1.25rem')).toBe(20);
    expect(rampPixels('calc(15px * 1.35)')).toBeCloseTo(20.25);
    expect(rampPixels('calc(2 * 10px)')).toBe(20);
  });

  test('anything else cannot be read, so the ramp skips it', () => {
    for (const value of ['clamp(1rem, 2vw, 2rem)', 'calc(15px + 2px)', 'calc(10vw * 2)', '50%']) expect(rampPixels(value)).toBeUndefined();
  });
});

/** Sets one brand's settings and returns the check's codes. */
function brandWith(id: string, settings: Readonly<Record<string, string>>): { codes: string[]; wheres: string[] } {
  const problems = checkWith(d => {
    Object.assign(d.brands[id] as Record<string, string>, settings);
  });
  return { codes: codes(problems), wheres: problems.map(problem => problem.where) };
}

describe('the least sizes a brand may set (0029, 0030)', () => {
  test('the tap size and the body and small type sizes are brand settings, at today\'s values in every sample brand', () => {
    for (const name of ['--tap-min', '--text-body', '--text-small']) expect(SAMPLE.sharedTokens[name]).toBeUndefined();
    for (const id of ['a', 'b', 'c']) {
      expect(SAMPLE.brands[id]?.['--tap-min']).toBe('2.75rem');
      expect(SAMPLE.brands[id]?.['--text-body']).toBe('0.9375rem');
      expect(SAMPLE.brands[id]?.['--text-small']).toBe('0.8125rem');
    }
  });

  test('the words of a controlsize step a site adds are held too (0206)', () => {
    const problems = checkWith(d => {
      const scale = d.scales['controlsize'] as { steps: (string | number)[] };
      scale.steps = [...scale.steps, 'xl'];
      for (const id of ['a', 'b', 'c']) Object.assign(d.brands[id] as Record<string, string>, { '--controlsize-xl': '60px', '--controlsize-text-xl': '0.625rem' });
    });
    expect(problems.filter(problem => problem.code === 'IR512').map(problem => problem.where)).toContain('brands/a.css: --controlsize-text-xl');
  });

  test('the floors are the product\'s, held in the check', () => {
    expect(Object.fromEntries(Object.entries(LEAST_SETTINGS).map(([name, least]) => [name, least.pixels]))).toEqual({ '--tap-min': 24, '--text-body': 14, '--text-small': 12, '--controlsize-text-small': 12, '--button-height': 24, '--field-height': 24, '--tip-size': 12, '--row-height': 24, '--tab-height': 24, '--pages-size': 24, '--bar-item-height': 24, '--disclosure-summary-height': 24, '--disclosure-summary-height-open': 24, '--text-tiny': 12, '--segment-width': 24, '--text-tag': 12, '--button-size-compact': 12, '--text-badge': 12, '--button-size': 12, '--menu-row-size': 12, '--disclosure-size': 12 });
  });

  test('a brand may make its buttons 32px tall and its fields 56px, apart from the tap size (#228)', () => {
    expect(brandWith('b', { '--button-height': '32px', '--button-padding-inline': '10px', '--button-padding-block': '0px', '--field-height': '56px' }).codes).toEqual([]);
  });

  test('IR512: a button or a field under 24px tall (#228)', () => {
    const found = brandWith('a', { '--button-height': '20px', '--field-height': '1rem' });
    expect(found.codes).toEqual(['IR512', 'IR512']);
    expect(found.wheres).toEqual(['brands/a.css: --button-height', 'brands/a.css: --field-height']);
  });

  test('IR512: a row or a tab under 24px tall, or a tooltip under 12px (#258)', () => {
    const found = brandWith('a', { '--row-height': '20px', '--tab-height': '1rem', '--tip-size': '0.6875rem' });
    expect(found.codes).toEqual(['IR512', 'IR512', 'IR512', 'IR512', 'IR512']);
    expect(found.wheres).toEqual(['brands/a.css: --tip-size', 'brands/a.css: --row-height', 'brands/a.css: --tab-height', 'brands/a.css: --bar-item-height', 'brands/a.css: --pages-size']);
  });

  test('a brand may draw 32px tabs and rows, and 16px symbols (#258)', () => {
    expect(brandWith('b', { '--row-height': '2rem', '--tab-height': '32px', '--icon-size': '16px' }).codes).toEqual([]);
  });

  test('the row height and the symbol size are optional brand settings now, not shared ones (#258)', () => {
    for (const name of ['--row-height', '--icon-size', '--tab-height', '--tip-radius', '--tip-padding-inline', '--tip-padding-block']) {
      expect(SAMPLE.sharedTokens[name]).toBeUndefined();
      expect(SAMPLE.optionalSettings[name]?.default).toBeDefined();
    }
  });

  test('the tick, switch and slider sizes are brand settings now, not shared ones (#228)', () => {
    for (const name of ['--tick-size', '--switch-width', '--switch-height', '--switch-thumb', '--slider-track', '--slider-thumb']) {
      expect(SAMPLE.sharedTokens[name]).toBeUndefined();
      expect(SAMPLE.optionalSettings[name]?.default).toBeDefined();
    }
    expect(brandWith('c', { '--tick-size': '16px', '--switch-width': '2rem', '--switch-height': '1.125rem', '--switch-thumb': '1rem', '--slider-track': '4px', '--slider-thumb': '12px' }).codes).toEqual([]);
  });

  test('a brand may pick any tap size at or above 24px', () => {
    expect(brandWith('b', { '--tap-min': '24px', '--control-height-compact': '24px' }).codes).toEqual([]);
    expect(brandWith('b', { '--tap-min': '38px' }).codes).toEqual([]);
    expect(brandWith('b', { '--tap-min': '3rem' }).codes).toEqual([]);
  });

  test('IR512: a tap size under 24px, which also pulls the regular control, the button and the field under it', () => {
    const found = brandWith('b', { '--tap-min': '20px', '--control-height-compact': '20px' });
    expect(found.codes.sort()).toEqual(['IR512', 'IR512', 'IR512', 'IR512', 'IR512', 'IR512']);
    expect(found.wheres).toContain('brands/b.css: --tap-min');
    expect(found.wheres).toEqual(expect.arrayContaining(['brands/b.css: --button-height', 'brands/b.css: --field-height']));
  });

  test('IR512: a tap size the check cannot read', () => {
    const found = brandWith('a', { '--tap-min': 'calc(2vw + 10px)' });
    expect(found.codes).toContain('IR512');
    expect(found.wheres).toContain('brands/a.css: --tap-min');
  });

  test('a brand may set its own type sizes at or above the floors', () => {
    expect(brandWith('c', { '--text-small': '0.75rem', '--text-body': '0.875rem' }).codes).toEqual([]);
    expect(brandWith('c', { '--text-small': '0.875rem', '--text-body': '1.125rem', '--text-lede': '1.25rem', '--text-title': '1.5rem', '--heading-size': '3rem', '--display-size': '3.75rem', '--text-figure': '3.75rem' }).codes).toEqual([]);
    expect(brandWith('a', { '--text-body': 'clamp(0.9375rem, 1vw + 0.75rem, 1.125rem)' }).codes).toEqual([]);
  });

  test('IR512: body text under 14px', () => {
    expect(brandWith('a', { '--text-body': '0.8125rem', '--text-small': '0.75rem' }).codes).toEqual(['IR512']);
  });

  test('IR512: small text under 12px', () => {
    expect(brandWith('c', { '--text-small': '0.6875rem' }).codes).toEqual(['IR512']);
  });

  test('IR510: small text larger than body text', () => {
    expect(brandWith('c', { '--text-small': '1rem' }).codes).toEqual(['IR510']);
  });

  test('the least a size comes to', () => {
    expect(leastPixels('24px')).toBe(24);
    expect(leastPixels('1.5rem')).toBe(24);
    expect(leastPixels('clamp(1.1rem, 1.6vw, 1.4rem)')).toBeCloseTo(17.6);
    expect(leastPixels('max(14px, 1vw)')).toBe(14);
    expect(leastPixels('min(14px, 16px)')).toBe(14);
    expect(leastPixels('min(14px, 1vw)')).toBeUndefined();
    expect(leastPixels('calc(var(--x) * 2)')).toBeUndefined();
  });
});

test('a colour of its own for what is typed is held on the field, and left unset says nothing', () => {
  expect(brandWith('a', { '--field-text': '#000000' }).codes).toEqual([]);
  expect(brandWith('a', { '--field-text': '#cccccc' }).codes).toContain('IR505');
});
